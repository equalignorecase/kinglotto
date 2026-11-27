import {
  atLeastOneHitProbability,
  createSeededRandom,
  sampleWithoutReplacement,
  wilsonInterval,
  type ConfidenceInterval,
} from "./stats";
import type { DrawNumbers } from "./types";

export type BacktestStrategy = "hot" | "cold" | "random";

export interface BacktestParams {
  prizeSlug: string;
  digitCount: number;
  trainingWindow: number;
  evaluationDraws: number | null;
  selectionSize: number;
  strategy: BacktestStrategy;
  seed: string;
}

export interface BacktestTimelineEntry {
  drawDate: string;
  selected: string[];
  actual: string[];
  hit: boolean;
  baselineHit: boolean;
  expectedProbability: number;
  cumulativeHits: number;
  baselineCumulativeHits: number;
}

export interface BacktestResult {
  params: BacktestParams;
  universeSize: number;
  trainingDraws: number;
  evaluationDraws: number;
  evaluationFrom: string;
  evaluationTo: string;
  hits: number;
  hitRate: number;
  expectedHitRate: number;
  baselineHits: number;
  baselineHitRate: number;
  lift: number;
  hitRateInterval: ConfidenceInterval;
  baselineInterval: ConfidenceInterval;
  cumulativeHits: number;
  baselineCumulativeHits: number;
  timeline: BacktestTimelineEntry[];
  warnings: string[];
}

const MAX_EVALUATION = 1000;
const MAX_TRAINING = 500;

export class BacktestValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BacktestValidationError";
  }
}

export function validateBacktestParams(params: BacktestParams): string[] {
  const errors: string[] = [];
  if (!Number.isInteger(params.trainingWindow) || params.trainingWindow < 5) {
    errors.push("Training Window ต้องเป็นจำนวนเต็มอย่างน้อย 5 งวด");
  }
  if (params.trainingWindow > MAX_TRAINING) {
    errors.push(`Training Window ต้องไม่เกิน ${MAX_TRAINING} งวด`);
  }
  if (!Number.isInteger(params.selectionSize) || params.selectionSize < 1) {
    errors.push("จำนวนเลขที่เลือกต้องเป็นจำนวนเต็มอย่างน้อย 1");
  }
  if (params.selectionSize > 100) {
    errors.push("จำนวนเลขที่เลือกต้องไม่เกิน 100");
  }
  if (
    params.evaluationDraws != null &&
    (!Number.isInteger(params.evaluationDraws) ||
      params.evaluationDraws < 1 ||
      params.evaluationDraws > MAX_EVALUATION)
  ) {
    errors.push(`Evaluation Period ต้องอยู่ระหว่าง 1 ถึง ${MAX_EVALUATION} งวด`);
  }
  if (!["hot", "cold", "random"].includes(params.strategy)) {
    errors.push("กลยุทธ์ต้องเป็น hot, cold หรือ random");
  }
  if (!params.seed.trim()) {
    errors.push("Seed ต้องไม่ว่าง");
  }
  if (params.digitCount < 2 || params.digitCount > 6) {
    errors.push("จำนวนหลักต้องอยู่ระหว่าง 2 ถึง 6");
  }
  return errors;
}

function frequencyMap(draws: DrawNumbers[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const draw of draws) {
    for (const number of draw.numbers) {
      map.set(number, (map.get(number) ?? 0) + 1);
    }
  }
  return map;
}

function selectCandidates(
  training: DrawNumbers[],
  params: BacktestParams,
  random: () => number,
): string[] {
  const universe = 10 ** params.digitCount;
  const selected = new Set<string>();

  if (params.strategy === "random") {
    return sampleWithoutReplacement(
      random,
      universe,
      params.selectionSize,
    ).map((value) => String(value).padStart(params.digitCount, "0"));
  }

  const frequencies = frequencyMap(training);
  const candidates = [...frequencies.entries()].sort((a, b) => {
    if (params.strategy === "hot") {
      return b[1] - a[1] || a[0].localeCompare(b[0]);
    }
    return a[1] - b[1] || a[0].localeCompare(b[0]);
  });

  for (const [value] of candidates) {
    if (selected.size >= params.selectionSize) break;
    selected.add(value);
  }

  // If the training window contains fewer distinct values than requested,
  // fill the remainder uniformly without replacement.
  if (selected.size < params.selectionSize) {
    let guard = 0;
    while (selected.size < params.selectionSize && guard < universe * 2) {
      const value = String(Math.floor(random() * universe)).padStart(
        params.digitCount,
        "0",
      );
      selected.add(value);
      guard += 1;
    }
  }

  return [...selected];
}

/**
 * Walk-forward backtest.
 *
 * At each evaluation draw the model only sees the preceding `trainingWindow`
 * draws, which prevents look-ahead bias and data leakage. The uniform-random
 * baseline selects the same number of values from the same universe and is
 * evaluated on exactly the same draws.
 */
export function runBacktest(
  allDraws: DrawNumbers[],
  params: BacktestParams,
): BacktestResult {
  const errors = validateBacktestParams(params);
  if (errors.length > 0) {
    throw new BacktestValidationError(errors.join("; "));
  }

  const draws = [...allDraws]
    .filter(
      (draw) =>
        draw.numbers.length > 0 &&
        draw.numbers.every(
          (number) =>
            number.length === params.digitCount && /^\d+$/.test(number),
        ),
    )
    .sort((a, b) => (a.drawDate < b.drawDate ? -1 : 1));

  if (draws.length < params.trainingWindow + 1) {
    throw new BacktestValidationError(
      `ข้อมูลไม่เพียงพอ: มี ${draws.length} งวด แต่ต้องมีมากกว่า ${params.trainingWindow} งวด`,
    );
  }

  const requestedEvaluation = params.evaluationDraws ?? draws.length - params.trainingWindow;
  const evaluationCount = Math.min(
    requestedEvaluation,
    draws.length - params.trainingWindow,
  );

  if (evaluationCount < 1) {
    throw new BacktestValidationError("ไม่มีงวดสำหรับการประเมินผล");
  }

  const startIndex = draws.length - evaluationCount;
  if (startIndex < params.trainingWindow) {
    throw new BacktestValidationError(
      "ช่วงประเมินผลต้องอยู่หลัง Training Window",
    );
  }

  const universe = 10 ** params.digitCount;
  const strategyRandom = createSeededRandom(`${params.seed}:strategy`);
  const baselineRandom = createSeededRandom(`${params.seed}:baseline`);

  let hits = 0;
  let baselineHits = 0;
  let expectedProbabilitySum = 0;
  const timeline: BacktestTimelineEntry[] = [];

  for (let index = startIndex; index < draws.length; index += 1) {
    const current = draws[index];
    if (!current) continue;

    const training = draws.slice(index - params.trainingWindow, index);
    const selected = selectCandidates(training, params, strategyRandom);
    const selectedSet = new Set(selected);

    const hit = current.numbers.some((number) => selectedSet.has(number));

    const baselineSelection = sampleWithoutReplacement(
      baselineRandom,
      universe,
      params.selectionSize,
    ).map((value) => String(value).padStart(params.digitCount, "0"));
    const baselineSet = new Set(baselineSelection);
    const baselineHit = current.numbers.some((number) =>
      baselineSet.has(number),
    );

    const expectedProbability = atLeastOneHitProbability(
      universe,
      params.selectionSize,
      current.numbers.length,
    );

    if (hit) hits += 1;
    if (baselineHit) baselineHits += 1;
    expectedProbabilitySum += expectedProbability;

    timeline.push({
      drawDate: current.drawDate,
      selected,
      actual: current.numbers,
      hit,
      baselineHit,
      expectedProbability,
      cumulativeHits: hits,
      baselineCumulativeHits: baselineHits,
    });
  }

  const sampleSize = timeline.length;
  const hitRate = sampleSize > 0 ? hits / sampleSize : 0;
  const baselineHitRate = sampleSize > 0 ? baselineHits / sampleSize : 0;
  const expectedHitRate =
    sampleSize > 0 ? expectedProbabilitySum / sampleSize : 0;

  const warnings: string[] = [
    "ผลการทดสอบย้อนหลังไม่ใช่การพยากรณ์ และไม่รับประกันผลรางวัลในอนาคต",
    "แม้ผลจะดีกว่าฐานสุ่มในอดีต ก็อาจเกิดจากความแปรปรวนของข้อมูล (overfitting) ได้",
  ];
  if (sampleSize < 30) {
    warnings.push(
      `ช่วงประเมินผลมีเพียง ${sampleSize} งวด ช่วงความเชื่อมั่นจะกว้างและยังสรุปไม่ได้`,
    );
  }
  if (params.selectionSize > universe / 10) {
    warnings.push(
      "จำนวนเลขที่เลือกมากกว่า 10% ของจำนวนชุดที่เป็นไปได้ทั้งหมด ผลเปรียบเทียบอาจไม่มีความหมาย",
    );
  }

  return {
    params,
    universeSize: universe,
    trainingDraws: params.trainingWindow,
    evaluationDraws: sampleSize,
    evaluationFrom: timeline[0]?.drawDate ?? "",
    evaluationTo: timeline[sampleSize - 1]?.drawDate ?? "",
    hits,
    hitRate,
    expectedHitRate,
    baselineHits,
    baselineHitRate,
    lift: hitRate - baselineHitRate,
    hitRateInterval: wilsonInterval(hits, sampleSize),
    baselineInterval: wilsonInterval(baselineHits, sampleSize),
    cumulativeHits: hits,
    baselineCumulativeHits: baselineHits,
    timeline,
    warnings,
  };
}

export const BACKTEST_LIMITS = {
  maxEvaluation: MAX_EVALUATION,
  maxTraining: MAX_TRAINING,
  maxSelection: 100,
} as const;
