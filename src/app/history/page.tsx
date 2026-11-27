import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Database, Filter, History } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { FilterBar } from "@/components/filter-bar";
import { ExportButton } from "@/components/export-button";
import { Pagination } from "@/components/pagination";
import { StatusBadge } from "@/components/status-badge";
import { NumberBoxes, NumberChips } from "@/components/draw/number-display";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState, SetupNotice } from "@/components/states";
import { loadData } from "@/lib/page-data";
import { listDraws, type DrawRecord } from "@/lib/queries";
import {
  parseDateParam,
  parseLotteryParam,
  parsePageParam,
  parsePrizeParam,
} from "@/lib/filters";
import { LOTTERIES } from "@/lib/lotteries";
import { formatThaiDate, formatThaiDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ผลย้อนหลัง",
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function queryString(params: SearchParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    const single = first(value);
    if (single) search.set(key, single);
  }
  return search.toString();
}

function DrawRow({ draw }: { draw: DrawRecord }) {
  const primarySlug =
    draw.lotterySlug === "thai-government" ? "first-prize" : "last-four-digit";
  const primary = draw.prizes.find((prize) => prize.slug === primarySlug);
  const lastTwo = draw.prizes.find((prize) => prize.slug === "last-two-digit");
  const threeDigit = draw.prizes.filter((prize) =>
    ["first-three-digit", "last-three-digit"].includes(prize.slug),
  );

  return (
    <TableRow>
      <TableCell>
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 text-xs font-medium">
            <CalendarDays className="size-3.5 text-muted-foreground" />
            {formatThaiDate(draw.drawDate)}
          </div>
          <p className="text-[10px] text-muted-foreground">
            {draw.drawIdentifier || "—"}
          </p>
        </div>
      </TableCell>
      <TableCell>
        {primary ? (
          <NumberBoxes value={primary.numbers[0] ?? ""} size="sm" />
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </TableCell>
      <TableCell>
        {lastTwo ? (
          <NumberChips numbers={lastTwo.numbers} />
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </TableCell>
      <TableCell>
        <div className="flex flex-col gap-1">
          {threeDigit.length > 0 ? (
            threeDigit.map((prize) => (
              <div key={prize.slug} className="flex items-center gap-2">
                <span className="w-20 text-[10px] text-muted-foreground">
                  {prize.nameTh}
                </span>
                <NumberChips numbers={prize.numbers} />
              </div>
            ))
          ) : (
            <span className="text-xs text-muted-foreground">—</span>
          )}
        </div>
      </TableCell>
      <TableCell>
        <div className="space-y-1">
          <StatusBadge status={draw.status} />
          <p className="text-[10px] text-muted-foreground">{draw.sourceName}</p>
        </div>
      </TableCell>
      <TableCell className="text-right text-[10px] text-muted-foreground">
        {formatThaiDateTime(draw.fetchedAt)}
      </TableCell>
    </TableRow>
  );
}

export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const lotterySlug = parseLotteryParam(first(params.lottery));
  const prizeSlug = parsePrizeParam(lotterySlug, first(params.prize));
  const from = parseDateParam(first(params.from));
  const to = parseDateParam(first(params.to));
  const search = first(params.search);
  const page = parsePageParam(first(params.page));

  const result = await loadData(() =>
    listDraws({
      lotterySlug,
      prizeSlug,
      from,
      to,
      search,
      page,
      pageSize: 20,
    }),
  );

  const lottery = LOTTERIES[lotterySlug];
  const currentQuery = queryString(params);
  const exportParams = new URLSearchParams();
  exportParams.set("lottery", lotterySlug);
  if (prizeSlug) exportParams.set("prize", prizeSlug);
  if (from) exportParams.set("from", from);
  if (to) exportParams.set("to", to);
  if (search) exportParams.set("search", search);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Historical Results"
        title="ผลย้อนหลัง"
        description="ค้นหาและกรองผลรางวัลจากฐานข้อมูล พร้อมส่งออกเป็น CSV ข้อมูลถูกเก็บเป็นข้อความเพื่อรักษาเลขศูนย์นำหน้า"
        actions={
          result.ok ? (
            <ExportButton href={`/api/results/export?${exportParams.toString()}`} />
          ) : null
        }
      />

      <FilterBar
        lottery={lotterySlug}
        prize={prizeSlug}
        showWindow={false}
        showDates
        showSearch
        search={search}
      />

      {!result.ok ? (
        <SetupNotice reason={result.reason} message={result.message} />
      ) : result.data.rows.length === 0 ? (
        <EmptyState
          icon={<History className="size-5" />}
          title="ไม่พบผลรางวัลตามเงื่อนไข"
          description={
            <div className="space-y-2">
              <p>
                ยังไม่มีข้อมูลที่ตรงกับตัวกรอง หรือฐานข้อมูลยังไม่มีผลรางวัล
                สำหรับประวัติย้อนหลังของหวยลาว Public API จำกัดเพียง 20 งวดต่อคำขอ
                จึงควรนำเข้าไฟล์ CSV/JSON ที่ตรวจสอบแล้ว
              </p>
              <p className="text-xs">
                ตัวอย่าง: <code className="rounded bg-muted px-1 py-0.5">pnpm data:import -- --lottery thai-government --from 2025-01-01 --to 2026-11-27</code>
              </p>
            </div>
          }
          action={
            <Button asChild size="sm" variant="outline">
              <Link href="/data-health">
                <Database className="size-4" /> ตรวจสอบสถานะข้อมูล
              </Link>
            </Button>
          }
        />
      ) : (
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-3 space-y-0">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2">
                <Filter className="size-4" />
                {lottery.shortNameTh}
                <Badge variant="muted">{lottery.prizes.find((p) => p.slug === prizeSlug)?.nameTh}</Badge>
              </CardTitle>
              <CardDescription>
                พบ {result.data.total.toLocaleString("th-TH")} งวด
                {search ? ` · ค้นหา “${search}”` : ""}
                {from || to
                  ? ` · ${from ? formatThaiDate(from) : "เริ่มต้น"} – ${to ? formatThaiDate(to) : "ล่าสุด"}`
                  : ""}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>งวดวันที่</TableHead>
                  <TableHead>
                    {lotterySlug === "thai-government" ? "รางวัลที่ 1" : "เลขท้าย 4 ตัว"}
                  </TableHead>
                  <TableHead>เลขท้าย 2 ตัว</TableHead>
                  <TableHead>เลข 3 ตัว</TableHead>
                  <TableHead>สถานะ / แหล่งข้อมูล</TableHead>
                  <TableHead className="text-right">ดึงข้อมูลเมื่อ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.data.rows.map((draw) => (
                  <DrawRow key={draw.id} draw={draw} />
                ))}
              </TableBody>
            </Table>

            <Pagination
              page={result.data.page}
              totalPages={result.data.totalPages}
              buildHref={(nextPage) => {
                const query = new URLSearchParams(currentQuery);
                if (nextPage <= 1) query.delete("page");
                else query.set("page", String(nextPage));
                const suffix = query.toString();
                return suffix ? `/history?${suffix}` : "/history";
              }}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
