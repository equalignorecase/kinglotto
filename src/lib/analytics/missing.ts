import type { DrawNumbers } from "./types";

export interface MissingEntry {
  value: string;
  count: number;
  lastSeenDate: string | null;
  lastSeenDrawIndex: number | null;
  /** Number of draws since the value last appeared. 0 means the latest draw. */
  drawsSince: number | null;
  neverAppeared: boolean;
}

export interface MissingResult {
  totalDraws: number;
  universeSize: number;
  entries: MissingEntry[];
  neverAppearedCount: number;
}

type Extractor = (number: string) => string[];

function digitExtractor(number: string): string[] {
  return [...number];
}

function pairExtractor(number: string): string[] {
  const pairs: string[] = [];
  for (let index = 0; index <= number.length - 2; index += 1) {
    pairs.push(number.slice(index, index + 2));
  }
  return pairs;
}

export function computeMissing(
  draws: DrawNumbers[],
  digitCount: number,
  mode: "digit" | "pair" = "digit",
): MissingResult {
  const width = mode === "digit" ? 1 : 2;
  const universeSize = 10 ** width;
  const extractor: Extractor = mode === "digit" ? digitExtractor : pairExtractor;

  const counts = new Map<string, number>();
  const lastIndex = new Map<string, number>();

  draws.forEach((draw, drawIndex) => {
    for (const number of draw.numbers) {
      if (number.length !== digitCount || !/^\d+$/.test(number)) continue;
      for (const value of extractor(number)) {
        counts.set(value, (counts.get(value) ?? 0) + 1);
        lastIndex.set(value, drawIndex);
      }
    }
  });

  const entries: MissingEntry[] = [];
  for (let value = 0; value < universeSize; value += 1) {
    const key = String(value).padStart(width, "0");
    const count = counts.get(key) ?? 0;
    const index = lastIndex.get(key);
    const neverAppeared = index == null;
    entries.push({
      value: key,
      count,
      lastSeenDate: neverAppeared ? null : (draws[index]?.drawDate ?? null),
      lastSeenDrawIndex: neverAppeared ? null : index,
      drawsSince: neverAppeared ? null : draws.length - 1 - index,
      neverAppeared,
    });
  }

  entries.sort((a, b) => {
    if (a.neverAppeared !== b.neverAppeared) return a.neverAppeared ? -1 : 1;
    return (b.drawsSince ?? 0) - (a.drawsSince ?? 0) || a.value.localeCompare(b.value);
  });

  return {
    totalDraws: draws.length,
    universeSize,
    entries,
    neverAppearedCount: entries.filter((entry) => entry.neverAppeared).length,
  };
}

export interface MissingNumberResult extends MissingResult {
  digitCount: number;
}

/**
 * Missing whole prize numbers. Only intended for small universes (≤ 4 digits);
 * callers must guard larger digit counts to avoid 1,000,000-row payloads.
 */
export function computeMissingNumbers(
  draws: DrawNumbers[],
  digitCount: number,
): MissingNumberResult {
  const universeSize = 10 ** digitCount;
  const counts = new Map<string, number>();
  const lastIndex = new Map<string, number>();

  draws.forEach((draw, drawIndex) => {
    for (const number of draw.numbers) {
      if (number.length !== digitCount || !/^\d+$/.test(number)) continue;
      counts.set(number, (counts.get(number) ?? 0) + 1);
      lastIndex.set(number, drawIndex);
    }
  });

  const entries: MissingEntry[] = [];
  for (let value = 0; value < universeSize; value += 1) {
    const key = String(value).padStart(digitCount, "0");
    const count = counts.get(key) ?? 0;
    const index = lastIndex.get(key);
    const neverAppeared = index == null;
    entries.push({
      value: key,
      count,
      lastSeenDate: neverAppeared ? null : (draws[index]?.drawDate ?? null),
      lastSeenDrawIndex: neverAppeared ? null : index,
      drawsSince: neverAppeared ? null : draws.length - 1 - index,
      neverAppeared,
    });
  }

  entries.sort((a, b) => {
    if (a.neverAppeared !== b.neverAppeared) return a.neverAppeared ? -1 : 1;
    return (b.drawsSince ?? 0) - (a.drawsSince ?? 0) || a.value.localeCompare(b.value);
  });

  return {
    totalDraws: draws.length,
    universeSize,
    entries,
    neverAppearedCount: entries.filter((entry) => entry.neverAppeared).length,
    digitCount,
  };
}
