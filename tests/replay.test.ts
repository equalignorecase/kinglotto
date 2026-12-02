import { describe, expect, it } from "vitest";
import { computeReplayHistory } from "@/lib/analytics/replay";
import type { DrawNumbers } from "@/lib/analytics/types";

function buildSeries(count: number): {
  two: DrawNumbers[];
  three: DrawNumbers[];
} {
  const two: DrawNumbers[] = [];
  const three: DrawNumbers[] = [];
  for (let i = 0; i < count; i += 1) {
    const drawDate = `2026-${String(Math.floor(i / 28) + 1).padStart(2, "0")}-${String((i % 28) + 1).padStart(2, "0")}`;
    const n2 = String((i * 17 + 13) % 100).padStart(2, "0");
    const n3a = String((i * 131 + 29) % 1000).padStart(3, "0");
    const n3b = String((i * 257 + 71) % 1000).padStart(3, "0");
    two.push({ drawDate, drawIdentifier: `${i + 1}`, numbers: [n2] });
    three.push({ drawDate, drawIdentifier: `${i + 1}`, numbers: [n3a, n3b] });
  }
  return { two, three };
}

describe("computeReplayHistory", () => {
  it("has zero data leakage: mutating the target draw never alters its predictions", () => {
    const base = buildSeries(20);
    const mutatedTwo = base.two.map((d, idx) =>
      idx === base.two.length - 1 ? { ...d, numbers: ["99"] } : d,
    );
    const mutatedThree = base.three.map((d, idx) =>
      idx === base.three.length - 1 ? { ...d, numbers: ["999", "888"] } : d,
    );

    const resA = computeReplayHistory({
      lotterySlug: "thai-government",
      lotteryNameTh: "หวยไทย",
      allTwoDigitSeries: base.two,
      allThreeDigitSeries: base.three,
      threeDigitPicksPerDraw: 2,
      windowSize: 10,
      evalCount: 5,
    });

    const resB = computeReplayHistory({
      lotterySlug: "thai-government",
      lotteryNameTh: "หวยไทย",
      allTwoDigitSeries: mutatedTwo,
      allThreeDigitSeries: mutatedThree,
      threeDigitPicksPerDraw: 2,
      windowSize: 10,
      evalCount: 5,
    });

    // Latest replayed draw is entries[0]
    expect(resA.entries[0]!.predictedRunning).toEqual(
      resB.entries[0]!.predictedRunning,
    );
    expect(resA.entries[0]!.predictedTwo).toEqual(resB.entries[0]!.predictedTwo);
    expect(resA.entries[0]!.predictedThree).toEqual(
      resB.entries[0]!.predictedThree,
    );
    // Actual numbers differ as expected
    expect(resB.entries[0]!.actualTwo).toEqual(["99"]);
  });

  it("correctly flags exact 2-digit and running-digit hits and computes theoretical baselines", () => {
    const base = buildSeries(15);
    // First run to find what the model predicts for the latest draw
    const probe = computeReplayHistory({
      lotterySlug: "thai-government",
      lotteryNameTh: "หวยไทย",
      allTwoDigitSeries: base.two,
      allThreeDigitSeries: base.three,
      threeDigitPicksPerDraw: 2,
      windowSize: 10,
      evalCount: 5,
    });

    const topPredictedTwo = probe.entries[0]!.predictedTwo[0]!;
    const forcedTwo = base.two.map((d, idx) =>
      idx === base.two.length - 1 ? { ...d, numbers: [topPredictedTwo] } : d,
    );

    const verified = computeReplayHistory({
      lotterySlug: "thai-government",
      lotteryNameTh: "หวยไทย",
      allTwoDigitSeries: forcedTwo,
      allThreeDigitSeries: base.three,
      threeDigitPicksPerDraw: 2,
      windowSize: 10,
      evalCount: 5,
    });

    expect(verified.evaluatedCount).toBe(5);
    expect(verified.entries[0]!.matchedTwo).toEqual([topPredictedTwo]);
    expect(verified.entries[0]!.exactHit).toBe(true);
    expect(verified.entries[0]!.anyHit).toBe(true);
    expect(verified.twoDigitHits).toBeGreaterThanOrEqual(1);

    // Theoretical baselines
    expect(verified.runningInTwoTheoretical).toBeCloseTo(0.51, 10);
    expect(verified.twoDigitTheoretical).toBeCloseTo(0.06, 10);
    expect(verified.threeDigitTheoretical).toBeCloseTo(
      1 - Math.pow(1 - 4 / 1000, 2),
      10,
    );
  });
});
