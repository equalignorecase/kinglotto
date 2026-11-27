import type { NextRequest } from "next/server";
import { apiError, apiOk, zodDetails } from "@/lib/api/response";
import {
  clientKey,
  rateLimit,
  rateLimitHeaders,
} from "@/lib/api/rate-limit";
import { generateBodySchema } from "@/lib/api/schemas";
import {
  generateNumbers,
  GeneratorValidationError,
  type GeneratorDigitCount,
} from "@/lib/analytics";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const limitResult = rateLimit(clientKey(request, "generate"), 30, 60_000);
  if (!limitResult.allowed) {
    return apiError(
      "rate_limited",
      "เรียกใช้งานบ่อยเกินไป กรุณาลองใหม่ภายหลัง",
      429,
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("invalid_json", "รูปแบบ JSON ไม่ถูกต้อง", 400);
  }

  const parsed = generateBodySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "invalid_body",
      "พารามิเตอร์ไม่ถูกต้อง",
      400,
      zodDetails(parsed.error),
    );
  }

  const input = parsed.data;

  try {
    const result = generateNumbers({
      digitCount: input.digitCount as GeneratorDigitCount,
      count: input.count,
      parity: input.parity,
      repeat: input.repeat,
      includeDigits: input.includeDigits,
      excludeDigits: input.excludeDigits,
      minSum: input.minSum,
      maxSum: input.maxSum,
    });

    const response = apiOk({ ...result });
    response.headers.set("Cache-Control", "no-store");
    for (const [key, value] of Object.entries(rateLimitHeaders(limitResult))) {
      response.headers.set(key, String(value));
    }
    return response;
  } catch (error) {
    if (error instanceof GeneratorValidationError) {
      return apiError("generator_invalid", error.message, 422);
    }
    console.error("[api/generate] failed", error);
    return apiError("internal_error", "ไม่สามารถสร้างชุดตัวเลขได้", 500);
  }
}
