import { describe, expect, it } from "vitest";
import {
  computeHitChance,
  formatChancePercent,
  generateCandidateSets,
  type CandidateStatsContext,
} from "@/lib/analytics/candidates";

function makeContext(digitCount: number, picksPerDraw = 1): CandidateStatsContext {
  return {
    lotterySlug: "thai-government",
    lotteryNameTh: "หวยไทย",
    prizeSlug: digitCount === 2 ? "last-two-digit" : "last-three-digit",
    prizeNameTh: digitCount === 2 ? "เลขท้าย 2 ตัว" : "เลขท้าย 3 ตัว",
    digitCount,
    picksPerDraw,
    drawCount: 40,
    digitStats: Array.from({ length: 10 }, (_, d) => ({
      digit: String(d),
      count: 4 + (d % 4),
      drawsSince: d,
      neverAppeared: false,
    })),
    pairStats: Array.from({ length: 100 }, (_, n) => ({
      pair: String(n).padStart(2, "0"),
      count: n % 11 === 0 ? 3 : n % 5 === 0 ? 1 : 0,
      drawsSince: n % 5 === 0 ? n % 20 : null,
      neverAppeared: n % 5 !== 0,
    })),
    probabilityDigits: Array.from({ length: 10 }, (_, d) => ({
      digit: String(d),
      bayesPosterior: 0.1,
      markovNextProb: 0.1,
      geomTailProb: 0.5,
      compositeProb: 0.1,
      compositeLift: 1,
      zScore: 0,
    })),
    exactHistory: { "77": { count: 3, lastSeenDate: "2026-11-01", drawsSince: 1 } },
    topParityPatterns: ["EO", "OE"],
    sumMean: digitCount * 4.5,
    sumStdDev: 3.5,
  };
}

describe("computeHitChance & formatChancePercent", () => {
  it("calculates exact mathematical hit chances", () => {
    expect(computeHitChance(2, 1, 1)).toBeCloseTo(0.01, 10);
    expect(computeHitChance(2, 1, 6)).toBeCloseTo(0.06, 10);
    expect(computeHitChance(3, 1, 1)).toBeCloseTo(0.001, 10);
    expect(computeHitChance(3, 2, 1)).toBeCloseTo(1 - 0.999 * 0.999, 10);
    expect(computeHitChance(6, 1, 1)).toBeCloseTo(1e-6, 12);

    expect(formatChancePercent(0.01)).toBe("1%");
    expect(formatChancePercent(0.002)).toBe("0.2%");
    expect(formatChancePercent(1e-6)).toBe("0.0001%");
  });
});

describe("generateCandidateSets", () => {
  it("enforces locked and excluded digits across all 4 strategies", () => {
    const ctx = makeContext(2, 1);
    for (const strategy of ["probability", "hot", "overdue", "balanced"] as const) {
      const res = generateCandidateSets(ctx, {
        strategy,
        count: 6,
        seed: 7,
        includeDigits: ["7"],
        excludeDigits: ["0", "1", "2"],
      });

      expect(res.warning).toBeNull();
      expect(res.items).toHaveLength(6);
      const unique = new Set(res.items.map((i) => i.value));
      expect(unique.size).toBe(6);

      for (const item of res.items) {
        expect(item.value).toMatch(/^\d{2}$/);
        expect(item.value.includes("7")).toBe(true);
        expect(/[012]/.test(item.value)).toBe(false);
        expect(item.theoreticalChance).toBeCloseTo(0.01, 10);
      }
    }
  });

  it("warns when locked digits exceed digitCount or all 10 digits excluded", () => {
    const ctx = makeContext(2, 1);
    const tooMany = generateCandidateSets(ctx, {
      strategy: "probability",
      count: 6,
      seed: 1,
      includeDigits: ["1", "2", "3"],
    });
    expect(tooMany.items).toHaveLength(0);
    expect(tooMany.warning).toBeTruthy();

    const noneLeft = generateCandidateSets(ctx, {
      strategy: "probability",
      count: 6,
      seed: 1,
      excludeDigits: ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"],
    });
    expect(noneLeft.items).toHaveLength(0);
    expect(noneLeft.warning).toBeTruthy();
  });
});
