import { getLottery, getPrize, type LotterySlug } from "@/lib/lotteries";
import { isValidIsoDate } from "@/lib/utils";
import { fetchJson } from "./http";
import type {
  HistoryOptions,
  LotteryProvider,
  NormalizedDraw,
  NormalizedPrize,
  ValidationResult,
} from "./types";

export const PHONHUAI_RESULTS_URL =
  "https://xn--t3cmiit.com/api/public/results";

interface PhonhuaiPrize {
  slug?: string;
  name?: string;
  amount?: string;
  numbers?: string[];
}

interface PhonhuaiDraw {
  lottery?: string;
  lotteryName?: string;
  drawDate?: string;
  displayName?: string;
  prizes?: PhonhuaiPrize[];
}

interface PhonhuaiEnvelope {
  success?: boolean;
  data?: PhonhuaiDraw[];
  error?: string;
}

const SLUG_ALIASES: Record<string, string> = {
  "front-three-digit": "first-three-digit",
  "near-first": "near-first-prize",
  first: "first-prize",
  second: "second-prize",
  third: "third-prize",
  fourth: "fourth-prize",
  fifth: "fifth-prize",
  last2: "last-two-digit",
  last3b: "last-three-digit",
  last3f: "first-three-digit",
};

function normalizeAmount(value: string | undefined): string | null {
  if (!value) return null;
  const numeric = Number(value.replaceAll(",", ""));
  if (!Number.isFinite(numeric)) return value;
  return String(numeric);
}

export function normalizePhonhuaiResponse(
  raw: unknown,
  lotterySlug: LotterySlug,
): NormalizedDraw[] {
  const envelope = raw as PhonhuaiEnvelope | null;
  if (!envelope || envelope.success !== true || !Array.isArray(envelope.data)) {
    return [];
  }

  const lottery = getLottery(lotterySlug);
  if (!lottery) return [];

  const draws: NormalizedDraw[] = [];

  for (const entry of envelope.data) {
    if (!entry.drawDate || !Array.isArray(entry.prizes)) continue;

    const prizes: NormalizedPrize[] = [];

    for (const rawPrize of entry.prizes) {
      if (!rawPrize.slug || !Array.isArray(rawPrize.numbers)) continue;
      const canonicalSlug = SLUG_ALIASES[rawPrize.slug] ?? rawPrize.slug;
      const definition = getPrize(lotterySlug, canonicalSlug);
      if (!definition) continue;

      const numbers = rawPrize.numbers
        .filter((value): value is string => typeof value === "string")
        .map((value) => value.trim())
        .filter((value) => value.length > 0);

      if (numbers.length === 0) continue;

      prizes.push({
        slug: canonicalSlug,
        nameTh: definition.nameTh,
        amount: normalizeAmount(rawPrize.amount),
        digitCount: definition.digitCount,
        numbers,
      });
    }

    if (prizes.length === 0) continue;

    draws.push({
      lotterySlug,
      drawDate: entry.drawDate,
      drawIdentifier: "",
      sourceSlug: "phonhuai-public",
      sourceRef: entry.displayName ?? null,
      // Public aggregator data is not the official announcement.
      status: "provisional",
      prizes,
      raw: entry,
    });
  }

  return draws;
}

function validatePhonhuaiDraw(draw: NormalizedDraw): ValidationResult {
  const errors: string[] = [];

  if (!isValidIsoDate(draw.drawDate)) {
    errors.push(`Invalid draw date: ${draw.drawDate}`);
  }
  if (draw.prizes.length === 0) {
    errors.push("Draw has no prizes");
  }
  if (draw.lotterySlug === "lao-lottery") {
    if (!draw.prizes.some((p) => p.slug === "last-four-digit")) {
      errors.push("Lao draw is missing last-four-digit");
    }
  }

  const seen = new Set<string>();
  for (const prize of draw.prizes) {
    if (seen.has(prize.slug)) errors.push(`Duplicate prize: ${prize.slug}`);
    seen.add(prize.slug);

    const definition = getPrize(draw.lotterySlug, prize.slug);
    if (!definition) {
      errors.push(`Unknown prize slug: ${prize.slug}`);
      continue;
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

async function requestResults(
  lottery: LotterySlug,
  limit: number,
  signal?: AbortSignal,
): Promise<unknown> {
  const url = new URL(PHONHUAI_RESULTS_URL);
  url.searchParams.set("lottery", lottery);
  url.searchParams.set("limit", String(limit));

  return fetchJson(
    url.toString(),
    { method: "GET" },
    { signal, retries: 3 },
  );
}

export const phonhuaiProvider: LotteryProvider = {
  slug: "phonhuai-public",
  name: "ผลหวย.com (Public Results API)",
  supportedLotteries: ["thai-government", "lao-lottery"],
  supportsHistory: true,
  historyLimit: 20,

  async fetchLatest(lottery, signal) {
    const raw = await requestResults(lottery, 1, signal);
    const draws = this.normalizeResponse(raw, lottery);
    if (draws.length === 0) {
      throw new Error("ผลหวย.com latest-results response did not contain a draw");
    }
    return draws.slice(0, 1);
  },

  async fetchHistory(lottery, options: HistoryOptions = {}) {
    // The public API has no offset/date parameters and caps at 20 draws per
    // request. We therefore return only the most recent 20 draws and filter
    // them locally when a date range is supplied.
    const requested = options.limit ?? this.historyLimit ?? 20;
    const limit = Math.max(1, Math.min(requested, 20));
    const raw = await requestResults(lottery, limit, options.signal);
    let draws = this.normalizeResponse(raw, lottery);

    if (options.from) {
      draws = draws.filter((draw) => draw.drawDate >= options.from!);
    }
    if (options.to) {
      draws = draws.filter((draw) => draw.drawDate <= options.to!);
    }

    return draws.sort((a, b) => (a.drawDate < b.drawDate ? -1 : 1));
  },

  normalizeResponse: normalizePhonhuaiResponse,
  validateDraw: validatePhonhuaiDraw,
};
