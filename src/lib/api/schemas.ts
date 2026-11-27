import { z } from "zod";

export const lotterySlugSchema = z.enum(["thai-government", "lao-lottery"]);

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "ต้องเป็นวันที่รูปแบบ YYYY-MM-DD")
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, "วันที่ไม่ถูกต้อง");

export const resultsQuerySchema = z.object({
  lottery: lotterySlugSchema.default("thai-government"),
  prize: z.string().trim().max(64).optional(),
  from: isoDateSchema.optional(),
  to: isoDateSchema.optional(),
  search: z
    .string()
    .trim()
    .max(32)
    .regex(/^[0-9]*$/, "ค้นหาได้เฉพาะตัวเลข")
    .optional(),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const analyticsQuerySchema = z.object({
  type: z.enum([
    "frequency",
    "hot-cold",
    "missing",
    "odd-even",
    "patterns",
    "calendar",
    "comparison",
  ]),
  lottery: lotterySlugSchema.default("thai-government"),
  prize: z.string().trim().max(64).optional(),
  window: z
    .union([z.literal("all"), z.coerce.number().int().min(1).max(1000)])
    .default("all"),
  mode: z.enum(["digit", "pair", "number"]).optional(),
});

export const backtestBodySchema = z.object({
  lottery: lotterySlugSchema.default("thai-government"),
  prize: z.string().trim().min(1).max(64).default("last-two-digit"),
  trainingWindow: z.coerce.number().int().min(5).max(500).default(30),
  evaluationDraws: z.coerce.number().int().min(1).max(1000).nullable().default(null),
  selectionSize: z.coerce.number().int().min(1).max(100).default(5),
  strategy: z.enum(["hot", "cold", "random"]).default("hot"),
  seed: z.string().trim().min(1).max(64).default("kinglotto"),
});

export const generateBodySchema = z.object({
  digitCount: z.coerce
    .number()
    .int()
    .refine((value) => [2, 3, 4, 6].includes(value), "จำนวนหลักต้องเป็น 2, 3, 4 หรือ 6")
    .default(2),
  count: z.coerce.number().int().min(1).max(20).default(5),
  parity: z.enum(["any", "even", "odd"]).default("any"),
  repeat: z.enum(["any", "unique", "has-repeat"]).default("any"),
  includeDigits: z.array(z.string().regex(/^\d$/)).max(6).default([]),
  excludeDigits: z.array(z.string().regex(/^\d$/)).max(10).default([]),
  minSum: z.coerce.number().int().min(0).max(54).nullable().default(null),
  maxSum: z.coerce.number().int().min(0).max(54).nullable().default(null),
});

export const syncBodySchema = z.object({
  lottery: lotterySlugSchema.optional(),
  fillGaps: z.coerce.boolean().default(true),
});

export function searchParamsToObject(
  searchParams: URLSearchParams,
): Record<string, string> {
  const object: Record<string, string> = {};
  for (const [key, value] of searchParams.entries()) {
    if (value !== "") object[key] = value;
  }
  return object;
}
