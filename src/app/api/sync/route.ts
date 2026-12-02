import type { NextRequest } from "next/server";
import { apiError, apiOk, zodDetails } from "@/lib/api/response";
import {
  clientKey,
  rateLimit,
  rateLimitHeaders,
} from "@/lib/api/rate-limit";
import {
  configuredSyncSecret,
  readBearerSecret,
  verifySecret,
} from "@/lib/api/auth";
import { syncBodySchema } from "@/lib/api/schemas";
import {
  acquireSyncLock,
  syncAllLotteries,
  syncLottery,
} from "@/lib/sync";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function handleSyncRequest(request: NextRequest, body: unknown) {
  const expected = configuredSyncSecret();
  if (!expected) {
    return apiError(
      "sync_disabled",
      "ยังไม่ได้ตั้งค่า SYNC_SECRET หรือ CRON_SECRET จึงปิดการซิงก์ผ่าน API",
      503,
    );
  }

  if (!verifySecret(readBearerSecret(request), expected)) {
    return apiError("unauthorized", "secret ไม่ถูกต้อง", 401);
  }

  const limitResult = rateLimit(clientKey(request, "sync"), 3, 60_000);
  if (!limitResult.allowed) {
    return apiError(
      "rate_limited",
      "เรียกซิงก์บ่อยเกินไป กรุณาลองใหม่ภายหลัง",
      429,
    );
  }

  const parsed = syncBodySchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "invalid_body",
      "พารามิเตอร์ไม่ถูกต้อง",
      400,
      zodDetails(parsed.error),
    );
  }

  const lock = await acquireSyncLock();
  if (!lock.acquired) {
    return apiError(
      "sync_in_progress",
      "มีการซิงก์หรือนำเข้าข้อมูลทำงานอยู่แล้ว",
      409,
    );
  }

  try {
    const { lottery, fillGaps } = parsed.data;
    const summaries = lottery
      ? [await syncLottery(lottery, { fillGaps })]
      : await syncAllLotteries({ fillGaps });

    const hasError = summaries.some((summary) => summary.status === "error");
    const response = apiOk(
      {
        summaries,
        status: hasError ? "partial" : "success",
      },
      { status: hasError ? 207 : 200 },
    );
    response.headers.set("Cache-Control", "no-store");
    for (const [key, value] of Object.entries(rateLimitHeaders(limitResult))) {
      response.headers.set(key, String(value));
    }
    return response;
  } catch (error) {
    console.error("[api/sync] failed", error);
    return apiError("internal_error", "การซิงก์ล้มเหลว", 500);
  } finally {
    await lock.release();
  }
}

/** Vercel Cron invokes GET with `Authorization: Bearer <CRON_SECRET>`. */
export async function GET(request: NextRequest) {
  const lottery = request.nextUrl.searchParams.get("lottery") ?? undefined;
  const fillGapsParam = request.nextUrl.searchParams.get("fillGaps");
  const fillGaps = fillGapsParam === "false" ? false : true;
  return handleSyncRequest(request, { lottery, fillGaps });
}

export async function POST(request: NextRequest) {
  let body: unknown = {};
  const raw = await request.text();
  if (raw.trim().length > 0) {
    try {
      body = JSON.parse(raw);
    } catch {
      return apiError("invalid_json", "รูปแบบ JSON ไม่ถูกต้อง", 400);
    }
  }
  return handleSyncRequest(request, body);
}
