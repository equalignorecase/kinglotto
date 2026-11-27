import { computeMissing, computeMissingNumbers } from "./missing";
import type { DrawNumbers } from "./types";

export type HotColdMode = "digit" | "pair" | "number";

export interface HotColdEntry {
  value: string;
  count: number;
  relative: number;
  lastSeenDate: string | null;
  drawsSince: number | null;
  neverAppeared: boolean;
}

export interface HotColdResult {
  mode: HotColdMode;
  totalDraws: number;
  universeSize: number;
  entries: HotColdEntry[];
  hot: HotColdEntry[];
  cold: HotColdEntry[];
  neverAppeared: HotColdEntry[];
  warning: string;
}

export interface HotColdOptions {
  mode?: HotColdMode;
  limit?: number;
}

export function computeHotCold(
  draws: DrawNumbers[],
  digitCount: number,
  options: HotColdOptions = {},
): HotColdResult {
  const mode = options.mode ?? "digit";
  const limit = Math.max(1, Math.min(options.limit ?? 10, 50));

  if (mode === "number" && digitCount > 4) {
    throw new Error(
      "การวิเคราะห์เลขทั้งชุดรองรับไม่เกิน 4 หลัก เพื่อป้องกันชุดข้อมูลที่ใหญ่เกินไป",
    );
  }

  const missing =
    mode === "number"
      ? computeMissingNumbers(draws, digitCount)
      : computeMissing(draws, digitCount, mode);

  const totalObservations = missing.entries.reduce(
    (sum, entry) => sum + entry.count,
    0,
  );

  const entries: HotColdEntry[] = missing.entries.map((entry) => ({
    value: entry.value,
    count: entry.count,
    relative:
      totalObservations > 0 ? entry.count / totalObservations : 0,
    lastSeenDate: entry.lastSeenDate,
    drawsSince: entry.drawsSince,
    neverAppeared: entry.neverAppeared,
  }));

  const hot = entries
    .filter((entry) => !entry.neverAppeared && entry.count > 0)
    .sort(
      (a, b) =>
        b.count - a.count ||
        (a.drawsSince ?? Number.MAX_SAFE_INTEGER) -
          (b.drawsSince ?? Number.MAX_SAFE_INTEGER) ||
        a.value.localeCompare(b.value),
    )
    .slice(0, limit);

  const cold = entries
    .filter((entry) => !entry.neverAppeared)
    .sort(
      (a, b) =>
        a.count - b.count ||
        (b.drawsSince ?? 0) - (a.drawsSince ?? 0) ||
        a.value.localeCompare(b.value),
    )
    .slice(0, limit);

  const neverAppeared = entries.filter((entry) => entry.neverAppeared);

  return {
    mode,
    totalDraws: draws.length,
    universeSize: missing.universeSize,
    entries,
    hot,
    cold,
    neverAppeared,
    warning:
      "ความถี่คือจำนวนครั้งที่เคยปรากฏในอดีต ไม่ใช่ความน่าจะเป็นหรือการรับประกันว่าจะออกรางวัลในอนาคต",
  };
}
