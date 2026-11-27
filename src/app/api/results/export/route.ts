import type { NextRequest } from "next/server";
import { apiError, zodDetails } from "@/lib/api/response";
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
import { toCsv } from "@/lib/utils";

export const dynamic = "force-dynamic";

const MAX_EXPORT_ROWS = 5_000;

export async function GET(request: NextRequest) {
  const limitResult = rateLimit(clientKey(request, "export"), 10, 60_000);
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

  try {
    const collected: Array<{
      drawDate: string;
      drawIdentifier: string;
      status: string;
      sourceName: string;
      lotterySlug: string;
      prizes: Array<{
        slug: string;
        nameTh: string;
        amount: string | null;
        numbers: string[];
      }>;
    }> = [];

    let page = 1;
    let totalPages = 1;

    do {
      const result = await listDraws({
        lotterySlug: query.lottery,
        prizeSlug: query.prize,
        from: query.from,
        to: query.to,
        search: query.search,
        page,
        pageSize: 100,
      });
      collected.push(...result.rows);
      totalPages = result.totalPages;
      page += 1;
    } while (page <= totalPages && collected.length < MAX_EXPORT_ROWS);

    const rows: Array<Array<string | number | null>> = [];
    for (const draw of collected) {
      for (const prize of draw.prizes) {
        rows.push([
          draw.lotterySlug,
          draw.drawDate,
          draw.drawIdentifier,
          draw.status,
          draw.sourceName,
          prize.slug,
          prize.nameTh,
          prize.amount,
          prize.numbers.join(" "),
        ]);
      }
    }

    const csv = toCsv(
      [
        "lottery",
        "draw_date",
        "draw_identifier",
        "status",
        "source",
        "prize_slug",
        "prize_name_th",
        "amount_baht",
        "numbers",
      ],
      rows,
    );

    const filename = `kinglotto-${query.lottery}-${query.from ?? "start"}-${query.to ?? "latest"}.csv`;

    const response = new Response(`\uFEFF${csv}`, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
        ...Object.fromEntries(
          Object.entries(rateLimitHeaders(limitResult)).map(([key, value]) => [
            key,
            String(value),
          ]),
        ),
      },
    });

    return response;
  } catch (error) {
    console.error("[api/results/export] failed", error);
    return apiError("internal_error", "ไม่สามารถส่งออกข้อมูลได้", 500);
  }
}
