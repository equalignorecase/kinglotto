export type CandidateStrategy = "probability" | "hot" | "overdue" | "balanced";

export interface DigitStatItem {
  digit: string;
  count: number;
  drawsSince: number | null;
  neverAppeared: boolean;
}

export interface DigitProbabilityBrief {
  digit: string;
  bayesPosterior: number;
  markovNextProb: number;
  geomTailProb: number;
  compositeProb: number;
  compositeLift: number;
  zScore: number;
}

export interface PairStatItem {
  pair: string;
  count: number;
  drawsSince: number | null;
  neverAppeared: boolean;
}

export interface ExactHistoryInfo {
  count: number;
  lastSeenDate: string | null;
  drawsSince: number | null;
}

export interface CandidateStatsContext {
  lotterySlug: string;
  lotteryNameTh: string;
  prizeSlug: string;
  prizeNameTh: string;
  digitCount: number;
  picksPerDraw: number;
  drawCount: number;
  digitStats: DigitStatItem[];
  pairStats: PairStatItem[];
  probabilityDigits: DigitProbabilityBrief[];
  exactHistory: Record<string, ExactHistoryInfo>;
  topParityPatterns: string[];
  sumMean: number;
  sumStdDev: number;
}

export interface CandidateNumber {
  value: string;
  digitSum: number;
  parityLabel: string;
  tags: string[];
  historyLabel: string;
  historyCount: number;
  historyRate: number;
  theoreticalChance: number;
  /** Relative Bayes+Markov+Geometric index compared to uniform baseline (1.00 = neutral). */
  probabilityIndex: number;
}

/**
 * Exact mathematical probability of at least 1 hit in a draw when holding
 * `selectionCount` distinct numbers out of 10^digitCount across `picksPerDraw` draws.
 */
export function computeHitChance(
  digitCount: number,
  picksPerDraw: number,
  selectionCount = 1,
): number {
  const universe = 10 ** digitCount;
  const clamped = Math.max(0, Math.min(selectionCount, universe));
  if (clamped === 0 || picksPerDraw <= 0) return 0;
  return 1 - Math.pow(1 - clamped / universe, picksPerDraw);
}

export function formatChancePercent(probability: number): string {
  const pct = probability * 100;
  if (pct <= 0) return "0%";
  if (pct >= 1) return `${Number(pct.toFixed(2))}%`;
  if (pct >= 0.01) return `${Number(pct.toFixed(2))}%`;
  return `${Number(pct.toFixed(4))}%`;
}

export interface GenerateCandidatesOptions {
  strategy: CandidateStrategy;
  count: number;
  seed: number;
  includeDigits?: string[];
  excludeDigits?: string[];
}

export interface GenerateCandidatesResult {
  items: CandidateNumber[];
  warning: string | null;
}

/** Mulberry32 deterministic PRNG so SSR & client hydration match cleanly. */
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function parityPatternOf(value: string): string {
  return [...value].map((ch) => (Number(ch) % 2 === 0 ? "E" : "O")).join("");
}

function formatShortParity(value: string): string {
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

function digitSumOf(value: string): number {
  let sum = 0;
  for (const ch of value) sum += Number(ch);
  return sum;
}

function weightedPick<T>(
  entries: Array<{ item: T; weight: number }>,
  rng: () => number,
): T {
  const total = entries.reduce((acc, e) => acc + Math.max(e.weight, 0.001), 0);
  let cursor = rng() * total;
  for (const entry of entries) {
    cursor -= Math.max(entry.weight, 0.001);
    if (cursor <= 0) return entry.item;
  }
  return entries[entries.length - 1]!.item;
}

function matchesDigitConstraints(
  value: string,
  includeDigits: string[],
  excludeSet: Set<string>,
): boolean {
  for (const ch of value) {
    if (excludeSet.has(ch)) return false;
  }
  for (const req of includeDigits) {
    if (!value.includes(req)) return false;
  }
  return true;
}

function buildDigitWeights(
  context: CandidateStatsContext,
  strategy: CandidateStrategy,
  excludeSet: Set<string>,
): Array<{ item: string; weight: number }> {
  if (strategy === "probability" && context.probabilityDigits.length > 0) {
    return context.probabilityDigits
      .filter((d) => !excludeSet.has(d.digit))
      .map((d) => ({
        item: d.digit,
        // Exponent 2.4 sharpens contrast among Bayesian+Markov+Geometric composite scores
        weight: Math.pow(Math.max(d.compositeProb, 0.01) * 10, 2.4),
      }));
  }

  const maxCount = Math.max(
    1,
    ...context.digitStats.map((d) => d.count),
  );
  const maxGap = Math.max(
    1,
    ...context.digitStats.map((d) =>
      d.neverAppeared ? context.drawCount + 5 : (d.drawsSince ?? 0),
    ),
  );

  return context.digitStats
    .filter((d) => !excludeSet.has(d.digit))
    .map((d) => {
      const gap = d.neverAppeared ? context.drawCount + 5 : (d.drawsSince ?? 0);
      const hotScore = (d.count + 0.5) / (maxCount + 0.5);
      const overdueScore = (gap + 1) / (maxGap + 1);

      let weight = 1;
      if (strategy === "hot") {
        weight = Math.pow(hotScore, 2.4) * 10 + 0.3;
      } else if (strategy === "overdue") {
        weight = Math.pow(overdueScore, 2.4) * 10 + 0.3;
      } else {
        // Balanced: favor moderate-to-high frequency + non-extreme gap
        weight = (hotScore * 0.6 + overdueScore * 0.4) * 6 + 0.8;
      }
      return { item: d.digit, weight };
    });
}

function buildPairWeightMap(
  context: CandidateStatsContext,
  strategy: CandidateStrategy,
  includeDigits: string[],
  excludeSet: Set<string>,
): Array<{ item: PairStatItem; weight: number }> {
  const maxCount = Math.max(1, ...context.pairStats.map((p) => p.count));
  const maxGap = Math.max(
    1,
    ...context.pairStats.map((p) =>
      p.neverAppeared ? context.drawCount + 5 : (p.drawsSince ?? 0),
    ),
  );
  const topPatternSet = new Set(context.topParityPatterns.slice(0, 2));
  const sumMin = Math.floor(context.sumMean - Math.max(context.sumStdDev, 2));
  const sumMax = Math.ceil(context.sumMean + Math.max(context.sumStdDev, 2));

  const digitScoreMap = new Map<string, number>();
  for (const entry of buildDigitWeights(context, strategy, excludeSet)) {
    digitScoreMap.set(entry.item, entry.weight);
  }

  return context.pairStats
    .filter((p) => matchesDigitConstraints(p.pair, includeDigits, excludeSet))
    .map((p) => {
      const gap = p.neverAppeared ? context.drawCount + 5 : (p.drawsSince ?? 0);
      const hotPair = p.count / maxCount;
      const overduePair = (gap + 1) / (maxGap + 1);
      const d0 = digitScoreMap.get(p.pair[0]!) ?? 1;
      const d1 = digitScoreMap.get(p.pair[1]!) ?? 1;
      const digitBoost = (d0 + d1) / 2;

      let weight = 1;
      if (strategy === "probability") {
        // Product of Bayesian+Markov+Geometric digit composite weights with mild pair Dirichlet smoothing
        const pairBayes = (p.count + 0.5) / (context.drawCount + 50);
        const pairLift = pairBayes / 0.01;
        weight = d0 * d1 * (0.7 + 0.3 * pairLift);
      } else if (strategy === "hot") {
        weight = (hotPair * 14 + digitBoost * 0.9) ** 1.4 + 0.2;
      } else if (strategy === "overdue") {
        // Boost both never-appeared and long-absent pairs
        const appearedBonus = p.neverAppeared ? 0.85 : 1.25;
        weight = (overduePair * 10 * appearedBonus + digitBoost * 0.7) ** 1.4 + 0.2;
      } else {
        const sum = digitSumOf(p.pair);
        const inSumBand = sum >= sumMin && sum <= sumMax ? 2.2 : 0.65;
        const inPattern = topPatternSet.has(parityPatternOf(p.pair)) ? 1.8 : 0.8;
        weight = (digitBoost * 0.9 + hotPair * 4 + overduePair * 2) * inSumBand * inPattern;
      }

      return { item: p, weight };
    });
}

function buildTagsAndHistory(
  value: string,
  context: CandidateStatsContext,
  strategy: CandidateStrategy,
  topHotDigitSet: Set<string>,
  topOverdueDigitSet: Set<string>,
): CandidateNumber {
  const sum = digitSumOf(value);
  const parityLabel = formatShortParity(value);
  const history = context.exactHistory[value];

  const probByDigit = new Map(
    context.probabilityDigits.map((d) => [d.digit, d]),
  );
  const digitLifts = [...value].map(
    (ch) => probByDigit.get(ch)?.compositeLift ?? 1,
  );
  // Geometric mean of per-digit composite lifts (1.00 = uniform baseline)
  const probabilityIndex =
    digitLifts.length > 0
      ? Math.pow(
          digitLifts.reduce((acc, v) => acc * v, 1),
          1 / digitLifts.length,
        )
      : 1;

  const tags: string[] = [];

  if (strategy === "probability") {
    const avgBayes =
      [...value].reduce(
        (acc, ch) => acc + (probByDigit.get(ch)?.bayesPosterior ?? 0.1),
        0,
      ) / value.length;
    tags.push(`Bayes ${(avgBayes * 100).toFixed(1)}%`);
  } else if (strategy === "hot") {
    if (history && history.count >= 2) {
      tags.push(`ออกบ่อย ${history.count} ครั้ง`);
    } else {
      const hotMatches = [...new Set([...value].filter((d) => topHotDigitSet.has(d)))];
      if (hotMatches.length > 0) {
        tags.push(`หลักร้อน ${hotMatches.join(",")}`);
      } else {
        tags.push("ตามกระแสสถิติ");
      }
    }
  } else if (strategy === "overdue") {
    if (!history) {
      tags.push("ยังไม่เคยออกในช่วงนี้");
    } else if (history.drawsSince != null && history.drawsSince > 0) {
      tags.push(`ห่าง ${history.drawsSince} งวด`);
    } else {
      const overdueMatches = [
        ...new Set([...value].filter((d) => topOverdueDigitSet.has(d))),
      ];
      tags.push(
        overdueMatches.length > 0
          ? `หลักหายนาน ${overdueMatches.join(",")}`
          : "สายดักงวดห่าง",
      );
    }
  } else {
    tags.push("สมดุลสถิติ");
  }

  tags.push(`รวม ${sum}`);
  tags.push(parityLabel);

  const historyCount = history?.count ?? 0;
  const historyRate =
    context.drawCount > 0 ? historyCount / context.drawCount : 0;
  const theoreticalChance = computeHitChance(
    context.digitCount,
    context.picksPerDraw,
    1,
  );
  const historyPctText = `${Number((historyRate * 100).toFixed(1))}%`;
  const historyLabel =
    historyCount > 0
      ? history?.drawsSince === 0
        ? `สถิติจริง ${historyCount}/${context.drawCount} งวด (${historyPctText}) · เพิ่งออกล่าสุด`
        : `สถิติจริง ${historyCount}/${context.drawCount} งวด (${historyPctText}) · ห่าง ${history?.drawsSince ?? 0} งวด`
      : `สถิติจริง 0/${context.drawCount} งวด (0%)`;

  return {
    value,
    digitSum: sum,
    parityLabel,
    tags,
    historyLabel,
    historyCount,
    historyRate,
    theoreticalChance,
    probabilityIndex,
  };
}

export function generateCandidateSets(
  context: CandidateStatsContext,
  options: GenerateCandidatesOptions,
): GenerateCandidatesResult {
  const includeDigits = [...new Set(options.includeDigits ?? [])].filter((d) =>
    /^\d$/.test(d),
  );
  const excludeSet = new Set(
    (options.excludeDigits ?? []).filter((d) => /^\d$/.test(d)),
  );

  // Remove any overlap defensively
  const cleanInclude = includeDigits.filter((d) => !excludeSet.has(d));

  if (cleanInclude.length > context.digitCount) {
    return {
      items: [],
      warning: `ล็อกได้สูงสุด ${context.digitCount} หลักสำหรับรางวัลนี้`,
    };
  }

  const allowedDigits = buildDigitWeights(context, options.strategy, excludeSet);
  if (allowedDigits.length === 0) {
    return {
      items: [],
      warning: "ตัดเลขออกครบทั้ง 10 หลักแล้ว กรุณาปลดอย่างน้อย 1 หลัก",
    };
  }

  const topHotDigitSet = new Set(
    [...context.digitStats]
      .sort((a, b) => b.count - a.count)
      .slice(0, 4)
      .map((d) => d.digit),
  );
  const topOverdueDigitSet = new Set(
    [...context.digitStats]
      .sort((a, b) => {
        if (a.neverAppeared !== b.neverAppeared) return a.neverAppeared ? -1 : 1;
        return (b.drawsSince ?? 0) - (a.drawsSince ?? 0);
      })
      .slice(0, 4)
      .map((d) => d.digit),
  );

  const rng = createRng(
    options.seed * 2654435761 +
      context.digitCount * 31 +
      (options.strategy === "probability"
        ? 53
        : options.strategy === "hot"
          ? 101
          : options.strategy === "overdue"
            ? 211
            : 307),
  );

  const chosen = new Set<string>();
  const targetCount = Math.max(1, Math.min(options.count, 20));

  if (context.digitCount === 2) {
    const weightedPairs = buildPairWeightMap(
      context,
      options.strategy,
      cleanInclude,
      excludeSet,
    );
    const pool = [...weightedPairs];
    while (chosen.size < targetCount && pool.length > 0) {
      const picked = weightedPick(pool, rng);
      chosen.add(picked.pair);
      const idx = pool.findIndex((entry) => entry.item.pair === picked.pair);
      if (idx >= 0) pool.splice(idx, 1);
    }
  } else {
    // 3, 4, or 6 digits: sample digit-by-digit with weighted probabilities,
    // inserting required includeDigits at random positions, and for balanced mode
    // scoring candidates against sum & parity bands.
    const topPatternSet = new Set(context.topParityPatterns.slice(0, 3));
    const sumMin = Math.floor(context.sumMean - Math.max(context.sumStdDev, 3));
    const sumMax = Math.ceil(context.sumMean + Math.max(context.sumStdDev, 3));

    const maxAttempts = targetCount * 40;
    for (let attempt = 0; attempt < maxAttempts && chosen.size < targetCount; attempt += 1) {
      const slots: string[] = [...cleanInclude];
      while (slots.length < context.digitCount) {
        slots.push(weightedPick(allowedDigits, rng));
      }
      // Fisher-Yates shuffle slots
      for (let i = slots.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = slots[i]!;
        slots[i] = slots[j]!;
        slots[j] = tmp;
      }
      const candidate = slots.join("");
      if (chosen.has(candidate)) continue;

      if (options.strategy === "balanced" && attempt < maxAttempts * 0.7) {
        const sum = digitSumOf(candidate);
        const patternOk =
          topPatternSet.size === 0 ||
          topPatternSet.has(parityPatternOf(candidate));
        if (sum < sumMin || sum > sumMax || !patternOk) continue;
      }

      chosen.add(candidate);
    }
  }

  const items = [...chosen].map((value) =>
    buildTagsAndHistory(
      value,
      context,
      options.strategy,
      topHotDigitSet,
      topOverdueDigitSet,
    ),
  );

  return {
    items,
    warning:
      items.length < targetCount
        ? `เงื่อนไขที่ตั้งไว้สร้างได้สูงสุด ${items.length} ชุดที่ไม่ซ้ำกัน`
        : null,
  };
}
