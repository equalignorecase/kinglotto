import { randomInt } from "node:crypto";

export type GeneratorDigitCount = 2 | 3 | 4 | 6;
export type GeneratorParity = "any" | "even" | "odd";
export type GeneratorRepeat = "any" | "unique" | "has-repeat";

export interface GeneratorParams {
  digitCount: GeneratorDigitCount;
  count: number;
  parity: GeneratorParity;
  repeat: GeneratorRepeat;
  includeDigits: string[];
  excludeDigits: string[];
  minSum: number | null;
  maxSum: number | null;
}

export interface GeneratorResult {
  numbers: string[];
  candidateSpace: number;
  requestedCount: number;
  params: GeneratorParams;
  warnings: string[];
}

export class GeneratorValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GeneratorValidationError";
  }
}

const ALLOWED_DIGIT_COUNTS: GeneratorDigitCount[] = [2, 3, 4, 6];
const MAX_COUNT = 20;

export function normalizeGeneratorParams(
  input: Partial<GeneratorParams>,
): GeneratorParams {
  const digitCount = ALLOWED_DIGIT_COUNTS.includes(
    input.digitCount as GeneratorDigitCount,
  )
    ? (input.digitCount as GeneratorDigitCount)
    : 2;

  const cleanDigits = (values: string[] | undefined): string[] =>
    [...new Set((values ?? []).filter((value) => /^\d$/.test(value)))].sort();

  return {
    digitCount,
    count: input.count ?? 5,
    parity: input.parity ?? "any",
    repeat: input.repeat ?? "any",
    includeDigits: cleanDigits(input.includeDigits),
    excludeDigits: cleanDigits(input.excludeDigits),
    minSum: input.minSum ?? null,
    maxSum: input.maxSum ?? null,
  };
}

export function validateGeneratorParams(params: GeneratorParams): string[] {
  const errors: string[] = [];

  if (!ALLOWED_DIGIT_COUNTS.includes(params.digitCount)) {
    errors.push("จำนวนหลักต้องเป็น 2, 3, 4 หรือ 6");
  }
  if (!Number.isInteger(params.count) || params.count < 1) {
    errors.push("จำนวนชุดต้องเป็นจำนวนเต็มอย่างน้อย 1");
  }
  if (params.count > MAX_COUNT) {
    errors.push(`จำนวนชุดต้องไม่เกิน ${MAX_COUNT}`);
  }
  if (!["any", "even", "odd"].includes(params.parity)) {
    errors.push("เงื่อนไขคู่/คี่ไม่ถูกต้อง");
  }
  if (!["any", "unique", "has-repeat"].includes(params.repeat)) {
    errors.push("เงื่อนไขเลขซ้ำไม่ถูกต้อง");
  }

  const overlap = params.includeDigits.filter((digit) =>
    params.excludeDigits.includes(digit),
  );
  if (overlap.length > 0) {
    errors.push(`ตัวเลข ${overlap.join(", ")} อยู่ทั้งใน Include และ Exclude`);
  }

  const maxDigitSum = 9 * params.digitCount;
  if (
    params.minSum != null &&
    (!Number.isInteger(params.minSum) ||
      params.minSum < 0 ||
      params.minSum > maxDigitSum)
  ) {
    errors.push(`ผลรวมต่ำสุดต้องอยู่ระหว่าง 0 ถึง ${maxDigitSum}`);
  }
  if (
    params.maxSum != null &&
    (!Number.isInteger(params.maxSum) ||
      params.maxSum < 0 ||
      params.maxSum > maxDigitSum)
  ) {
    errors.push(`ผลรวมสูงสุดต้องอยู่ระหว่าง 0 ถึง ${maxDigitSum}`);
  }
  if (
    params.minSum != null &&
    params.maxSum != null &&
    params.minSum > params.maxSum
  ) {
    errors.push("ผลรวมต่ำสุดต้องไม่มากกว่าผลรวมสูงสุด");
  }

  if (params.includeDigits.length > params.digitCount) {
    errors.push(
      `Include Digits มี ${params.includeDigits.length} ตัว แต่จำนวนหลักมีเพียง ${params.digitCount}`,
    );
  }

  return errors;
}

function digitSum(value: string): number {
  return [...value].reduce((sum, digit) => sum + Number(digit), 0);
}

function matches(
  value: string,
  params: GeneratorParams,
): boolean {
  if (params.includeDigits.some((digit) => !value.includes(digit))) {
    return false;
  }
  if (params.excludeDigits.some((digit) => value.includes(digit))) {
    return false;
  }

  const lastDigit = Number(value[value.length - 1]);
  if (params.parity === "even" && lastDigit % 2 !== 0) return false;
  if (params.parity === "odd" && lastDigit % 2 === 0) return false;

  if (params.repeat === "unique") {
    if (new Set(value).size !== value.length) return false;
  }
  if (params.repeat === "has-repeat") {
    if (new Set(value).size === value.length) return false;
  }

  const sum = digitSum(value);
  if (params.minSum != null && sum < params.minSum) return false;
  if (params.maxSum != null && sum > params.maxSum) return false;

  return true;
}

/**
 * Generates unique sets uniformly from the filtered candidate space using
 * reservoir sampling, then shuffles the result. No statistical score or
 * prediction is attached to the output.
 */
export function generateNumbers(
  input: Partial<GeneratorParams>,
): GeneratorResult {
  const params = normalizeGeneratorParams(input);
  const errors = validateGeneratorParams(params);
  if (errors.length > 0) {
    throw new GeneratorValidationError(errors.join("; "));
  }

  const universe = 10 ** params.digitCount;
  const reservoir: string[] = [];
  let candidateSpace = 0;

  for (let value = 0; value < universe; value += 1) {
    const candidate = String(value).padStart(params.digitCount, "0");
    if (!matches(candidate, params)) continue;

    candidateSpace += 1;
    if (reservoir.length < params.count) {
      reservoir.push(candidate);
    } else {
      const index = randomInt(0, candidateSpace);
      if (index < params.count) {
        reservoir[index] = candidate;
      }
    }
  }

  if (candidateSpace === 0) {
    throw new GeneratorValidationError(
      "ไม่พบชุดตัวเลขที่ตรงกับเงื่อนไขทั้งหมด กรุณาลดเงื่อนไขลง",
    );
  }
  if (candidateSpace < params.count) {
    throw new GeneratorValidationError(
      `เงื่อนไขเหลือชุดที่เป็นไปได้เพียง ${candidateSpace} ชุด แต่ขอ ${params.count} ชุด`,
    );
  }

  for (let index = reservoir.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(0, index + 1);
    const current = reservoir[index];
    const other = reservoir[swapIndex];
    if (current != null && other != null) {
      reservoir[index] = other;
      reservoir[swapIndex] = current;
    }
  }

  return {
    numbers: reservoir,
    candidateSpace,
    requestedCount: params.count,
    params,
    warnings: [
      "ชุดตัวเลขนี้สร้างแบบสุ่มสม่ำเสมอภายในเงื่อนไขที่กำหนด ไม่ได้เพิ่มโอกาสถูกรางวัล",
      "ผลรางวัลในอนาคตเป็นเหตุการณ์สุ่มและไม่สามารถรับประกันได้",
    ],
  };
}

export const GENERATOR_LIMITS = {
  maxCount: MAX_COUNT,
  allowedDigitCounts: ALLOWED_DIGIT_COUNTS,
} as const;
