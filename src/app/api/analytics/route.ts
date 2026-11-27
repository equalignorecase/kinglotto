import type { NextRequest } from "next/server";
import { apiError, apiOk, zodDetails } from "@/lib/api/response";
import {
  clientKey,
  rateLimit,
  rateLimitHeaders,
} from "@/lib/api/rate-limit";
import {
  analyticsQuerySchema,
  searchParamsToObject,
} from "@/lib/api/schemas";
import { getPrize, getLottery } from "@/lib/lotteries";
import { getPrizeSeries } from "@/lib/queries";
import {
  analyzeCalendar,
  analyzePatterns,
  compareLotteries,
  computeDigitFrequency,
  computeHotCold,
  computeMissing,
  computeMissingNumbers,
  computeOddEven,
  rollingWindow,
  type HotColdMode,
} from "@/lib/analytics";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const limitResult = rateLimit(clientKey(request, "analytics"), 60, 60_000);
  if (!limitResult.allowed) {
    return apiError(
      "rate_limited",
      "เรียกใช้งานบ่อยเกินไป กรุณาลองใหม่ภายหลัง",
      429,
    );
  }

  const parsed = analyticsQuerySchema.safeParse(
    searchParamsToObject(request.nextUrl.searchParams),
  );
  if (!parsed.success) {
    return apiError(
      "invalid_query",
      "พารามิเตอร์ไม่ถูกต้อง",
      400,
      zodDetails(parsed.error),
    );
  }

  const query = parsed.data;
  const lottery = getLottery(query.lottery);
  if (!lottery) {
    return apiError("invalid_lottery", "ไม่พบประเภทหวยที่ระบุ", 400);
  }

  const prizeSlug =
    query.prize && lottery.prizes.some((prize) => prize.slug === query.prize)
      ? query.prize
      : lottery.defaultPrizeSlug;
  const prize = getPrize(query.lottery, prizeSlug);
  if (!prize) {
    return apiError("invalid_prize", "ไม่พบประเภทรางวัลที่ระบุ", 400);
  }

  const digitCount = prize.digitCount;
  const window = query.window === "all" ? null : query.window;

  try {
    if (query.type === "comparison") {
      const otherSlug =
        query.lottery === "thai-government" ? "lao-lottery" : "thai-government";
      const comparable = ["last-two-digit", "last-three-digit"];
      const comparisonPrize = comparable.includes(prizeSlug)
        ? prizeSlug
        : "last-two-digit";
      const [primary, secondary] = await Promise.all([
        getPrizeSeries(query.lottery, comparisonPrize),
        getPrizeSeries(otherSlug, comparisonPrize),
      ]);
      const result = compareLotteries(
        comparisonPrize,
        getPrize("thai-government", comparisonPrize)?.digitCount ?? 2,
        [
          {
            lotterySlug: query.lottery,
            nameTh: lottery.nameTh,
            draws: rollingWindow(primary, window),
          },
          {
            lotterySlug: otherSlug,
            nameTh: getLottery(otherSlug)?.nameTh ?? otherSlug,
            draws: rollingWindow(secondary, window),
          },
        ],
      );
      return withHeaders(
        apiOk({ type: query.type, lottery: query.lottery, result }, { cacheSeconds: 60 }),
        limitResult,
      );
    }

    const series = rollingWindow(
      await getPrizeSeries(query.lottery, prizeSlug),
      window,
    );

    let result: unknown;
    switch (query.type) {
      case "frequency":
        result = {
          draws: series.length,
          digits: computeDigitFrequency(series, digitCount),
        };
        break;
      case "hot-cold": {
        const allowed: HotColdMode[] =
          digitCount <= 4 ? ["digit", "pair", "number"] : ["digit", "pair"];
        const mode = query.mode && allowed.includes(query.mode)
          ? query.mode
          : "digit";
        result = computeHotCold(series, digitCount, { mode, limit: 10 });
        break;
      }
      case "missing": {
        const mode =
          query.mode === "number" && digitCount <= 4
            ? "number"
            : query.mode === "pair"
              ? "pair"
              : "digit";
        result =
          mode === "number"
            ? computeMissingNumbers(series, digitCount)
            : computeMissing(series, digitCount, mode);
        break;
      }
      case "odd-even":
        result = computeOddEven(series, digitCount);
        break;
      case "patterns":
        result = analyzePatterns(series);
        break;
      case "calendar":
        result = analyzeCalendar(series, digitCount);
        break;
      default:
        return apiError("invalid_type", "ไม่รู้จักประเภทการวิเคราะห์", 400);
    }

    return withHeaders(
      apiOk(
        {
          type: query.type,
          lottery: query.lottery,
          prize: prizeSlug,
          window: window ?? "all",
          draws: series.length,
          result,
        },
        { cacheSeconds: 60 },
      ),
      limitResult,
    );
  } catch (error) {
    console.error("[api/analytics] failed", error);
    return apiError("internal_error", "ไม่สามารถคำนวณสถิติได้", 500);
  }
}

function withHeaders(
  response: ReturnType<typeof apiOk>,
  limitResult: ReturnType<typeof rateLimit>,
) {
  for (const [key, value] of Object.entries(rateLimitHeaders(limitResult))) {
    response.headers.set(key, String(value));
  }
  return response;
}
