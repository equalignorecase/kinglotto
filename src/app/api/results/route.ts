import type { NextRequest } from "next/server";
import { apiError, apiOk, zodDetails } from "@/lib/api/response";
import {
  clientKey,
  rateLimit,
  rateLimitHeaders,
} from "@/lib/api/rate-limit";
import {
  resultsQuerySchema,
  searchParamsToObject,
} from "@/lib/api/schemas";
import { listDraws } from "@/lib/queries";
import { getPrize } from "@/lib/lotteries";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const limitResult = rateLimit(clientKey(request, "results"), 60, 60_000);
  if (!limitResult.allowed) {
    return apiError(
      "rate_limited",
      "เรียกใช้งานบ่อยเกินไป กรุณาลองใหม่ภายหลัง",
      429,
    );
  }

  const parsed = resultsQuerySchema.safeParse(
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
  if (query.prize && !getPrize(query.lottery, query.prize)) {
    return apiError(
      "invalid_prize",
      `ไม่พบประเภทรางวัล "${query.prize}" สำหรับ ${query.lottery}`,
      400,
    );
  }
  if (query.from && query.to && query.from > query.to) {
    return apiError("invalid_range", "วันที่เริ่มต้นต้องไม่หลังวันที่สิ้นสุด", 400);
  }

  try {
    const result = await listDraws({
      lotterySlug: query.lottery,
      prizeSlug: query.prize,
      from: query.from,
      to: query.to,
      search: query.search,
      page: query.page,
      pageSize: query.pageSize,
    });

    const response = apiOk(
      {
        lottery: query.lottery,
        rows: result.rows,
        pagination: {
          page: result.page,
          pageSize: result.pageSize,
          total: result.total,
          totalPages: result.totalPages,
        },
      },
      { cacheSeconds: 60 },
    );
    for (const [key, value] of Object.entries(rateLimitHeaders(limitResult))) {
      response.headers.set(key, value);
    }
    return response;
  } catch (error) {
    console.error("[api/results] failed", error);
    return apiError("internal_error", "ไม่สามารถโหลดข้อมูลได้", 500);
  }
}
