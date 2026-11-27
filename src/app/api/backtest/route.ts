import type { NextRequest } from "next/server";
import { apiError, apiOk, zodDetails } from "@/lib/api/response";
import {
  clientKey,
  rateLimit,
  rateLimitHeaders,
} from "@/lib/api/rate-limit";
import { backtestBodySchema } from "@/lib/api/schemas";
import { getLottery } from "@/lib/lotteries";
import { getPrizeSeries, saveBacktestRun } from "@/lib/queries";
import {
  BacktestValidationError,
  runBacktest,
} from "@/lib/analytics";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const limitResult = rateLimit(clientKey(request, "backtest"), 10, 60_000);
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

  const parsed = backtestBodySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "invalid_body",
      "พารามิเตอร์ไม่ถูกต้อง",
      400,
      zodDetails(parsed.error),
    );
  }

  const input = parsed.data;
  const lottery = getLottery(input.lottery);
  const prize = lottery?.prizes.find((entry) => entry.slug === input.prize);
  if (!lottery || !prize) {
    return apiError("invalid_prize", "ไม่พบประเภทรางวัลที่ระบุ", 400);
  }

  try {
    const series = await getPrizeSeries(input.lottery, input.prize);
    const result = runBacktest(series, {
      prizeSlug: input.prize,
      digitCount: prize.digitCount,
      trainingWindow: input.trainingWindow,
      evaluationDraws: input.evaluationDraws,
      selectionSize: input.selectionSize,
      strategy: input.strategy,
      seed: input.seed,
    });

    const savedId = await saveBacktestRun({
      lotterySlug: input.lottery,
      result,
    });

    const response = apiOk({
      savedId,
      result,
    });
    for (const [key, value] of Object.entries(rateLimitHeaders(limitResult))) {
      response.headers.set(key, String(value));
    }
    return response;
  } catch (error) {
    if (error instanceof BacktestValidationError) {
      return apiError("backtest_invalid", error.message, 422);
    }
    console.error("[api/backtest] failed", error);
    return apiError("internal_error", "ไม่สามารถทดสอบย้อนหลังได้", 500);
  }
}
