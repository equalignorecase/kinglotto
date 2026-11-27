import type { CountEntry, DrawNumbers } from "./types";
import { mean, median, standardDeviation } from "./stats";

export interface PatternExample {
  value: string;
  drawDate: string;
}

export interface PatternSummary {
  count: number;
  rate: number;
  examples: PatternExample[];
}

export interface DigitSumSummary {
  entries: CountEntry[];
  min: number;
  max: number;
  mean: number;
  median: number;
  standardDeviation: number;
}

export interface PatternResult {
  totalDraws: number;
  totalNumbers: number;
  doubleNumbers: PatternSummary;
  repeatedDigits: PatternSummary;
  sequential: PatternSummary;
  palindromes: PatternSummary;
  reverseInDataset: PatternSummary;
  previousDrawRepeats: PatternSummary;
  digitSums: DigitSumSummary;
}

export const PATTERN_DEFINITIONS = {
  doubleNumbers:
    "เลขเบิ้ล — ทุกหลักเป็นตัวเลขเดียวกันทั้งหมด เช่น 11, 777, 0000",
  repeatedDigits:
    "เลขซ้ำ — มีตัวเลขอย่างน้อยหนึ่งตัวปรากฏซ้ำภายในเลขนั้น เช่น 122, 4545 (รวมเลขเบิ้ล)",
  sequential:
    "เลขเรียง — หลักที่อยู่ติดกันเรียงต่อกันแบบเพิ่มหรือลดทีละ 1 เช่น 123, 789, 4321 (ไม่วนรอบ 9→0)",
  palindromes:
    "เลขพาลินโดรม — อ่านจากหน้าไปหลังหรือหลังไปหน้าได้เลขเดียวกัน เช่น 121, 4554",
  reverseInDataset:
    "เลขกลับด้าน — เลขกลับหลัก (เช่น 123 → 321) ปรากฏในชุดข้อมูลเดียวกันในช่วงที่เลือก",
  previousDrawRepeats:
    "เลขซ้ำงวดก่อน — เลขนั้นปรากฏในงวดก่อนหน้าทันทีสำหรับรางวัลเดียวกัน",
} as const;

function summarize(
  occurrences: PatternExample[],
  totalNumbers: number,
  exampleLimit = 6,
): PatternSummary {
  return {
    count: occurrences.length,
    rate: totalNumbers > 0 ? occurrences.length / totalNumbers : 0,
    examples: occurrences.slice(0, exampleLimit),
  };
}

export function isDoubleNumber(value: string): boolean {
  return value.length > 1 && /^(\d)\1+$/.test(value);
}

export function hasRepeatedDigit(value: string): boolean {
  const seen = new Set<string>();
  for (const digit of value) {
    if (seen.has(digit)) return true;
    seen.add(digit);
  }
  return false;
}

export function isSequential(value: string): boolean {
  if (value.length < 2 || !/^\d+$/.test(value)) return false;
  let ascending = true;
  let descending = true;
  for (let index = 1; index < value.length; index += 1) {
    const previous = Number(value[index - 1]);
    const current = Number(value[index]);
    if (current - previous !== 1) ascending = false;
    if (previous - current !== 1) descending = false;
  }
  return ascending || descending;
}

export function isPalindrome(value: string): boolean {
  return value.length > 1 && value === [...value].reverse().join("");
}

export function reverseNumber(value: string): string {
  return [...value].reverse().join("");
}

export function digitSum(value: string): number {
  return [...value].reduce((sum, digit) => sum + Number(digit), 0);
}

export function analyzePatterns(draws: DrawNumbers[]): PatternResult {
  const doubles: PatternExample[] = [];
  const repeats: PatternExample[] = [];
  const sequentials: PatternExample[] = [];
  const palindromes: PatternExample[] = [];
  const reverses: PatternExample[] = [];
  const previousRepeats: PatternExample[] = [];

  let totalNumbers = 0;
  const sums: number[] = [];
  const sumCounts = new Map<number, number>();

  const allNumbers = new Set<string>();
  for (const draw of draws) {
    for (const number of draw.numbers) allNumbers.add(number);
  }

  draws.forEach((draw, drawIndex) => {
    const previousDraw = drawIndex > 0 ? draws[drawIndex - 1] : null;
    const previousSet = new Set(previousDraw?.numbers ?? []);

    for (const number of draw.numbers) {
      if (!/^\d+$/.test(number)) continue;
      totalNumbers += 1;
      const example = { value: number, drawDate: draw.drawDate };

      if (isDoubleNumber(number)) doubles.push(example);
      if (hasRepeatedDigit(number)) repeats.push(example);
      if (isSequential(number)) sequentials.push(example);
      if (isPalindrome(number)) palindromes.push(example);
      if (previousSet.has(number)) previousRepeats.push(example);

      const reversed = reverseNumber(number);
      if (
        reversed !== number &&
        reversed.length === number.length &&
        allNumbers.has(reversed)
      ) {
        reverses.push(example);
      }

      const sum = digitSum(number);
      sums.push(sum);
      sumCounts.set(sum, (sumCounts.get(sum) ?? 0) + 1);
    }
  });

  const sumEntries: CountEntry[] = [...sumCounts.entries()]
    .map(([value, count]) => ({
      value: String(value),
      count,
      relative: totalNumbers > 0 ? count / totalNumbers : 0,
    }))
    .sort((a, b) => Number(a.value) - Number(b.value));

  return {
    totalDraws: draws.length,
    totalNumbers,
    doubleNumbers: summarize(doubles, totalNumbers),
    repeatedDigits: summarize(repeats, totalNumbers),
    sequential: summarize(sequentials, totalNumbers),
    palindromes: summarize(palindromes, totalNumbers),
    reverseInDataset: summarize(reverses, totalNumbers),
    previousDrawRepeats: summarize(previousRepeats, totalNumbers),
    digitSums: {
      entries: sumEntries,
      min: sums.length > 0 ? Math.min(...sums) : 0,
      max: sums.length > 0 ? Math.max(...sums) : 0,
      mean: mean(sums),
      median: median(sums),
      standardDeviation: standardDeviation(sums),
    },
  };
}
