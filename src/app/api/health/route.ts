import type { NextRequest } from "next/server";
import { apiError, apiOk } from "@/lib/api/response";
import { clientKey, rateLimit } from "@/lib/api/rate-limit";
import { isDatabaseConfigured } from "@/db";
import {
  getDataHealth,
  getRecentBacktests,
  getSyncLogs,
  listDataSources,
} from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const limitResult = rateLimit(clientKey(request, "health"), 30, 60_000);
  if (!limitResult.allowed) {
    return apiError(
      "rate_limited",
      "เรียกใช้งานบ่อยเกินไป กรุณาลองใหม่ภายหลัง",
      429,
    );
  }

  if (!isDatabaseConfigured()) {
    return apiOk(
      {
        status: "unconfigured",
        database: false,
        message: "DATABASE_URL is not configured",
      },
      { status: 503 },
    );
  }

  try {
    const [health, sources, logs, backtests] = await Promise.all([
      getDataHealth(),
      listDataSources(),
      getSyncLogs(5),
      getRecentBacktests(5),
    ]);

    const response = apiOk(
      {
        status: health.some((entry) => entry.status === "error")
          ? "degraded"
          : health.some((entry) => entry.status === "empty")
            ? "empty"
            : "ok",
        database: true,
        checkedAt: new Date().toISOString(),
        lotteries: health,
        sources: sources.map((source) => ({
          slug: source.slug,
          name: source.name,
          kind: source.kind,
          attributionUrl: source.attributionUrl,
        })),
        lastSyncs: logs,
        recentBacktests: backtests.map((run) => ({
          id: run.id,
          createdAt: run.createdAt,
          lotterySlug: run.lotterySlug,
          strategy: run.strategy,
        })),
      },
      { cacheSeconds: 30 },
    );
    response.headers.set("X-RateLimit-Remaining", String(limitResult.remaining));
    return response;
  } catch (error) {
    console.error("[api/health] failed", error);
    return apiError("internal_error", "ไม่สามารถตรวจสอบสถานะระบบได้", 500);
  }
}
