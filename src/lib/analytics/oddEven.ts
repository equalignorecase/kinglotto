import type { CountEntry, DrawNumbers } from "./types";

export interface OddEvenResult {
  totalNumbers: number;
  totalDigits: number;
  evenNumbers: number;
  oddNumbers: number;
  evenNumberRate: number;
  oddNumberRate: number;
  evenDigits: number;
  oddDigits: number;
  evenDigitRate: number;
  oddDigitRate: number;
  patterns: CountEntry[];
  byPosition: Array<{
    position: number;
    even: number;
    odd: number;
    total: number;
  }>;
  allEvenDigits: number;
  allOddDigits: number;
}

/**
 * Odd/even analysis.
 *
 * - Number parity follows the final digit (the convention used when checking a
 *   two-digit prize).
 * - Digit parity counts every digit independently.
 * - Pattern is the per-position parity sequence, e.g. "EOE".
 */
export function computeOddEven(
  draws: DrawNumbers[],
  digitCount: number,
): OddEvenResult {
  let totalNumbers = 0;
  let totalDigits = 0;
  let evenNumbers = 0;
  let oddNumbers = 0;
  let evenDigits = 0;
  let oddDigits = 0;
  let allEvenDigits = 0;
  let allOddDigits = 0;

  const patternCounts = new Map<string, number>();
  const positionCounts = Array.from({ length: digitCount }, () => ({
    even: 0,
    odd: 0,
  }));

  for (const draw of draws) {
    for (const number of draw.numbers) {
      if (number.length !== digitCount || !/^\d+$/.test(number)) continue;

      totalNumbers += 1;
      const lastDigit = Number(number[number.length - 1]);
      if (lastDigit % 2 === 0) evenNumbers += 1;
      else oddNumbers += 1;

      let pattern = "";
      let evenInNumber = 0;
      let oddInNumber = 0;

      for (let position = 0; position < digitCount; position += 1) {
        const digit = Number(number[position]);
        if (!Number.isInteger(digit)) continue;
        totalDigits += 1;
        const parity = digit % 2 === 0 ? "E" : "O";
        pattern += parity;

        const counts = positionCounts[position];
        if (counts) {
          if (parity === "E") counts.even += 1;
          else counts.odd += 1;
        }

        if (parity === "E") {
          evenDigits += 1;
          evenInNumber += 1;
        } else {
          oddDigits += 1;
          oddInNumber += 1;
        }
      }

      if (evenInNumber === digitCount) allEvenDigits += 1;
      if (oddInNumber === digitCount) allOddDigits += 1;

      patternCounts.set(pattern, (patternCounts.get(pattern) ?? 0) + 1);
    }
  }

  const patterns: CountEntry[] = [...patternCounts.entries()]
    .map(([value, count]) => ({
      value,
      count,
      relative: totalNumbers > 0 ? count / totalNumbers : 0,
    }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));

  return {
    totalNumbers,
    totalDigits,
    evenNumbers,
    oddNumbers,
    evenNumberRate: totalNumbers > 0 ? evenNumbers / totalNumbers : 0,
    oddNumberRate: totalNumbers > 0 ? oddNumbers / totalNumbers : 0,
    evenDigits,
    oddDigits,
    evenDigitRate: totalDigits > 0 ? evenDigits / totalDigits : 0,
    oddDigitRate: totalDigits > 0 ? oddDigits / totalDigits : 0,
    patterns,
    byPosition: positionCounts.map((counts, position) => ({
      position,
      even: counts.even,
      odd: counts.odd,
      total: counts.even + counts.odd,
    })),
    allEvenDigits,
    allOddDigits,
  };
}

export const PARITY_LABELS_TH: Record<string, string> = {
  E: "คู่",
  O: "คี่",
};

export function formatParityPattern(pattern: string): string {
  return [...pattern].map((token) => PARITY_LABELS_TH[token] ?? token).join(" · ");
}
