import { describe, expect, it } from "vitest";
import { computeProbabilityModel } from "@/lib/analytics/probability";
import type { DrawNumbers } from "@/lib/analytics/types";

function makeUniformTwoDigitDraws(): DrawNumbers[] {
  // 10 draws where every digit 0..9 appears exactly twice (20 digits total)
  const pairs = ["01", "23", "45", "67", "89", "10", "32", "54", "76", "98"];
  return pairs.map((num, idx) => ({
    drawDate: `2026-01-${String(idx + 1).padStart(2, "0")}`,
    drawIdentifier: `${idx + 1}`,
    numbers: [num],
  }));
}

describe("computeProbabilityModel", () => {
  it("computes exact Dirichlet-Multinomial posterior, Markov, and composite sums = 1", () => {
    const draws = makeUniformTwoDigitDraws();
    const res = computeProbabilityModel(draws, 2, 1, { alpha: 5 });

    expect(res.totalDraws).toBe(10);
    expect(res.totalDigits).toBe(20);
    expect(res.digits).toHaveLength(10);

    const bayesSum = res.digits.reduce((acc, d) => acc + d.bayesPosterior, 0);
    const markovSum = res.digits.reduce((acc, d) => acc + d.markovNextProb, 0);
    const compSum = res.digits.reduce((acc, d) => acc + d.compositeProb, 0);

    expect(bayesSum).toBeCloseTo(1, 10);
    expect(markovSum).toBeCloseTo(1, 10);
    expect(compSum).toBeCloseTo(1, 10);

    // Every digit appeared twice: (2 + 5) / (20 + 50) = 0.1 exact
    for (const d of res.digits) {
      expect(d.count).toBe(2);
      expect(d.bayesPosterior).toBeCloseTo(0.1, 10);
      expect(d.zScore).toBeCloseTo(0, 10);
      expect(d.deviationStatus).toBe("normal");
    }

    // Perfectly uniform -> chi-square statistic = 0, pValue = 1
    expect(res.chiSquare.statistic).toBeCloseTo(0, 10);
    expect(res.chiSquare.pValue).toBeCloseTo(1, 10);
    expect(res.chiSquare.isUniformConsistent).toBe(true);
  });

  it("computes exact geometric waiting-time tail probability P(G >= g)", () => {
    // 2-digit 1-pick: p_draw = 1 - 0.9^2 = 0.19
    const draws: DrawNumbers[] = [
      { drawDate: "2026-01-01", drawIdentifier: "1", numbers: ["05"] },
      { drawDate: "2026-01-16", drawIdentifier: "2", numbers: ["12"] },
      { drawDate: "2026-02-01", drawIdentifier: "3", numbers: ["34"] },
      { drawDate: "2026-02-16", drawIdentifier: "4", numbers: ["67"] },
    ];
    const res = computeProbabilityModel(draws, 2, 1, { alpha: 5 });

    expect(res.digitDrawProbability).toBeCloseTo(0.19, 10);

    const digit0 = res.digits.find((d) => d.digit === "0")!;
    expect(digit0.drawsSince).toBe(3);
    expect(digit0.geomTailProb).toBeCloseTo(Math.pow(0.81, 3), 10);

    const digit7 = res.digits.find((d) => d.digit === "7")!;
    expect(digit7.drawsSince).toBe(0);
    expect(digit7.geomTailProb).toBeCloseTo(1, 10);
  });

  it("detects strong skew via Binomial Z-score and Markov transition", () => {
    // Alternating "11" -> "22" -> "11" -> "22" -> "11"
    const draws: DrawNumbers[] = [
      { drawDate: "2026-01-01", drawIdentifier: "1", numbers: ["11"] },
      { drawDate: "2026-01-16", drawIdentifier: "2", numbers: ["22"] },
      { drawDate: "2026-02-01", drawIdentifier: "3", numbers: ["11"] },
      { drawDate: "2026-02-16", drawIdentifier: "4", numbers: ["22"] },
      { drawDate: "2026-03-01", drawIdentifier: "5", numbers: ["11"] },
      { drawDate: "2026-03-16", drawIdentifier: "6", numbers: ["22"] },
      { drawDate: "2026-04-01", drawIdentifier: "7", numbers: ["11"] },
    ];
    const res = computeProbabilityModel(draws, 2, 1, { alpha: 5 });

    // Latest draw is "11", which was always followed by "22" -> Markov should rank digit 2 highest
    expect(res.topMarkovDigits[0]?.digit).toBe("2");
    expect(res.parityTransition?.latestStateLabel).toBe("คี่");
    expect(res.parityTransition!.nextOptionAProb).toBeGreaterThan(
      res.parityTransition!.nextOptionBProb,
    );

    const digit1 = res.digits.find((d) => d.digit === "1")!;
    expect(digit1.deviationStatus).toBe("high");
    expect(res.chiSquare.isUniformConsistent).toBe(false);
  });
});
