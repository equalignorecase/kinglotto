import type {
  CountEntry,
  DrawNumbers,
  FrequencyResult,
  PositionFrequency,
} from "./types";

function toEntries(counts: number[], total: number, width = 1): CountEntry[] {
  return counts.map((count, index) => ({
    value: String(index).padStart(width, "0"),
    count,
    relative: total > 0 ? count / total : 0,
  }));
}

/**
 * Digit frequency (0–9) across all numbers in the selected prize, overall and
 * per digit position. Leading zeros are preserved because numbers are strings.
 */
export function computeDigitFrequency(
  draws: DrawNumbers[],
  digitCount: number,
): FrequencyResult {
  const overall = Array.from({ length: 10 }, () => 0);
  const positions = Array.from({ length: digitCount }, () =>
    Array.from({ length: 10 }, () => 0),
  );

  let totalObservations = 0;
  let distinctObservations = 0;

  for (const draw of draws) {
    for (const number of draw.numbers) {
      if (number.length !== digitCount || !/^\d+$/.test(number)) continue;
      distinctObservations += 1;
      for (let position = 0; position < digitCount; position += 1) {
        const digit = Number(number[position]);
        if (!Number.isInteger(digit)) continue;
        overall[digit] = (overall[digit] ?? 0) + 1;
        const positionCounts = positions[position];
        if (positionCounts) {
          positionCounts[digit] = (positionCounts[digit] ?? 0) + 1;
        }
        totalObservations += 1;
      }
    }
  }

  const byPosition: PositionFrequency[] = positions.map(
    (counts, position) => {
      const total = counts.reduce((sum, value) => sum + value, 0);
      return {
        position,
        total,
        entries: toEntries(counts, total),
      };
    },
  );

  return {
    totalObservations,
    distinctObservations,
    entries: toEntries(overall, totalObservations),
    byPosition,
  };
}

export interface PairFrequencyOptions {
  /** `sliding` counts every contiguous 2-digit window; `whole` only exact 2-digit numbers. */
  mode?: "sliding" | "whole";
}

/** Pair frequency (00–99). For longer numbers, adjacent windows are counted. */
export function computePairFrequency(
  draws: DrawNumbers[],
  options: PairFrequencyOptions = {},
): FrequencyResult {
  const mode = options.mode ?? "sliding";
  const counts = Array.from({ length: 100 }, () => 0);
  let totalObservations = 0;

  for (const draw of draws) {
    for (const number of draw.numbers) {
      if (!/^\d+$/.test(number)) continue;
      if (mode === "whole") {
        if (number.length !== 2) continue;
        const pair = Number(number);
        counts[pair] = (counts[pair] ?? 0) + 1;
        totalObservations += 1;
        continue;
      }
      for (let index = 0; index <= number.length - 2; index += 1) {
        const pair = Number(number.slice(index, index + 2));
        if (!Number.isInteger(pair)) continue;
        counts[pair] = (counts[pair] ?? 0) + 1;
        totalObservations += 1;
      }
    }
  }

  return {
    totalObservations,
    distinctObservations: draws.reduce((sum, draw) => sum + draw.numbers.length, 0),
    entries: toEntries(counts, totalObservations, 2),
    byPosition: [],
  };
}

/** Frequency of whole prize numbers. Only observed values are returned. */
export function computeNumberFrequency(
  draws: DrawNumbers[],
  digitCount: number,
): { entries: CountEntry[]; totalObservations: number; universeSize: number } {
  const counts = new Map<string, number>();
  let totalObservations = 0;

  for (const draw of draws) {
    for (const number of draw.numbers) {
      if (number.length !== digitCount || !/^\d+$/.test(number)) continue;
      counts.set(number, (counts.get(number) ?? 0) + 1);
      totalObservations += 1;
    }
  }

  const entries = [...counts.entries()]
    .map(([value, count]) => ({
      value,
      count,
      relative: totalObservations > 0 ? count / totalObservations : 0,
    }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));

  return {
    entries,
    totalObservations,
    universeSize: 10 ** digitCount,
  };
}

/** Returns the most recent `window` draws (chronological order preserved). */
export function rollingWindow<T>(draws: T[], window: number | null): T[] {
  if (window == null || window <= 0 || window >= draws.length) return draws;
  return draws.slice(draws.length - window);
}

/** Relative frequency of a value given its absolute count. */
export function relativeFrequency(count: number, total: number): number {
  return total > 0 ? count / total : 0;
}
