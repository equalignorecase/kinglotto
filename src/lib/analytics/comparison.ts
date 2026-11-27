import { computeDigitFrequency, computePairFrequency } from "./frequency";
import {
  chiSquareHomogeneity,
  type HomogeneityResult,
} from "./stats";
import type { CountEntry, DrawNumbers } from "./types";

export interface ComparisonGroup {
  lotterySlug: string;
  nameTh: string;
  drawCount: number;
  numberCount: number;
  digitEntries: CountEntry[];
  pairEntries: CountEntry[];
}

export interface ComparisonResult {
  prizeSlug: string;
  digitCount: number;
  groups: ComparisonGroup[];
  digitDifference: Array<{
    value: string;
    relativeA: number;
    relativeB: number;
    differencePoints: number;
  }>;
  chiSquare: HomogeneityResult;
  warning: string | null;
}

export interface ComparisonInput {
  lotterySlug: string;
  nameTh: string;
  draws: DrawNumbers[];
}

/**
 * Compares two lotteries using relative frequencies, which are comparable even
 * when the number of draws differs. The chi-square test is reported as
 * descriptive evidence, not as proof of a predictive relationship.
 */
export function compareLotteries(
  prizeSlug: string,
  digitCount: number,
  groups: ComparisonInput[],
): ComparisonResult {
  const enriched: ComparisonGroup[] = groups.map((group) => {
    const digit = computeDigitFrequency(group.draws, digitCount);
    const pair = computePairFrequency(group.draws);
    return {
      lotterySlug: group.lotterySlug,
      nameTh: group.nameTh,
      drawCount: group.draws.length,
      numberCount: digit.distinctObservations,
      digitEntries: digit.entries,
      pairEntries: pair.entries,
    };
  });

  const first = enriched[0];
  const second = enriched[1];

  const digitDifference =
    first && second
      ? first.digitEntries.map((entry, index) => {
          const other = second.digitEntries[index];
          return {
            value: entry.value,
            relativeA: entry.relative,
            relativeB: other?.relative ?? 0,
            differencePoints: (entry.relative - (other?.relative ?? 0)) * 100,
          };
        })
      : [];

  const chiSquare = chiSquareHomogeneity(
    enriched.map((group) => group.digitEntries.map((entry) => entry.count)),
  );

  const warnings: string[] = [];
  if (enriched.some((group) => group.drawCount < 30)) {
    warnings.push("มีชุดข้อมูลอย่างน้อยหนึ่งชุดที่มีจำนวนงวดต่ำกว่า 30 งวด");
  }
  if (chiSquare.warning) warnings.push(chiSquare.warning);
  warnings.push(
    "การเปรียบเทียบนี้ใช้สัดส่วนสัมพัทธ์เพื่อชดเชยจำนวนงวดที่ต่างกัน ไม่ได้บ่งชี้ว่าเลขใดมีโอกาสออกรางวัลมากกว่า",
  );

  return {
    prizeSlug,
    digitCount,
    groups: enriched,
    digitDifference,
    chiSquare,
    warning: warnings.join(" "),
  };
}
