/** Natural log of the gamma function (Lanczos approximation). */
export function logGamma(x: number): number {
  const coefficients = [
    76.18009172947146, -86.50532032941677, 24.01409824083091,
    -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5,
  ];

  let y = x;
  let temp = x + 5.5;
  temp -= (x + 0.5) * Math.log(temp);
  let series = 1.000000000190015;
  for (const coefficient of coefficients) {
    y += 1;
    series += coefficient / y;
  }
  return -temp + Math.log((2.5066282746310005 * series) / x);
}

/** Regularized lower incomplete gamma P(s, x). */
function lowerGamma(s: number, x: number): number {
  if (x <= 0) return 0;
  if (x < s + 1) {
    let sum = 1 / s;
    let term = sum;
    let ap = s;
    for (let i = 0; i < 200; i += 1) {
      ap += 1;
      term *= x / ap;
      sum += term;
      if (Math.abs(term) < Math.abs(sum) * 1e-15) break;
    }
    return sum * Math.exp(-x + s * Math.log(x) - logGamma(s));
  }
  return 1 - upperGamma(s, x);
}

/** Regularized upper incomplete gamma Q(s, x). */
function upperGamma(s: number, x: number): number {
  if (x <= 0) return 1;
  if (x < s + 1) return 1 - lowerGamma(s, x);

  const tiny = 1e-300;
  let b = x + 1 - s;
  let c = 1 / tiny;
  let d = 1 / b;
  let h = d;

  for (let i = 1; i <= 200; i += 1) {
    const an = -i * (i - s);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < tiny) d = tiny;
    c = b + an / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < 1e-15) break;
  }

  return Math.exp(-x + s * Math.log(x) - logGamma(s)) * h;
}

/** Survival function of the chi-square distribution. */
export function chiSquarePValue(statistic: number, degreesOfFreedom: number): number {
  if (!Number.isFinite(statistic) || statistic <= 0) return 1;
  if (degreesOfFreedom <= 0) return 1;
  return Math.min(1, Math.max(0, upperGamma(degreesOfFreedom / 2, statistic / 2)));
}

export function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle] ?? 0;
  return ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

/** Sample standard deviation (n − 1 denominator). */
export function standardDeviation(values: number[]): number {
  if (values.length < 2) return 0;
  const average = mean(values);
  const variance =
    values.reduce((sum, value) => sum + (value - average) ** 2, 0) /
    (values.length - 1);
  return Math.sqrt(variance);
}

export function zScore(value: number, average: number, sd: number): number {
  if (sd === 0) return 0;
  return (value - average) / sd;
}

export interface ConfidenceInterval {
  low: number;
  high: number;
  level: number;
}

/** Wilson score interval for a binomial proportion. */
export function wilsonInterval(
  successes: number,
  trials: number,
  z = 1.959963984540054,
): ConfidenceInterval {
  if (trials <= 0) return { low: 0, high: 1, level: 0.95 };
  const p = successes / trials;
  const denominator = 1 + (z * z) / trials;
  const center = (p + (z * z) / (2 * trials)) / denominator;
  const margin =
    (z * Math.sqrt((p * (1 - p)) / trials + (z * z) / (4 * trials * trials))) /
    denominator;
  return {
    low: Math.max(0, center - margin),
    high: Math.min(1, center + margin),
    level: 0.95,
  };
}

export function logCombination(n: number, k: number): number {
  if (k < 0 || k > n) return Number.NEGATIVE_INFINITY;
  if (k === 0 || k === n) return 0;
  return logGamma(n + 1) - logGamma(k + 1) - logGamma(n - k + 1);
}

export function combination(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  return Math.exp(logCombination(n, k));
}

/**
 * Exact probability that at least one of K selected values is among the M
 * values drawn (without replacement) from a universe of N values.
 */
export function atLeastOneHitProbability(
  universeSize: number,
  selectionSize: number,
  drawnCount: number,
): number {
  if (universeSize <= 0 || drawnCount <= 0 || selectionSize <= 0) return 0;
  const k = Math.min(selectionSize, universeSize);
  const m = Math.min(drawnCount, universeSize);
  if (universeSize - k < m) return 1;
  const logP =
    logCombination(universeSize - k, m) - logCombination(universeSize, m);
  return Math.min(1, Math.max(0, 1 - Math.exp(logP)));
}

/** Chi-square goodness-of-fit against a uniform distribution. */
export function chiSquareUniform(
  observed: number[],
): { statistic: number; degreesOfFreedom: number; pValue: number } {
  const total = observed.reduce((sum, value) => sum + value, 0);
  const categories = observed.length;
  if (total === 0 || categories < 2) {
    return { statistic: 0, degreesOfFreedom: Math.max(0, categories - 1), pValue: 1 };
  }
  const expected = total / categories;
  const statistic = observed.reduce(
    (sum, value) => sum + (value - expected) ** 2 / expected,
    0,
  );
  const degreesOfFreedom = categories - 1;
  return {
    statistic,
    degreesOfFreedom,
    pValue: chiSquarePValue(statistic, degreesOfFreedom),
  };
}

export interface HomogeneityResult {
  statistic: number;
  degreesOfFreedom: number;
  pValue: number;
  total: number;
  expected: number[][];
  lowExpectedCount: number;
  warning: string | null;
}

/** Chi-square test of homogeneity for two or more rows of count data. */
export function chiSquareHomogeneity(rows: number[][]): HomogeneityResult {
  const columnCount = Math.max(...rows.map((row) => row.length), 0);
  const rowTotals = rows.map((row) => row.reduce((sum, value) => sum + value, 0));
  const total = rowTotals.reduce((sum, value) => sum + value, 0);
  const columnTotals = Array.from({ length: columnCount }, (_, column) =>
    rows.reduce((sum, row) => sum + (row[column] ?? 0), 0),
  );

  if (rows.length < 2 || columnCount < 2 || total === 0) {
    return {
      statistic: 0,
      degreesOfFreedom: 0,
      pValue: 1,
      total,
      expected: [],
      lowExpectedCount: 0,
      warning: "ข้อมูลไม่เพียงพอสำหรับการทดสอบ",
    };
  }

  const expected = rows.map((_, rowIndex) =>
    columnTotals.map(
      (columnTotal) => ((rowTotals[rowIndex] ?? 0) * columnTotal) / total,
    ),
  );

  let statistic = 0;
  let lowExpectedCount = 0;
  rows.forEach((row, rowIndex) => {
    row.forEach((observed, columnIndex) => {
      const expectedValue = expected[rowIndex]?.[columnIndex] ?? 0;
      if (expectedValue > 0) {
        statistic += (observed - expectedValue) ** 2 / expectedValue;
        if (expectedValue < 5) lowExpectedCount += 1;
      }
    });
  });

  const degreesOfFreedom = (rows.length - 1) * (columnCount - 1);
  return {
    statistic,
    degreesOfFreedom,
    pValue: chiSquarePValue(statistic, degreesOfFreedom),
    total,
    expected,
    lowExpectedCount,
    warning:
      lowExpectedCount > 0
        ? `มี ${lowExpectedCount} ช่องที่มีค่าคาดหวังต่ำกว่า 5 ผลทดสอบไคสแควร์อาจไม่น่าเชื่อถือ`
        : null,
  };
}

/** Small deterministic PRNG (mulberry32) seeded from a string. */
export function createSeededRandom(seed: string): () => number {
  let hash = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i += 1) {
    hash = Math.imul(hash ^ seed.charCodeAt(i), 3432918353);
    hash = (hash << 13) | (hash >>> 19);
  }
  let state = hash >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Draws `count` distinct integers from [0, universeSize) using a seeded PRNG. */
export function sampleWithoutReplacement(
  random: () => number,
  universeSize: number,
  count: number,
): number[] {
  const size = Math.min(count, universeSize);
  const chosen = new Set<number>();
  let guard = 0;
  while (chosen.size < size && guard < size * 100) {
    chosen.add(Math.floor(random() * universeSize));
    guard += 1;
  }
  if (chosen.size < size) {
    for (let value = 0; value < universeSize && chosen.size < size; value += 1) {
      chosen.add(value);
    }
  }
  return [...chosen];
}

/** Wilson interval formatted as percentages, used by the API layer. */
export function intervalToPercent(interval: ConfidenceInterval): {
  low: number;
  high: number;
} {
  return { low: interval.low * 100, high: interval.high * 100 };
}
