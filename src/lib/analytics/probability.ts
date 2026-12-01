import {
  chiSquarePValue,
  chiSquareUniform,
  wilsonInterval,
  type ConfidenceInterval,
} from "./stats";
import type { DrawNumbers } from "./types";

export interface DigitProbabilityEntry {
  digit: string;
  count: number;
  expectedCount: number;
  empiricalRate: number;
  /** Dirichlet-Multinomial posterior P(d) with prior alpha per digit. */
  bayesPosterior: number;
  bayesLift: number;
  wilson: ConfidenceInterval;
  /** Binomial z-score vs uniform p = 0.1. */
  zScore: number;
  binomialPValue: number;
  deviationStatus: "high" | "normal" | "low";
  /** 1st-order Markov transition probability P(next = d | latest draw). */
  markovNextProb: number;
  /** Consecutive draws since last appearance (drawCount if never appeared). */
  drawsSince: number;
  neverAppeared: boolean;
  /** Geometric tail probability P(G >= drawsSince) = (1 - pDraw)^drawsSince. */
  geomTailProb: number;
  /** Normalized 45% Bayes + 30% Markov + 25% Geometric score (sums to 1 across 0-9). */
  compositeProb: number;
  compositeLift: number;
}

export interface BinaryTransitionSummary {
  latestStateLabel: string;
  nextOptionALabel: string;
  nextOptionAProb: number;
  nextOptionBLabel: string;
  nextOptionBProb: number;
  sampleTransitions: number;
}

export interface ProbabilityAnalysis {
  alpha: number;
  totalDraws: number;
  totalDigits: number;
  digitDrawProbability: number;
  expectedGapDraws: number;
  latestDrawDate: string | null;
  latestNumbers: string[];
  latestDigits: string[];
  chiSquare: {
    statistic: number;
    degreesOfFreedom: number;
    pValue: number;
    isUniformConsistent: boolean;
  };
  parityTransition: BinaryTransitionSummary | null;
  highLowTransition: BinaryTransitionSummary | null;
  digits: DigitProbabilityEntry[];
  topCompositeDigits: DigitProbabilityEntry[];
  topMarkovDigits: DigitProbabilityEntry[];
  rarestGapDigit: DigitProbabilityEntry | null;
}

export interface ProbabilityOptions {
  /** Dirichlet prior pseudo-count per digit (default 5). */
  alpha?: number;
}

/**
 * Computes three complementary probability-theory models over a chronological
 * draw series (oldest -> newest):
 * 1. Bayesian Dirichlet-Multinomial smoothing (alpha = 5 default)
 * 2. 1st-order Markov Chain transition probabilities conditioned on latest draw
 * 3. Binomial Z-score deviation & Geometric waiting-time tail probability P(G >= g)
 */
export function computeProbabilityModel(
  draws: DrawNumbers[],
  digitCount: number,
  picksPerDraw: number,
  options: ProbabilityOptions = {},
): ProbabilityAnalysis {
  const alpha = options.alpha ?? 5;
  const totalDraws = draws.length;
  const validDraws = draws.map((draw) => ({
    drawDate: draw.drawDate,
    numbers: draw.numbers.filter(
      (num) => num.length === digitCount && /^\d+$/.test(num),
    ),
  }));

  // 1. Digit counts and last-seen draw index
  const digitCounts = Array.from({ length: 10 }, () => 0);
  const lastDrawIndex = Array.from({ length: 10 }, () => -1);
  let totalDigits = 0;

  validDraws.forEach((draw, idx) => {
    for (const num of draw.numbers) {
      for (const ch of num) {
        const d = Number(ch);
        if (d >= 0 && d <= 9) {
          digitCounts[d]! += 1;
          lastDrawIndex[d] = idx;
          totalDigits += 1;
        }
      }
    }
  });

  // 2. 1st-order Markov transition matrix between consecutive draws (Laplace +1)
  const transitionMatrix = Array.from({ length: 10 }, () =>
    Array.from({ length: 10 }, () => 1),
  );
  const transitionRowTotals = Array.from({ length: 10 }, () => 10);

  // Unit-digit parity (0 = even, 1 = odd) and high/low (0 = low 0-4, 1 = high 5-9)
  const parityMatrix = [
    [1, 1],
    [1, 1],
  ];
  const highLowMatrix = [
    [1, 1],
    [1, 1],
  ];
  let paritySampleCount = 0;
  let highLowSampleCount = 0;

  for (let i = 1; i < validDraws.length; i += 1) {
    const prev = validDraws[i - 1]!;
    const curr = validDraws[i]!;
    const prevDigits = new Set<number>();
    const currDigits = new Set<number>();

    for (const num of prev.numbers) {
      for (const ch of num) prevDigits.add(Number(ch));
    }
    for (const num of curr.numbers) {
      for (const ch of num) currDigits.add(Number(ch));
    }

    for (const fromD of prevDigits) {
      for (const toD of currDigits) {
        transitionMatrix[fromD]![toD]! += 1;
        transitionRowTotals[fromD]! += 1;
      }
    }

    const prevPrimary = prev.numbers[0];
    const currPrimary = curr.numbers[0];
    if (prevPrimary && currPrimary) {
      const prevUnit = Number(prevPrimary[prevPrimary.length - 1]);
      const currUnit = Number(currPrimary[currPrimary.length - 1]);
      parityMatrix[prevUnit % 2]![currUnit % 2]! += 1;
      paritySampleCount += 1;

      const prevHL = prevUnit <= 4 ? 0 : 1;
      const currHL = currUnit <= 4 ? 0 : 1;
      highLowMatrix[prevHL]![currHL]! += 1;
      highLowSampleCount += 1;
    }
  }

  const latestDraw = validDraws[validDraws.length - 1] ?? null;
  const latestNumbers = latestDraw?.numbers ?? [];
  const latestDigitSet = new Set<number>();
  for (const num of latestNumbers) {
    for (const ch of num) latestDigitSet.add(Number(ch));
  }
  const latestDigits = [...latestDigitSet].sort((a, b) => a - b).map(String);

  // Average transition probability conditioned on latest draw's digits
  const markovNext = Array.from({ length: 10 }, () => 0.1);
  if (latestDigitSet.size > 0 && validDraws.length >= 2) {
    for (let toD = 0; toD < 10; toD += 1) {
      let sumProb = 0;
      for (const fromD of latestDigitSet) {
        sumProb +=
          transitionMatrix[fromD]![toD]! / transitionRowTotals[fromD]!;
      }
      markovNext[toD] = sumProb / latestDigitSet.size;
    }
    // Normalize to sum exactly to 1
    const mSum = markovNext.reduce((acc, v) => acc + v, 0);
    if (mSum > 0) {
      for (let d = 0; d < 10; d += 1) markovNext[d] = markovNext[d]! / mSum;
    }
  }

  // Binary state transitions from latest draw
  let parityTransition: BinaryTransitionSummary | null = null;
  let highLowTransition: BinaryTransitionSummary | null = null;
  const latestPrimary = latestNumbers[0];
  if (latestPrimary && paritySampleCount > 0) {
    const unit = Number(latestPrimary[latestPrimary.length - 1]);
    const pRow = parityMatrix[unit % 2]!;
    const pTotal = pRow[0]! + pRow[1]!;
    parityTransition = {
      latestStateLabel: unit % 2 === 0 ? "คู่" : "คี่",
      nextOptionALabel: "คู่",
      nextOptionAProb: pRow[0]! / pTotal,
      nextOptionBLabel: "คี่",
      nextOptionBProb: pRow[1]! / pTotal,
      sampleTransitions: paritySampleCount,
    };

    const hlIdx = unit <= 4 ? 0 : 1;
    const hlRow = highLowMatrix[hlIdx]!;
    const hlTotal = hlRow[0]! + hlRow[1]!;
    highLowTransition = {
      latestStateLabel: hlIdx === 0 ? "ต่ำ (0–4)" : "สูง (5–9)",
      nextOptionALabel: "ต่ำ (0–4)",
      nextOptionAProb: hlRow[0]! / hlTotal,
      nextOptionBLabel: "สูง (5–9)",
      nextOptionBProb: hlRow[1]! / hlTotal,
      sampleTransitions: highLowSampleCount,
    };
  }

  // 3. Geometric parameters: probability digit d appears >=1 time in a single draw
  const digitsPerDraw = Math.max(1, digitCount * Math.max(1, picksPerDraw));
  const digitDrawProbability = 1 - Math.pow(0.9, digitsPerDraw);
  const expectedGapDraws =
    digitDrawProbability > 0
      ? (1 - digitDrawProbability) / digitDrawProbability
      : 0;

  // Binomial expectation & SD for each digit (p = 0.1)
  const expectedCount = totalDigits * 0.1;
  const binomialSd = Math.sqrt(totalDigits * 0.1 * 0.9);

  // Raw geometric overdue weights (1 - P(G >= g) + baseline 0.15)
  const rawGeomWeights = Array.from({ length: 10 }, (_, d) => {
    const idx = lastDrawIndex[d]!;
    const gap = idx < 0 ? totalDraws : totalDraws - 1 - idx;
    const tailProb = Math.pow(1 - digitDrawProbability, gap);
    return 1 - tailProb + 0.15;
  });
  const geomWeightSum = rawGeomWeights.reduce((acc, v) => acc + v, 0);

  const digits: DigitProbabilityEntry[] = Array.from({ length: 10 }, (_, d) => {
    const count = digitCounts[d]!;
    const empiricalRate = totalDigits > 0 ? count / totalDigits : 0.1;
    const bayesPosterior = (count + alpha) / (totalDigits + 10 * alpha);
    const bayesLift = bayesPosterior / 0.1;
    const wilson = wilsonInterval(count, totalDigits);

    const z = binomialSd > 0 ? (count - expectedCount) / binomialSd : 0;
    const binomialPValue = chiSquarePValue(z * z, 1);
    const deviationStatus: "high" | "normal" | "low" =
      z >= 1.5 ? "high" : z <= -1.5 ? "low" : "normal";

    const idx = lastDrawIndex[d]!;
    const neverAppeared = idx < 0;
    const drawsSince = neverAppeared ? totalDraws : totalDraws - 1 - idx;
    const geomTailProb = Math.pow(1 - digitDrawProbability, drawsSince);

    const markovNextProb = markovNext[d]!;
    const geomNorm =
      geomWeightSum > 0 ? rawGeomWeights[d]! / geomWeightSum : 0.1;

    // 45% Bayesian Posterior + 30% Markov Transition + 25% Geometric Overdue
    const compositeProb =
      0.45 * bayesPosterior + 0.3 * markovNextProb + 0.25 * geomNorm;

    return {
      digit: String(d),
      count,
      expectedCount,
      empiricalRate,
      bayesPosterior,
      bayesLift,
      wilson,
      zScore: z,
      binomialPValue,
      deviationStatus,
      markovNextProb,
      drawsSince,
      neverAppeared,
      geomTailProb,
      compositeProb,
      compositeLift: compositeProb / 0.1,
    };
  });

  const chi = chiSquareUniform(digitCounts);

  const topCompositeDigits = [...digits].sort(
    (a, b) => b.compositeProb - a.compositeProb || a.digit.localeCompare(b.digit),
  );
  const topMarkovDigits = [...digits].sort(
    (a, b) =>
      b.markovNextProb - a.markovNextProb || a.digit.localeCompare(b.digit),
  );
  const rarestGapDigit =
    [...digits].sort(
      (a, b) =>
        a.geomTailProb - b.geomTailProb || a.digit.localeCompare(b.digit),
    )[0] ?? null;

  return {
    alpha,
    totalDraws,
    totalDigits,
    digitDrawProbability,
    expectedGapDraws,
    latestDrawDate: latestDraw?.drawDate ?? null,
    latestNumbers,
    latestDigits,
    chiSquare: {
      ...chi,
      isUniformConsistent: chi.pValue >= 0.05,
    },
    parityTransition,
    highLowTransition,
    digits,
    topCompositeDigits,
    topMarkovDigits,
    rarestGapDigit,
  };
}
