import {
  getLottery,
  getPrize,
  LOTTERIES,
  type LotterySlug,
} from "@/lib/lotteries";
import { eachDate, isValidIsoDate, todayInBangkok } from "@/lib/utils";
import { fetchJson, sleep } from "./http";
import type {
  LotteryProvider,
  NormalizedDraw,
  NormalizedPrize,
  ValidationResult,
} from "./types";

export const GLO_LATEST_URL =
  "https://www.glo.or.th/api/lottery/getLatestLottery";
export const GLO_BY_DATE_URL =
  "https://www.glo.or.th/api/checking/getLotteryResult";

interface GloNumber {
  round?: number;
  value?: string;
}

interface GloPrize {
  price?: string;
  number?: GloNumber[];
}

interface GloResult {
  date?: string;
  period?: number[];
  sheetId?: string;
  data?: Record<string, GloPrize>;
}

const GLO_KEY_BY_PRIZE: Record<string, string> = {
  "first-prize": "first",
  "near-first-prize": "near1",
  "second-prize": "second",
  "third-prize": "third",
  "fourth-prize": "fourth",
  "fifth-prize": "fifth",
  "first-three-digit": "last3f",
  "last-three-digit": "last3b",
  "last-two-digit": "last2",
};

function normalizeAmount(value: string | undefined): string | null {
  if (!value) return null;
  const numeric = Number(value.replaceAll(",", ""));
  if (!Number.isFinite(numeric)) return value;
  return String(numeric);
}

function extractResult(raw: unknown): GloResult | null {
  if (!raw || typeof raw !== "object") return null;
  const envelope = raw as {
    status?: boolean;
    response?: (GloResult & { result?: GloResult }) | null;
  };
  if (envelope.status !== true) return null;
  const response = envelope.response;
  if (!response) return null;
  if (response.result && typeof response.result === "object") {
    return response.result;
  }
  if (response.date && response.data) return response;
  return null;
}

export function normalizeGloResponse(
  raw: unknown,
  lotterySlug: LotterySlug,
): NormalizedDraw[] {
  const result = extractResult(raw);
  if (!result?.date || !result.data) return [];

  const lottery = getLottery(lotterySlug);
  if (!lottery) return [];

  const prizes: NormalizedPrize[] = [];

  for (const definition of lottery.prizes) {
    const rawKey = GLO_KEY_BY_PRIZE[definition.slug];
    if (!rawKey) continue;
    const rawPrize = result.data[rawKey];
    if (!rawPrize?.number) continue;

    const numbers = [...rawPrize.number]
      .filter(
        (entry): entry is GloNumber & { value: string } =>
          typeof entry?.value === "string",
      )
      .sort((a, b) => (a.round ?? 0) - (b.round ?? 0))
      .map((entry) => entry.value.trim())
      .filter((value) => value.length > 0);

    if (numbers.length === 0) continue;

    prizes.push({
      slug: definition.slug,
      nameTh: definition.nameTh,
      amount: normalizeAmount(rawPrize.price),
      digitCount: definition.digitCount,
      numbers,
    });
  }

  if (prizes.length === 0) return [];

  return [
    {
      lotterySlug,
      drawDate: result.date,
      drawIdentifier: Array.isArray(result.period)
        ? result.period.join("/")
        : "",
      sourceSlug: "glo-official",
      sourceRef: result.sheetId ?? null,
      status: "confirmed",
      prizes,
      raw,
    },
  ];
}

function validateGloDraw(draw: NormalizedDraw): ValidationResult {
  const errors: string[] = [];

  if (!isValidIsoDate(draw.drawDate)) {
    errors.push(`Invalid draw date: ${draw.drawDate}`);
  }
  if (draw.prizes.length === 0) {
    errors.push("Draw has no prizes");
  }
  if (draw.lotterySlug === "thai-government") {
    if (!draw.prizes.some((p) => p.slug === "first-prize")) {
      errors.push("Thai government draw is missing first-prize");
    }
    if (!draw.prizes.some((p) => p.slug === "last-two-digit")) {
      errors.push("Thai government draw is missing last-two-digit");
    }
  }

  const seen = new Set<string>();
  for (const prize of draw.prizes) {
    if (seen.has(prize.slug)) {
      errors.push(`Duplicate prize slug: ${prize.slug}`);
    }
    seen.add(prize.slug);

    const definition = getPrize(draw.lotterySlug, prize.slug);
    if (!definition) {
      errors.push(`Unknown prize slug: ${prize.slug}`);
      continue;
    }
    if (prize.numbers.length === 0) {
      errors.push(`Prize ${prize.slug} has no numbers`);
    }
    for (const number of prize.numbers) {
      if (!new RegExp(`^\\d{${definition.digitCount}}$`).test(number)) {
        errors.push(
          `Prize ${prize.slug} has invalid number "${number}" (expected ${definition.digitCount} digits)`,
        );
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

export const gloProvider: LotteryProvider = {
  slug: "glo-official",
  name: "สำนักงานสลากกินแบ่งรัฐบาล (GLO)",
  supportedLotteries: ["thai-government"],
  supportsHistory: true,
  historyLimit: null,

  async fetchLatest(lottery, signal) {
    if (!this.supportedLotteries.includes(lottery)) {
      throw new Error(`GLO provider does not support ${lottery}`);
    }
    const raw = await fetchJson(
      GLO_LATEST_URL,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      },
      { signal },
    );
    const draws = this.normalizeResponse(raw, lottery);
    if (draws.length === 0) {
      throw new Error("GLO latest-lottery response did not contain a draw");
    }
    return draws;
  },

  async fetchHistory(lottery, options = {}) {
    if (!this.supportedLotteries.includes(lottery)) {
      throw new Error(`GLO provider does not support ${lottery}`);
    }

    const to = options.to ?? todayInBangkok();
    const from =
      options.from ??
      new Date(Date.now() - 90 * 86_400_000).toISOString().slice(0, 10);

    if (!isValidIsoDate(from) || !isValidIsoDate(to) || from > to) {
      throw new Error(`Invalid date range: ${from} → ${to}`);
    }

    const delayMs = options.delayMs ?? 120;
    const draws: NormalizedDraw[] = [];
    // Thai Government Lottery draws occur around the 1st and 16th of each month
    // (shifted by 1–2 days on public holidays such as Jan 17, May 2, Dec 30).
    const CANDIDATE_DAYS = new Set([
      "01",
      "02",
      "14",
      "15",
      "16",
      "17",
      "29",
      "30",
      "31",
    ]);

    for (const date of eachDate(from, to)) {
      if (options.signal?.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }

      const [year, month, day] = date.split("-");
      if (!day || !CANDIDATE_DAYS.has(day)) continue;
      const raw = await fetchJson(
        GLO_BY_DATE_URL,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ date: day, month, year }),
        },
        { signal: options.signal },
      );

      const normalized = this.normalizeResponse(raw, lottery);
      if (normalized.length > 0) {
        const draw = normalized[0];
        if (draw) {
          draws.push(draw);
          options.onProgress?.(`พบผลงวดวันที่ ${date}`);
        }
      }

      if (delayMs > 0) {
        await sleep(delayMs, options.signal);
      }
    }

    return draws;
  },

  normalizeResponse: normalizeGloResponse,
  validateDraw: validateGloDraw,
};

export const GLO_PRIZE_KEYS = Object.fromEntries(
  LOTTERIES["thai-government"].prizes.map((prize) => [
    prize.slug,
    GLO_KEY_BY_PRIZE[prize.slug] ?? null,
  ]),
);
