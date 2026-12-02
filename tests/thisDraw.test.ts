import { describe, expect, it } from "vitest";
import {
  computeThisDrawCalculation,
  estimateNextDrawDate,
} from "@/lib/analytics/thisDraw";
import type { DrawNumbers } from "@/lib/analytics/types";

const SAMPLE_TWO: DrawNumbers[] = [
  "14", "27", "39", "50", "62", "78", "81", "93", "04", "16",
  "29", "41", "55", "67", "73", "88", "90", "02", "35", "64",
].map((num, idx) => ({
  drawDate: `2026-01-${String(idx + 1).padStart(2, "0")}`,
  drawIdentifier: `${idx + 1}`,
  numbers: [num],
}));

const SAMPLE_THREE: DrawNumbers[] = [
  ["142", "789"], ["273", "450"], ["391", "826"], ["504", "137"],
  ["628", "941"], ["785", "302"], ["819", "645"], ["930", "218"],
  ["047", "593"], ["165", "870"], ["294", "316"], ["418", "705"],
  ["552", "964"], ["671", "238"], ["739", "480"], ["883", "127"],
  ["906", "541"], ["025", "769"], ["358", "192"], ["641", "803"],
].map((nums, idx) => ({
  drawDate: `2026-01-${String(idx + 1).padStart(2, "0")}`,
  drawIdentifier: `${idx + 1}`,
  numbers: nums,
}));

const SAMPLE_FIRST: DrawNumbers[] = [
  "123456", "987654", "456789", "011781", "423224",
  "645654", "738291", "519042", "804317", "267930",
].map((num, idx) => ({
  drawDate: `2026-01-${String(idx + 1).padStart(2, "0")}`,
  drawIdentifier: `${idx + 1}`,
  numbers: [num],
}));

describe("estimateNextDrawDate", () => {
  it("advances Thai lottery between 1st and 16th including year rollover", () => {
    expect(estimateNextDrawDate("thai-government", "2026-11-01")).toBe("2026-11-16");
    expect(estimateNextDrawDate("thai-government", "2026-11-16")).toBe("2026-12-01");
    expect(estimateNextDrawDate("thai-government", "2026-12-16")).toBe("2027-01-01");
  });

  it("advances Lao lottery to next Mon–Fri weekday skipping weekends", () => {
    // 2026-11-30 is Monday -> next is Tuesday 2026-12-01
    expect(estimateNextDrawDate("lao-lottery", "2026-11-30")).toBe("2026-12-01");
    // 2026-11-27 is Friday -> next is Monday 2026-11-30
    expect(estimateNextDrawDate("lao-lottery", "2026-11-27")).toBe("2026-11-30");
  });
});

describe("computeThisDrawCalculation", () => {
  it("is 100% deterministic and produces distinct valid picks", () => {
    const input = {
      lotterySlug: "thai-government" as const,
      lotteryNameTh: "หวยไทย",
      selectedPrizeSlug: "last-two-digit",
      selectedPrizeNameTh: "เลขท้าย 2 ตัว",
      selectedPrizeDigitCount: 2,
      selectedPrizePicksPerDraw: 1,
      selectedPrizeSeries: SAMPLE_TWO,
      twoDigitSeries: SAMPLE_TWO,
      threeDigitSeries: SAMPLE_THREE,
      threeDigitPicksPerDraw: 2,
      alpha: 5,
    };

    const run1 = computeThisDrawCalculation(input);
    const run2 = computeThisDrawCalculation(input);
    expect(run1).toEqual(run2);

    expect(run1.runningDigits).toHaveLength(3);
    expect(run1.topTwoDigits).toHaveLength(6);
    expect(run1.topThreeDigits).toHaveLength(4);
    expect(run1.selectedPrizeRanking).toBeNull();

    // Unique 2-digit picks, all 2 digits
    const twoSet = new Set(run1.topTwoDigits.map((p) => p.value));
    expect(twoSet.size).toBe(6);
    for (const num of twoSet) expect(num).toMatch(/^\d{2}$/);

    // Unique 3-digit picks with distinct last-2-digit suffixes
    const threeSuffixes = new Set(run1.topThreeDigits.map((p) => p.value.slice(1)));
    expect(threeSuffixes.size).toBe(4);
    for (const p of run1.topThreeDigits) expect(p.value).toMatch(/^\d{3}$/);

    // Exact combined theoretical hit chances
    expect(run1.twoDigitSingleChance).toBeCloseTo(0.01, 10);
    expect(run1.twoDigitCombinedChance).toBeCloseTo(0.06, 10);
  });

  it("produces diverse 6-digit Top 4 when first-prize is selected", () => {
    const res = computeThisDrawCalculation({
      lotterySlug: "thai-government",
      lotteryNameTh: "หวยไทย",
      selectedPrizeSlug: "first-prize",
      selectedPrizeNameTh: "รางวัลที่ 1",
      selectedPrizeDigitCount: 6,
      selectedPrizePicksPerDraw: 1,
      selectedPrizeSeries: SAMPLE_FIRST,
      twoDigitSeries: SAMPLE_TWO,
      threeDigitSeries: SAMPLE_THREE,
      threeDigitPicksPerDraw: 2,
      alpha: 5,
    });

    expect(res.selectedPrizeRanking).not.toBeNull();
    const ranking = res.selectedPrizeRanking!;
    expect(ranking.digitCount).toBe(6);
    expect(ranking.picks).toHaveLength(4);
    expect(ranking.singleChance).toBeCloseTo(1e-6, 12);
    expect(ranking.combinedChance).toBeCloseTo(4e-6, 12);

    // Every pair of 6-digit picks differs in at least 2 positions
    for (let i = 0; i < ranking.picks.length; i += 1) {
      expect(ranking.picks[i]!.value).toMatch(/^\d{6}$/);
      for (let j = i + 1; j < ranking.picks.length; j += 1) {
        let diff = 0;
        for (let k = 0; k < 6; k += 1) {
          if (ranking.picks[i]!.value[k] !== ranking.picks[j]!.value[k]) diff += 1;
        }
        expect(diff).toBeGreaterThanOrEqual(2);
      }
    }
  });
});
