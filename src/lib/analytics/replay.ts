import type { LotterySlug } from "@/lib/lotteries";
import { computeHitChance } from "./candidates";
import { computeThisDrawCalculation } from "./thisDraw";
import type { DrawNumbers } from "./types";

export interface ReplayDrawEntry {
  drawDate: string;
  trainingTwoCount: number;
  trainingThreeCount: number;
  predictedRunning: string[];
  predictedTwo: string[];
  predictedThree: string[];
  actualTwo: string[];
  actualThree: string[];
  /** Running digits that appeared in actual last-two-digit. */
  matchedRunningInTwo: string[];
  /** Running digits that appeared in actual last-three-digit. */
  matchedRunningInThree: string[];
  /** Exact 2-digit numbers from Top 6 that hit actual last-two-digit. */
  matchedTwo: string[];
  /** Exact 3-digit numbers from Top 4 that hit actual last-three-digit. */
  matchedThree: string[];
  anyHit: boolean;
  exactHit: boolean;
}

export interface ReplayHistorySummary {
  lotterySlug: LotterySlug;
  lotteryNameTh: string;
  windowLabel: string;
  evaluatedCount: number;
  runningInTwoHits: number;
  runningInTwoRate: number;
  runningInTwoTheoretical: number;
  runningInThreeHits: number;
  runningInThreeRate: number;
  runningInThreeTheoretical: number;
  twoDigitHits: number;
  twoDigitRate: number;
  twoDigitTheoretical: number;
  threeDigitHits: number;
  threeDigitRate: number;
  threeDigitTheoretical: number;
  anyHitCount: number;
  exactHitCount: number;
  entries: ReplayDrawEntry[];
}

/**
 * Zero-leakage walk-forward replay of `computeThisDrawCalculation`.
 * For each historical draw D, uses ONLY draws strictly before D (`drawDate < D`)
 * sliced to `windowSize` (if provided) and compares predicted picks against actual D.
 */
export function computeReplayHistory(params: {
  lotterySlug: LotterySlug;
  lotteryNameTh: string;
  allTwoDigitSeries: DrawNumbers[];
  allThreeDigitSeries: DrawNumbers[];
  threeDigitPicksPerDraw: number;
  windowSize: number | null;
  evalCount?: number;
  minTrainingDraws?: number;
  alpha?: number;
}): ReplayHistorySummary {
  const {
    lotterySlug,
    lotteryNameTh,
    allTwoDigitSeries,
    allThreeDigitSeries,
    threeDigitPicksPerDraw,
    windowSize,
  } = params;
  const evalCount = params.evalCount ?? 15;
  const minTrainingDraws = params.minTrainingDraws ?? 5;
  const alpha = params.alpha ?? 5;

  const threeByDate = new Map<string, DrawNumbers>();
  for (const d of allThreeDigitSeries) {
    threeByDate.set(d.drawDate, d);
  }

  // Evaluate from newest to oldest, taking up to `evalCount` draws that have >= minTrainingDraws prior draws
  const entries: ReplayDrawEntry[] = [];

  for (
    let idx = allTwoDigitSeries.length - 1;
    idx >= minTrainingDraws && entries.length < evalCount;
    idx -= 1
  ) {
    const targetTwo = allTwoDigitSeries[idx]!;
    const targetDate = targetTwo.drawDate;
    const targetThree = threeByDate.get(targetDate);

    // Strictly prior draws (zero data leakage)
    const priorTwoAll = allTwoDigitSeries.slice(0, idx);
    const priorTwo =
      windowSize != null ? priorTwoAll.slice(-windowSize) : priorTwoAll;

    const priorThreeAll = allThreeDigitSeries.filter(
      (d) => d.drawDate < targetDate,
    );
    const priorThree =
      windowSize != null ? priorThreeAll.slice(-windowSize) : priorThreeAll;

    const calc = computeThisDrawCalculation({
      lotterySlug,
      lotteryNameTh,
      selectedPrizeSlug: "last-two-digit",
      selectedPrizeNameTh: "เลขท้าย 2 ตัว",
      selectedPrizeDigitCount: 2,
      selectedPrizePicksPerDraw: 1,
      selectedPrizeSeries: priorTwo,
      twoDigitSeries: priorTwo,
      threeDigitSeries: priorThree,
      threeDigitPicksPerDraw,
      alpha,
    });

    const predictedRunning = calc.runningDigits.map((d) => d.digit);
    const predictedTwo = calc.topTwoDigits.map((p) => p.value);
    const predictedThree = calc.topThreeDigits.map((t) => t.value);

    const actualTwo = targetTwo.numbers;
    const actualThree = targetThree?.numbers ?? [];

    const actualTwoDigits = new Set(actualTwo.flatMap((num) => [...num]));
    const actualThreeDigits = new Set(actualThree.flatMap((num) => [...num]));
    const actualTwoSet = new Set(actualTwo);
    const actualThreeSet = new Set(actualThree);

    const matchedRunningInTwo = predictedRunning.filter((d) =>
      actualTwoDigits.has(d),
    );
    const matchedRunningInThree = predictedRunning.filter((d) =>
      actualThreeDigits.has(d),
    );
    const matchedTwo = predictedTwo.filter((num) => actualTwoSet.has(num));
    const matchedThree = predictedThree.filter((num) =>
      actualThreeSet.has(num),
    );

    const exactHit = matchedTwo.length > 0 || matchedThree.length > 0;
    const anyHit =
      exactHit ||
      matchedRunningInTwo.length > 0 ||
      matchedRunningInThree.length > 0;

    entries.push({
      drawDate: targetDate,
      trainingTwoCount: priorTwo.length,
      trainingThreeCount: priorThree.length,
      predictedRunning,
      predictedTwo,
      predictedThree,
      actualTwo,
      actualThree,
      matchedRunningInTwo,
      matchedRunningInThree,
      matchedTwo,
      matchedThree,
      anyHit,
      exactHit,
    });
  }

  const evaluatedCount = entries.length;
  const runningInTwoHits = entries.filter(
    (e) => e.matchedRunningInTwo.length > 0,
  ).length;
  const runningInThreeHits = entries.filter(
    (e) => e.matchedRunningInThree.length > 0,
  ).length;
  const twoDigitHits = entries.filter((e) => e.matchedTwo.length > 0).length;
  const threeDigitHits = entries.filter(
    (e) => e.matchedThree.length > 0,
  ).length;
  const anyHitCount = entries.filter((e) => e.anyHit).length;
  const exactHitCount = entries.filter((e) => e.exactHit).length;

  // Exact theoretical baseline probabilities per draw:
  // - At least 1 of 3 chosen digits appears in a 2-digit number: 1 - (7/10)^2 = 0.51
  // - At least 1 of 3 chosen digits appears in k 3-digit numbers: 1 - (7/10)^(3k)
  const runningInTwoTheoretical = 1 - Math.pow(0.7, 2);
  const runningInThreeTheoretical =
    1 - Math.pow(0.7, 3 * Math.max(1, threeDigitPicksPerDraw));
  const twoDigitTheoretical = computeHitChance(2, 1, 6);
  const threeDigitTheoretical = computeHitChance(
    3,
    threeDigitPicksPerDraw,
    4,
  );

  return {
    lotterySlug,
    lotteryNameTh,
    windowLabel:
      windowSize != null ? `${windowSize} งวดก่อนหน้า` : "ทุกงวดก่อนหน้า",
    evaluatedCount,
    runningInTwoHits,
    runningInTwoRate: evaluatedCount > 0 ? runningInTwoHits / evaluatedCount : 0,
    runningInTwoTheoretical,
    runningInThreeHits,
    runningInThreeRate:
      evaluatedCount > 0 ? runningInThreeHits / evaluatedCount : 0,
    runningInThreeTheoretical,
    twoDigitHits,
    twoDigitRate: evaluatedCount > 0 ? twoDigitHits / evaluatedCount : 0,
    twoDigitTheoretical,
    threeDigitHits,
    threeDigitRate: evaluatedCount > 0 ? threeDigitHits / evaluatedCount : 0,
    threeDigitTheoretical,
    anyHitCount,
    exactHitCount,
    entries,
  };
}
