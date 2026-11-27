import {
  getLottery,
  isLotterySlug,
  type LotteryDefinition,
  type LotterySlug,
} from "@/lib/lotteries";
import { isValidIsoDate } from "@/lib/utils";

export const WINDOW_OPTIONS = [
  { value: "10", label: "10 งวดล่าสุด" },
  { value: "30", label: "30 งวดล่าสุด" },
  { value: "50", label: "50 งวดล่าสุด" },
  { value: "100", label: "100 งวดล่าสุด" },
  { value: "all", label: "ข้อมูลทั้งหมด" },
] as const;

export function parseLotteryParam(value: string | undefined): LotterySlug {
  return value && isLotterySlug(value) ? value : "thai-government";
}

export function parsePrizeParam(
  lotterySlug: LotterySlug,
  value: string | undefined,
): string {
  const lottery = getLottery(lotterySlug);
  if (!lottery) return "";
  if (value && lottery.prizes.some((prize) => prize.slug === value)) {
    return value;
  }
  return lottery.defaultPrizeSlug;
}

export function parseWindowParam(value: string | undefined): number | null {
  if (!value || value === "all") return null;
  const parsed = Number(value);
  return [10, 30, 50, 100].includes(parsed) ? parsed : null;
}

export function parseDateParam(value: string | undefined): string | undefined {
  return value && isValidIsoDate(value) ? value : undefined;
}

export function parsePageParam(value: string | undefined): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
}

export function parseEnumParam<T extends string>(
  value: string | undefined,
  allowed: readonly T[],
  fallback: T,
): T {
  return value && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

export function buildFilterHref(
  pathname: string,
  current: URLSearchParams,
  updates: Record<string, string | null>,
): string {
  const params = new URLSearchParams(current.toString());
  for (const [key, value] of Object.entries(updates)) {
    if (value === null || value === "") params.delete(key);
    else params.set(key, value);
  }
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export function prizeOptions(lottery: LotteryDefinition) {
  return lottery.prizes.map((prize) => ({
    value: prize.slug,
    label: `${prize.nameTh} (${prize.digitCount} หลัก)`,
  }));
}

export function windowLabel(window: number | null): string {
  return window ? `${window} งวดล่าสุด` : "ข้อมูลทั้งหมด";
}
