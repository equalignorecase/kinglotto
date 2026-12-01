import type { LotterySlug } from "@/lib/lotteries";
import { addDaysIso } from "@/lib/utils";
import { computeHitChance } from "./candidates";
import { analyzePatterns, digitSum } from "./patterns";
import {
  computeProbabilityModel,
  type DigitProbabilityEntry,
  type ProbabilityAnalysis,
} from "./probability";
import type { DrawNumbers } from "./types";

export interface RunningDigitPick {
  rank: number;
  digit: string;
  compositeProb: number;
  compositeLift: number;
  bayesPosterior: number;
  markovNextProb: number;
  drawsSince: number;
  geomTailProb: number;
  twoDigitAppearChance: number;
  threeDigitAppearChance: number;
}

export interface RankedNumberPick {
  rank: number;
  value: string;
  scoreIndex: number;
  theoreticalChance: number;
  historyCount: number;
  drawsSince: number | null;
  digitSum: number;
  parityLabel: string;
  reason: string;
}

export interface SelectedPrizeRanking {
  prizeSlug: string;
  prizeNameTh: string;
  digitCount: number;
  drawCount: number;
  latestNumbers: string[];
  singleChance: number;
  combinedChance: number;
  picks: RankedNumberPick[];
}

export interface ThisDrawCalculation {
  lotterySlug: LotterySlug;
  lotteryNameTh: string;
  selectedPrizeSlug: string;
  selectedPrizeRanking: SelectedPrizeRanking | null;
  targetDrawDate: string;
  latestDrawDate: string | null;
  latestTwoDigitNumbers: string[];
  latestThreeDigitNumbers: string[];
  twoDigitDrawCount: number;
  threeDigitDrawCount: number;
  alpha: number;
  runningDigits: RunningDigitPick[];
  topTwoDigits: RankedNumberPick[];
  topThreeDigits: RankedNumberPick[];
  twoDigitSingleChance: number;
  twoDigitCombinedChance: number;
  threeDigitSingleChance: number;
  threeDigitCombinedChance: number;
  parityHintTwoDigit: string | null;
  parityHintThreeDigit: string | null;
  sumRangeTwoDigit: { min: number; max: number; mean: number };
  sumRangeThreeDigit: { min: number; max: number; mean: number };
}

/**
 * Estimates the next scheduled draw date strictly after `latestDrawDate`.
 * - Thai Government Lottery: 1st and 16th of each month.
 * - Lao Lottery (public feed): weekdays Mon–Fri.
 */
export function estimateNextDrawDate(
  lotterySlug: LotterySlug,
  latestDrawDate: string | null,
): string {
  if (!latestDrawDate) {
    return new Date().toISOString().slice(0, 10);
  }

  if (lotterySlug === "thai-government") {
    const [yStr, mStr, dStr] = latestDrawDate.split("-");
    const year = Number(yStr);
    const month = Number(mStr);
    const day = Number(dStr);
    if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
      return addDaysIso(latestDrawDate, 15);
    }
    if (day < 16) {
      return `${year}-${String(month).padStart(2, "0")}-16`;
    }
    const nextMonth = month === 12 ? 1 : month + 1;
    const nextYear = month === 12 ? year + 1 : year;
    return `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`;
  }

  // Lao lottery: advance to next weekday (Mon=1..Fri=5)
  let candidate = addDaysIso(latestDrawDate, 1);
  for (let i = 0; i < 7; i += 1) {
    const dow = new Date(`${candidate}T00:00:00Z`).getUTCDay();
    if (dow >= 1 && dow <= 5) return candidate;
    candidate = addDaysIso(candidate, 1);
  }
  return candidate;
}

function parityShort(value: string): string {
  if (value.length <= 3) {
    return [...value]
      .map((ch) => (Number(ch) % 2 === 0 ? "คู่" : "คี่"))
      .join("·");
  }
  let even = 0;
  let odd = 0;
  for (const ch of value) {
    if (Number(ch) % 2 === 0) even += 1;
    else odd += 1;
  }
  return `คู่ ${even} · คี่ ${odd}`;
}

/**
 * Deterministic beam-search ranking for multi-digit prizes (3, 4, or 6 digits)
 * using per-position Dirichlet-Bayesian smoothing + global Bayes/Markov/Geometric scores.
 */
function computeMultiDigitRanking(params: {
  prizeSlug: string;
  prizeNameTh: string;
  digitCount: number;
  picksPerDraw: number;
  series: DrawNumbers[];
  alpha: number;
  limit?: number;
}): SelectedPrizeRanking {
  const { prizeSlug, prizeNameTh, digitCount, picksPerDraw, series, alpha } =
    params;
  const limit = params.limit ?? 4;

  const prob = computeProbabilityModel(series, digitCount, picksPerDraw, {
    alpha,
  });
  const pat = analyzePatterns(series);
  const exactMap = buildExactMap(series, digitCount);
  const parityPref = preferredUnitParity(prob);

  const sumMin = Math.max(
    0,
    Math.floor(pat.digitSums.mean - Math.max(pat.digitSums.standardDeviation, 4)),
  );
  const sumMax = Math.min(
    9 * digitCount,
    Math.ceil(pat.digitSums.mean + Math.max(pat.digitSums.standardDeviation, 4)),
  );

  // Per-position Dirichlet-smoothed digit probabilities (prior alphaPos = 3)
  const alphaPos = 3;
  const posCounts = Array.from({ length: digitCount }, () =>
    Array.from({ length: 10 }, () => 0),
  );
  let totalValidNumbers = 0;
  for (const draw of series) {
    for (const num of draw.numbers) {
      if (num.length !== digitCount || !/^\d+$/.test(num)) continue;
      totalValidNumbers += 1;
      for (let pos = 0; pos < digitCount; pos += 1) {
        const d = Number(num[pos]);
        if (d >= 0 && d <= 9) posCounts[pos]![d]! += 1;
      }
    }
  }

  // For each position, rank top K digits (K=3 for 6-digit => 3^6=729; K=4 for 3/4-digit => <=256)
  const branchWidth = digitCount >= 6 ? 3 : 4;
  const topPerPos: Array<Array<{ digit: number; lift: number }>> = [];
  for (let pos = 0; pos < digitCount; pos += 1) {
    const scored = Array.from({ length: 10 }, (_, d) => {
      const posBayes =
        (posCounts[pos]![d]! + alphaPos) / (totalValidNumbers + 10 * alphaPos);
      const globalComp = prob.digits[d]!.compositeProb;
      const combined = 0.55 * posBayes + 0.45 * globalComp;
      return { digit: d, lift: combined / 0.1 };
    }).sort((a, b) => b.lift - a.lift || a.digit - b.digit);
    topPerPos.push(scored.slice(0, branchWidth));
  }

  // Enumerate beam combinations deterministically
  const candidates: Array<{
    value: string;
    scoreIndex: number;
    sum: number;
    historyCount: number;
    drawsSince: number | null;
    reason: string;
  }> = [];

  function walk(pos: number, accValue: string, accLiftProd: number) {
    if (pos === digitCount) {
      const sum = digitSum(accValue);
      const inSumBand = sum >= sumMin && sum <= sumMax;
      const sumBonus = inSumBand ? 1.06 : 0.96;

      const unitDigit = Number(accValue[digitCount - 1]);
      const unitIsEven = unitDigit % 2 === 0;
      const parityBonus =
        parityPref.preferEven == null
          ? 1
          : unitIsEven === parityPref.preferEven
            ? 1.06
            : 0.96;

      const uniqueDigits = new Set([...accValue]).size;
      const diversityBonus =
        uniqueDigits >= Math.min(4, digitCount) ? 1.04 : 0.95;

      const raw = accLiftProd * sumBonus * parityBonus * diversityBonus;
      const scoreIndex = Math.pow(Math.max(raw, 0.01), 1 / digitCount);
      const hist = exactMap.get(accValue);

      const reasons: string[] = [
        digitCount === 6 ? "สถิติรายหลัก แสน–หน่วย" : "สถิติรายตำแหน่ง+Bayes",
      ];
      if (parityPref.preferEven != null && unitIsEven === parityPref.preferEven) {
        reasons.push(unitIsEven ? "Markov หน่วยคู่" : "Markov หน่วยคี่");
      }
      reasons.push(`รวม ${sum}`);

      candidates.push({
        value: accValue,
        scoreIndex,
        sum,
        historyCount: hist?.count ?? 0,
        drawsSince: hist?.drawsSince ?? null,
        reason: reasons.join(" · "),
      });
      return;
    }

    for (const entry of topPerPos[pos]!) {
      walk(pos + 1, accValue + String(entry.digit), accLiftProd * entry.lift);
    }
  }

  walk(0, "", 1);

  candidates.sort(
    (a, b) => b.scoreIndex - a.scoreIndex || a.value.localeCompare(b.value),
  );

  // Enforce meaningful diversity between picks (differ in at least 2 positions)
  const chosen: typeof candidates = [];
  for (const cand of candidates) {
    const tooClose = chosen.some((existing) => {
      let diff = 0;
      for (let i = 0; i < digitCount; i += 1) {
        if (existing.value[i] !== cand.value[i]) diff += 1;
      }
      return diff < 2;
    });
    if (tooClose) continue;
    chosen.push(cand);
    if (chosen.length >= limit) break;
  }

  const singleChance = computeHitChance(digitCount, picksPerDraw, 1);
  const picks: RankedNumberPick[] = chosen.map((item, idx) => ({
    rank: idx + 1,
    value: item.value,
    scoreIndex: item.scoreIndex,
    theoreticalChance: singleChance,
    historyCount: item.historyCount,
    drawsSince: item.drawsSince,
    digitSum: item.sum,
    parityLabel: parityShort(item.value),
    reason: item.reason,
  }));

  return {
    prizeSlug,
    prizeNameTh,
    digitCount,
    drawCount: series.length,
    latestNumbers: prob.latestNumbers,
    singleChance,
    combinedChance: computeHitChance(digitCount, picksPerDraw, picks.length),
    picks,
  };
}

function buildExactMap(draws: DrawNumbers[], digitCount: number) {
  const map = new Map<string, { count: number; drawsSince: number }>();
  draws.forEach((draw, idx) => {
    for (const num of draw.numbers) {
      if (num.length !== digitCount || !/^\d+$/.test(num)) continue;
      const prev = map.get(num);
      map.set(num, {
        count: (prev?.count ?? 0) + 1,
        drawsSince: draws.length - 1 - idx,
      });
    }
  });
  return map;
}

function buildAdjacentPairCounts(draws: DrawNumbers[], digitCount: number) {
  const counts = new Map<string, number>();
  let total = 0;
  for (const draw of draws) {
    for (const num of draw.numbers) {
      if (num.length !== digitCount || !/^\d+$/.test(num)) continue;
      for (let i = 0; i <= num.length - 2; i += 1) {
        const pair = num.slice(i, i + 2);
        counts.set(pair, (counts.get(pair) ?? 0) + 1);
        total += 1;
      }
    }
  }
  return { counts, total };
}

function preferredUnitParity(prob: ProbabilityAnalysis): {
  preferEven: boolean | null;
  hint: string | null;
} {
  const t = prob.parityTransition;
  if (!t) return { preferEven: null, hint: null };
  const diff = t.nextOptionAProb - t.nextOptionBProb;
  const preferEven = Math.abs(diff) >= 0.02 ? diff > 0 : null;
  const favLabel =
    t.nextOptionAProb >= t.nextOptionBProb
      ? `${t.nextOptionALabel} (${Math.round(t.nextOptionAProb * 100)}%)`
      : `${t.nextOptionBLabel} (${Math.round(t.nextOptionBProb * 100)}%)`;
  return {
    preferEven,
    hint: `หลังหลักหน่วยออก${t.latestStateLabel} งวดถัดไปเอนไปทาง${favLabel}`,
  };
}

/**
 * Deterministic, auditable upcoming-draw calculation sheet combining:
 * - Real 2-digit series (last-two-digit)
 * - Real 3-digit series (last-three-digit)
 * - Bayesian Dirichlet smoothing (alpha=5, 45%)
 * - 1st-order Markov transition from latest draw (30%)
 * - Geometric waiting-time score (25%)
 */
export function computeThisDrawCalculation(params: {
  lotterySlug: LotterySlug;
  lotteryNameTh: string;
  selectedPrizeSlug: string;
  selectedPrizeNameTh: string;
  selectedPrizeDigitCount: number;
  selectedPrizePicksPerDraw: number;
  selectedPrizeSeries: DrawNumbers[];
  twoDigitSeries: DrawNumbers[];
  threeDigitSeries: DrawNumbers[];
  threeDigitPicksPerDraw: number;
  alpha?: number;
}): ThisDrawCalculation {
  const {
    lotterySlug,
    lotteryNameTh,
    selectedPrizeSlug,
    selectedPrizeNameTh,
    selectedPrizeDigitCount,
    selectedPrizePicksPerDraw,
    selectedPrizeSeries,
    twoDigitSeries,
    threeDigitSeries,
    threeDigitPicksPerDraw,
  } = params;
  const alpha = params.alpha ?? 5;

  const selectedPrizeRanking =
    selectedPrizeSlug !== "last-two-digit" &&
    selectedPrizeSlug !== "last-three-digit" &&
    selectedPrizeSeries.length > 0
      ? computeMultiDigitRanking({
          prizeSlug: selectedPrizeSlug,
          prizeNameTh: selectedPrizeNameTh,
          digitCount: selectedPrizeDigitCount,
          picksPerDraw: selectedPrizePicksPerDraw,
          series: selectedPrizeSeries,
          alpha,
          limit: 4,
        })
      : null;

  const prob2 = computeProbabilityModel(twoDigitSeries, 2, 1, { alpha });
  const prob3 = computeProbabilityModel(
    threeDigitSeries,
    3,
    threeDigitPicksPerDraw,
    { alpha },
  );

  const pat2 = analyzePatterns(twoDigitSeries);
  const pat3 = analyzePatterns(threeDigitSeries);

  const latestDrawDate =
    twoDigitSeries[twoDigitSeries.length - 1]?.drawDate ??
    threeDigitSeries[threeDigitSeries.length - 1]?.drawDate ??
    null;

  const targetDrawDate = estimateNextDrawDate(lotterySlug, latestDrawDate);

  // 1. Top 3 Running Digits (0–9): combine 2-digit (60%) + 3-digit (40%)
  const has2 = twoDigitSeries.length > 0;
  const has3 = threeDigitSeries.length > 0;
  const w2 = has2 && has3 ? 0.6 : has2 ? 1 : 0;
  const w3 = has2 && has3 ? 0.4 : has3 ? 1 : 0;

  const twoDigitAppearChance = 1 - Math.pow(0.9, 2);
  const threeDigitAppearChance =
    1 - Math.pow(0.9, 3 * Math.max(1, threeDigitPicksPerDraw));

  const combinedDigits = Array.from({ length: 10 }, (_, d) => {
    const e2 = prob2.digits[d]!;
    const e3 = prob3.digits[d]!;
    const compositeProb = w2 * e2.compositeProb + w3 * e3.compositeProb;
    const bayesPosterior = w2 * e2.bayesPosterior + w3 * e3.bayesPosterior;
    const markovNextProb = w2 * e2.markovNextProb + w3 * e3.markovNextProb;
    const primaryRef: DigitProbabilityEntry = has2 ? e2 : e3;

    return {
      digit: String(d),
      compositeProb,
      compositeLift: compositeProb / 0.1,
      bayesPosterior,
      markovNextProb,
      drawsSince: primaryRef.drawsSince,
      geomTailProb: primaryRef.geomTailProb,
      twoDigitAppearChance,
      threeDigitAppearChance,
    };
  })
    .sort(
      (a, b) =>
        b.compositeProb - a.compositeProb || a.digit.localeCompare(b.digit),
    )
    .slice(0, 3)
    .map((item, index) => ({
      rank: index + 1,
      ...item,
    }));

  // 2. Deterministic Top 6 Two-Digit Sets (00–99) from real 2-digit history
  const exact2 = buildExactMap(twoDigitSeries, 2);
  const parity2 = preferredUnitParity(prob2);
  const sum2Min = Math.max(
    0,
    Math.floor(pat2.digitSums.mean - Math.max(pat2.digitSums.standardDeviation, 2.5)),
  );
  const sum2Max = Math.min(
    18,
    Math.ceil(pat2.digitSums.mean + Math.max(pat2.digitSums.standardDeviation, 2.5)),
  );
  const twoDigitSingleChance = computeHitChance(2, 1, 1);

  const scoredPairs: Array<{
    value: string;
    scoreIndex: number;
    historyCount: number;
    drawsSince: number | null;
    sum: number;
    reason: string;
  }> = [];

  for (let n = 0; n < 100; n += 1) {
    const value = String(n).padStart(2, "0");
    const d0 = Number(value[0]);
    const d1 = Number(value[1]);
    const e0 = prob2.digits[d0]!;
    const e1 = prob2.digits[d1]!;
    const hist = exact2.get(value);
    const pairCount = hist?.count ?? 0;

    // Dirichlet-smoothed pair lift (prior = 0.5 per pair across 100 pairs)
    const pairBayes = (pairCount + 0.5) / (twoDigitSeries.length + 50);
    const pairLift = pairBayes / 0.01;

    const unitIsEven = d1 % 2 === 0;
    const parityMatch =
      parity2.preferEven == null
        ? 1
        : unitIsEven === parity2.preferEven
          ? 1.08
          : 0.96;

    const sum = digitSum(value);
    const inSumBand = sum >= sum2Min && sum <= sum2Max;
    const sumBonus = inSumBand ? 1.07 : 0.95;

    // Slight dampening for exact double digits unless strongly supported
    const doubleFactor = d0 === d1 ? 0.97 : 1;

    const rawScore =
      e0.compositeLift *
      e1.compositeLift *
      (0.75 + 0.25 * pairLift) *
      parityMatch *
      sumBonus *
      doubleFactor;
    const scoreIndex = Math.sqrt(Math.max(rawScore, 0.01));

    const reasons: string[] = [`หลัก ${d0}+${d1} เด่น`];
    if (parity2.preferEven != null && unitIsEven === parity2.preferEven) {
      reasons.push(unitIsEven ? "ตรง Markov คู่" : "ตรง Markov คี่");
    }
    if (inSumBand) {
      reasons.push(`รวม ${sum} ในช่วงปกติ`);
    } else {
      reasons.push(`รวม ${sum}`);
    }

    scoredPairs.push({
      value,
      scoreIndex,
      historyCount: pairCount,
      drawsSince: hist?.drawsSince ?? null,
      sum,
      reason: reasons.join(" · "),
    });
  }

  scoredPairs.sort(
    (a, b) => b.scoreIndex - a.scoreIndex || a.value.localeCompare(b.value),
  );

  const topTwoDigits: RankedNumberPick[] = scoredPairs
    .slice(0, 6)
    .map((item, idx) => ({
      rank: idx + 1,
      value: item.value,
      scoreIndex: item.scoreIndex,
      theoreticalChance: twoDigitSingleChance,
      historyCount: item.historyCount,
      drawsSince: item.drawsSince,
      digitSum: item.sum,
      parityLabel: parityShort(item.value),
      reason: item.reason,
    }));

  // 3. Deterministic Top 4 Three-Digit Sets (000–999) from real 3-digit history
  const exact3 = buildExactMap(threeDigitSeries, 3);
  const adj3 = buildAdjacentPairCounts(threeDigitSeries, 3);
  const parity3 = preferredUnitParity(prob3);
  const sum3Min = Math.max(
    0,
    Math.floor(pat3.digitSums.mean - Math.max(pat3.digitSums.standardDeviation, 3)),
  );
  const sum3Max = Math.min(
    27,
    Math.ceil(pat3.digitSums.mean + Math.max(pat3.digitSums.standardDeviation, 3)),
  );
  const threeDigitSingleChance = computeHitChance(
    3,
    threeDigitPicksPerDraw,
    1,
  );

  const scoredTriples: Array<{
    value: string;
    scoreIndex: number;
    historyCount: number;
    drawsSince: number | null;
    sum: number;
    reason: string;
  }> = [];

  for (let n = 0; n < 1000; n += 1) {
    const value = String(n).padStart(3, "0");
    const d0 = Number(value[0]);
    const d1 = Number(value[1]);
    const d2 = Number(value[2]);

    const e0 = prob3.digits[d0]!;
    const e1 = prob3.digits[d1]!;
    const e2 = prob3.digits[d2]!;

    const p01Count = adj3.counts.get(value.slice(0, 2)) ?? 0;
    const p12Count = adj3.counts.get(value.slice(1, 3)) ?? 0;
    const p01Lift = ((p01Count + 0.5) / (adj3.total + 50)) / 0.01;
    const p12Lift = ((p12Count + 0.5) / (adj3.total + 50)) / 0.01;
    const pairBoost = 0.8 + 0.1 * p01Lift + 0.1 * p12Lift;

    const unitIsEven = d2 % 2 === 0;
    const parityMatch =
      parity3.preferEven == null
        ? 1
        : unitIsEven === parity3.preferEven
          ? 1.07
          : 0.96;

    const sum = digitSum(value);
    const inSumBand = sum >= sum3Min && sum <= sum3Max;
    const sumBonus = inSumBand ? 1.07 : 0.95;

    // Avoid trivial triple-repeat dominance like 777 unless strongly supported
    const uniqueCount = new Set([d0, d1, d2]).size;
    const diversityFactor = uniqueCount === 3 ? 1.03 : uniqueCount === 2 ? 0.98 : 0.9;

    const rawScore =
      e0.compositeLift *
      e1.compositeLift *
      e2.compositeLift *
      pairBoost *
      parityMatch *
      sumBonus *
      diversityFactor;
    const scoreIndex = Math.cbrt(Math.max(rawScore, 0.01));

    const hist = exact3.get(value);
    const reasons: string[] = [`หลัก ${d0}·${d1}·${d2}`];
    if (parity3.preferEven != null && unitIsEven === parity3.preferEven) {
      reasons.push(unitIsEven ? "Markov คู่" : "Markov คี่");
    }
    reasons.push(`รวม ${sum}`);

    scoredTriples.push({
      value,
      scoreIndex,
      historyCount: hist?.count ?? 0,
      drawsSince: hist?.drawsSince ?? null,
      sum,
      reason: reasons.join(" · "),
    });
  }

  scoredTriples.sort(
    (a, b) => b.scoreIndex - a.scoreIndex || a.value.localeCompare(b.value),
  );

  // Select Top 4 while preventing duplicate last-2-digit clutter (max 1 per suffix)
  const chosenTriples: typeof scoredTriples = [];
  const usedSuffix = new Set<string>();
  for (const candidate of scoredTriples) {
    const suffix = candidate.value.slice(1);
    if (usedSuffix.has(suffix)) continue;
    chosenTriples.push(candidate);
    usedSuffix.add(suffix);
    if (chosenTriples.length >= 4) break;
  }

  const topThreeDigits: RankedNumberPick[] = chosenTriples.map((item, idx) => ({
    rank: idx + 1,
    value: item.value,
    scoreIndex: item.scoreIndex,
    theoreticalChance: threeDigitSingleChance,
    historyCount: item.historyCount,
    drawsSince: item.drawsSince,
    digitSum: item.sum,
    parityLabel: parityShort(item.value),
    reason: item.reason,
  }));

  return {
    lotterySlug,
    lotteryNameTh,
    selectedPrizeSlug,
    selectedPrizeRanking,
    targetDrawDate,
    latestDrawDate,
    latestTwoDigitNumbers: prob2.latestNumbers,
    latestThreeDigitNumbers: prob3.latestNumbers,
    twoDigitDrawCount: twoDigitSeries.length,
    threeDigitDrawCount: threeDigitSeries.length,
    alpha,
    runningDigits: combinedDigits,
    topTwoDigits,
    topThreeDigits,
    twoDigitSingleChance,
    twoDigitCombinedChance: computeHitChance(2, 1, topTwoDigits.length),
    threeDigitSingleChance,
    threeDigitCombinedChance: computeHitChance(
      3,
      threeDigitPicksPerDraw,
      topThreeDigits.length,
    ),
    parityHintTwoDigit: parity2.hint,
    parityHintThreeDigit: parity3.hint,
    sumRangeTwoDigit: {
      min: sum2Min,
      max: sum2Max,
      mean: pat2.digitSums.mean,
    },
    sumRangeThreeDigit: {
      min: sum3Min,
      max: sum3Max,
      mean: pat3.digitSums.mean,
    },
  };
}
