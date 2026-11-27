import "dotenv/config";
import { readFileSync } from "node:fs";
import { extname, resolve } from "node:path";
import { closeDb } from "../src/db";
import {
  getLottery,
  getPrize,
  isLotterySlug,
  type LotterySlug,
} from "../src/lib/lotteries";
import {
  getProvidersForLottery,
} from "../src/lib/providers";
import { normalizeGloResponse } from "../src/lib/providers/glo";
import { normalizePhonhuaiResponse } from "../src/lib/providers/phonhuai";
import type { NormalizedDraw } from "../src/lib/providers/types";
import {
  acquireSyncLock,
  importNormalizedDraws,
} from "../src/lib/sync";
import { isValidIsoDate } from "../src/lib/utils";

function readArg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  if (index >= 0) return process.argv[index + 1];
  const prefixed = process.argv.find((arg) => arg.startsWith(`--${name}=`));
  return prefixed ? prefixed.split("=").slice(1).join("=") : undefined;
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((line) => line.some((cell) => cell.trim().length > 0));
}

function buildDraw(
  lotterySlug: LotterySlug,
  drawDate: string,
  prizeSlug: string,
  numbers: string[],
  amount: string | null,
): NormalizedDraw | null {
  const definition = getPrize(lotterySlug, prizeSlug);
  if (!definition) return null;

  return {
    lotterySlug,
    drawDate,
    drawIdentifier: "",
    sourceSlug: "manual-import",
    sourceRef: null,
    status: "provisional",
    prizes: [
      {
        slug: prizeSlug,
        nameTh: definition.nameTh,
        amount,
        digitCount: definition.digitCount,
        numbers,
      },
    ],
    raw: { lotterySlug, drawDate, prizeSlug, numbers, amount },
  };
}

function mergePrizes(draws: NormalizedDraw[]): NormalizedDraw[] {
  const byKey = new Map<string, NormalizedDraw>();
  for (const draw of draws) {
    const key = `${draw.lotterySlug}:${draw.drawDate}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, { ...draw, prizes: [...draw.prizes] });
      continue;
    }
    for (const prize of draw.prizes) {
      if (!existing.prizes.some((entry) => entry.slug === prize.slug)) {
        existing.prizes.push(prize);
      }
    }
  }
  return [...byKey.values()];
}

function importFromCsv(filePath: string): {
  draws: NormalizedDraw[];
  sourceSlug: string;
} {
  const text = readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
  const rows = parseCsv(text);
  if (rows.length < 2) throw new Error("CSV file is empty");

  const header = rows[0]?.map((cell) => cell.trim().toLowerCase()) ?? [];
  const required = ["lottery", "drawdate", "prizeslug", "numbers"];
  for (const column of required) {
    if (!header.includes(column)) {
      throw new Error(
        `CSV must include columns: ${required.join(", ")}. Found: ${header.join(", ")}`,
      );
    }
  }

  const indexOf = (name: string) => header.indexOf(name);
  const draws: NormalizedDraw[] = [];

  for (const row of rows.slice(1)) {
    const lotteryValue = row[indexOf("lottery")]?.trim() ?? "";
    const drawDate = row[indexOf("drawdate")]?.trim() ?? "";
    const prizeSlug = row[indexOf("prizeslug")]?.trim() ?? "";
    const rawNumbers = row[indexOf("numbers")]?.trim() ?? "";
    const amount = row[indexOf("amount")]?.trim() || null;

    if (!isLotterySlug(lotteryValue)) {
      throw new Error(`Unknown lottery in CSV: ${lotteryValue}`);
    }
    if (!isValidIsoDate(drawDate)) {
      throw new Error(`Invalid drawDate in CSV: ${drawDate}`);
    }

    const numbers = rawNumbers
      .split(/[|;\s]+/)
      .map((value) => value.trim())
      .filter(Boolean);

    const draw = buildDraw(
      lotteryValue,
      drawDate,
      prizeSlug,
      numbers,
      amount,
    );
    if (!draw) {
      throw new Error(
        `Unknown prize slug "${prizeSlug}" for ${lotteryValue}`,
      );
    }
    draws.push(draw);
  }

  return { draws: mergePrizes(draws), sourceSlug: "manual-import" };
}

function importFromJson(
  filePath: string,
  lotteryArg: LotterySlug | null,
): { draws: NormalizedDraw[]; sourceSlug: string } {
  const parsed = JSON.parse(readFileSync(filePath, "utf8")) as unknown;

  const normalized: NormalizedDraw[] = [];
  let sawGlo = false;
  let sawPhonhuai = false;

  const handleEntry = (entry: unknown) => {
    if (!entry || typeof entry !== "object") return;
    const object = entry as Record<string, unknown>;

    if ("response" in object) {
      if (!lotteryArg) {
        throw new Error("--lottery is required when importing raw GLO JSON");
      }
      const draws = normalizeGloResponse(entry, lotteryArg);
      if (draws.length > 0) sawGlo = true;
      normalized.push(...draws);
      return;
    }

    if (Array.isArray(object.data)) {
      const lotteryValue =
        (typeof object.lottery === "string" && object.lottery) ||
        (typeof (object.data[0] as { lottery?: string } | undefined)?.lottery ===
          "string"
          ? ((object.data[0] as { lottery?: string }).lottery as string)
          : null) ||
        lotteryArg;
      if (!lotteryValue || !isLotterySlug(lotteryValue)) {
        throw new Error(
          "Cannot determine lottery for public API JSON. Pass --lottery.",
        );
      }
      const draws = normalizePhonhuaiResponse(entry, lotteryValue);
      if (draws.length > 0) sawPhonhuai = true;
      normalized.push(...draws);
      return;
    }

    // Normalized draw shape: { lottery, drawDate, prizes: [{ slug, numbers }] }
    if (
      typeof object.lottery === "string" &&
      typeof object.drawDate === "string" &&
      Array.isArray(object.prizes)
    ) {
      if (!isLotterySlug(object.lottery)) {
        throw new Error(`Unknown lottery: ${object.lottery}`);
      }
      const prizes = (object.prizes as Array<Record<string, unknown>>)
        .map((prize) => {
          const definition = getPrize(object.lottery as LotterySlug, String(prize.slug));
          if (!definition || !Array.isArray(prize.numbers)) return null;
          return {
            slug: definition.slug,
            nameTh: definition.nameTh,
            amount:
              typeof prize.amount === "string" ? prize.amount : null,
            digitCount: definition.digitCount,
            numbers: (prize.numbers as unknown[])
              .filter((value): value is string => typeof value === "string")
              .map((value) => value.trim()),
          };
        })
        .filter((prize): prize is NonNullable<typeof prize> => prize !== null);

      if (prizes.length === 0) return;

      normalized.push({
        lotterySlug: object.lottery,
        drawDate: object.drawDate,
        drawIdentifier:
          typeof object.drawIdentifier === "string"
            ? object.drawIdentifier
            : "",
        sourceSlug: "manual-import",
        sourceRef:
          typeof object.sourceRef === "string" ? object.sourceRef : null,
        status: object.status === "confirmed" ? "confirmed" : "provisional",
        prizes,
        raw: entry,
      });
    }
  };

  if (Array.isArray(parsed)) {
    parsed.forEach(handleEntry);
  } else if (parsed && typeof parsed === "object") {
    const object = parsed as Record<string, unknown>;
    if (Array.isArray(object.draws)) {
      object.draws.forEach(handleEntry);
    } else {
      handleEntry(parsed);
    }
  }

  if (normalized.length === 0) {
    throw new Error("No importable draws found in JSON file");
  }

  const sourceSlug =
    sawGlo && !sawPhonhuai
      ? "glo-official"
      : sawPhonhuai && !sawGlo
        ? "phonhuai-public"
        : "manual-import";

  return { draws: mergePrizes(normalized), sourceSlug };
}

async function importFromProvider(
  lottery: LotterySlug,
  from: string | undefined,
  to: string | undefined,
  limit: number | undefined,
) {
  const providers = getProvidersForLottery(lottery);
  const provider = providers[0];
  if (!provider) throw new Error(`No provider for ${lottery}`);

  const draws = await provider.fetchHistory(lottery, {
    from,
    to,
    limit,
    onProgress: (message) => console.log(`  · ${message}`),
  });

  return { draws, sourceSlug: provider.slug };
}

async function main() {
  const file = readArg("file");
  const lotteryArgRaw = readArg("lottery");
  const lotteryArg =
    lotteryArgRaw && isLotterySlug(lotteryArgRaw) ? lotteryArgRaw : null;
  if (lotteryArgRaw && !lotteryArg) {
    throw new Error(`Unknown lottery: ${lotteryArgRaw}`);
  }

  const from = readArg("from");
  const to = readArg("to");
  const limit = readArg("limit") ? Number(readArg("limit")) : undefined;

  if (from && !isValidIsoDate(from)) throw new Error(`Invalid --from: ${from}`);
  if (to && !isValidIsoDate(to)) throw new Error(`Invalid --to: ${to}`);

  let draws: NormalizedDraw[] = [];
  let sourceSlug = "manual-import";

  if (file) {
    const resolved = resolve(process.cwd(), file);
    const extension = extname(resolved).toLowerCase();
    if (extension === ".csv") {
      ({ draws, sourceSlug } = importFromCsv(resolved));
    } else if (extension === ".json") {
      ({ draws, sourceSlug } = importFromJson(resolved, lotteryArg));
    } else {
      throw new Error("Only .csv and .json files are supported");
    }
    console.log(`Loaded ${draws.length} draws from ${file}`);
  } else {
    if (!lotteryArg) {
      throw new Error(
        "Usage: pnpm data:import -- --lottery <thai-government|lao-lottery> [--from YYYY-MM-DD --to YYYY-MM-DD] | --file <path.csv|path.json>",
      );
    }

    const lottery = getLottery(lotteryArg);
    if (!lottery) throw new Error(`Unknown lottery: ${lotteryArg}`);

    if (lotteryArg === "lao-lottery") {
      console.log(
        "หมายเหตุ: Public Results API ไม่รองรับ offset และจำกัด 20 งวดต่อคำขอ",
      );
      console.log(
        "สำหรับประวัติย้อนหลังมากกว่า 20 งวด ให้ใช้ไฟล์ CSV/JSON ที่ตรวจสอบแล้วผ่าน --file",
      );
    }

    ({ draws, sourceSlug } = await importFromProvider(
      lotteryArg,
      from,
      to,
      limit,
    ));
  }

  if (draws.length === 0) {
    console.log("No draws to import.");
    return;
  }

  const override = readArg("source");
  if (override) sourceSlug = override;

  const lock = await acquireSyncLock();
  if (!lock.acquired) {
    throw new Error("Another sync/import is already running");
  }

  try {
    const summary = await importNormalizedDraws(draws, sourceSlug, {
      onProgress: (message) => console.log(`  · ${message}`),
    });

    console.log(
      `✓ Import complete: inserted=${summary.insertedCount} updated=${summary.updatedCount} ` +
        `skipped=${summary.skippedCount} conflicts=${summary.conflictCount} invalid=${summary.invalidCount}`,
    );
    for (const message of summary.messages.slice(0, 20)) {
      console.log(`  ${message}`);
    }
    if (summary.invalidCount > 0) process.exitCode = 1;
  } finally {
    await lock.release();
  }
}

main()
  .catch((error) => {
    console.error("✗ Import failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
  });
