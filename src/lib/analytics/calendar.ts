import type { CountEntry, DrawNumbers, SampleWarning } from "./types";
import { sampleWarning } from "./types";

export const THAI_WEEKDAYS = [
  "อาทิตย์",
  "จันทร์",
  "อังคาร",
  "พุธ",
  "พฤหัสบดี",
  "ศุกร์",
  "เสาร์",
] as const;

export const THAI_MONTHS = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
] as const;

export interface CalendarGroup {
  key: string;
  label: string;
  drawCount: number;
  numberCount: number;
  share: number;
  digitDistribution: CountEntry[];
  warning: SampleWarning;
}

export interface CalendarResult {
  totalDraws: number;
  range: { from: string | null; to: string | null };
  byWeekday: CalendarGroup[];
  byMonth: CalendarGroup[];
  byYear: CalendarGroup[];
  warning: SampleWarning;
}

function utcDate(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00Z`);
}

function buildGroups(
  draws: DrawNumbers[],
  keyOf: (draw: DrawNumbers) => string,
  labelOf: (key: string) => string,
  order: string[],
  digitCount: number,
  sampleThreshold: number,
): CalendarGroup[] {
  const groups = new Map<
    string,
    { draws: number; numbers: number; digits: number[] }
  >();

  for (const key of order) {
    groups.set(key, {
      draws: 0,
      numbers: 0,
      digits: Array.from({ length: 10 }, () => 0),
    });
  }

  for (const draw of draws) {
    const key = keyOf(draw);
    const group = groups.get(key) ?? {
      draws: 0,
      numbers: 0,
      digits: Array.from({ length: 10 }, () => 0),
    };
    group.draws += 1;
    for (const number of draw.numbers) {
      if (number.length !== digitCount || !/^\d+$/.test(number)) continue;
      group.numbers += 1;
      for (const digit of number) {
        const value = Number(digit);
        group.digits[value] = (group.digits[value] ?? 0) + 1;
      }
    }
    groups.set(key, group);
  }

  const totalDraws = draws.length;

  return [...groups.entries()]
    .filter(([, value]) => value.draws > 0)
    .map(([key, value]) => {
      const totalDigits = value.digits.reduce((sum, count) => sum + count, 0);
      return {
        key,
        label: labelOf(key),
        drawCount: value.draws,
        numberCount: value.numbers,
        share: totalDraws > 0 ? value.draws / totalDraws : 0,
        digitDistribution: value.digits.map((count, digit) => ({
          value: String(digit),
          count,
          relative: totalDigits > 0 ? count / totalDigits : 0,
        })),
        warning: sampleWarning(value.draws, sampleThreshold),
      };
    });
}

/**
 * Calendar analysis grouped by weekday, month, and year. Draw dates are
 * calendar dates in Asia/Bangkok, so UTC date parts are used to avoid
 * off-by-one errors.
 */
export function analyzeCalendar(
  draws: DrawNumbers[],
  digitCount: number,
  sampleThreshold = 30,
): CalendarResult {
  const sorted = [...draws].sort((a, b) => (a.drawDate < b.drawDate ? -1 : 1));

  const byWeekday = buildGroups(
    sorted,
    (draw) => String(utcDate(draw.drawDate).getUTCDay()),
    (key) => THAI_WEEKDAYS[Number(key)] ?? key,
    ["0", "1", "2", "3", "4", "5", "6"],
    digitCount,
    sampleThreshold,
  );

  const byMonth = buildGroups(
    sorted,
    (draw) => String(utcDate(draw.drawDate).getUTCMonth() + 1),
    (key) => THAI_MONTHS[Number(key) - 1] ?? key,
    Array.from({ length: 12 }, (_, index) => String(index + 1)),
    digitCount,
    sampleThreshold,
  );

  const years = [
    ...new Set(sorted.map((draw) => String(utcDate(draw.drawDate).getUTCFullYear()))),
  ].sort();
  const byYear = buildGroups(
    sorted,
    (draw) => String(utcDate(draw.drawDate).getUTCFullYear()),
    (key) => `${Number(key) + 543} (${key})`,
    years,
    digitCount,
    sampleThreshold,
  );

  return {
    totalDraws: sorted.length,
    range: {
      from: sorted[0]?.drawDate ?? null,
      to: sorted[sorted.length - 1]?.drawDate ?? null,
    },
    byWeekday,
    byMonth,
    byYear,
    warning: sampleWarning(sorted.length, sampleThreshold),
  };
}
