import type { Metadata } from "next";
import { CalendarClock, TimerOff } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { FilterBar } from "@/components/filter-bar";
import { StatCard } from "@/components/stat-card";
import { Badge } from "@/components/ui/badge";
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
import { Alert, AlertDescription } from "@/components/ui/alert";
import { EmptyState, SetupNotice } from "@/components/states";
import { loadData } from "@/lib/page-data";
import { getPrizeSeries } from "@/lib/queries";
import {
  computeMissing,
  computeMissingNumbers,
  rollingWindow,
  type MissingEntry,
} from "@/lib/analytics";
import {
  parseEnumParam,
  parseLotteryParam,
  parsePrizeParam,
  parseWindowParam,
  windowLabel,
} from "@/lib/filters";
import { getPrize } from "@/lib/lotteries";
import { formatNumber, formatThaiDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "เลขที่หายไป",
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function MissingPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const lotterySlug = parseLotteryParam(first(params.lottery));
  const prizeSlug = parsePrizeParam(lotterySlug, first(params.prize));
  const window = parseWindowParam(first(params.window));
  const prize = getPrize(lotterySlug, prizeSlug);
  const digitCount = prize?.digitCount ?? 2;

  const allowedModes = ["digit", "pair", "number"] as const;
  const requestedMode = parseEnumParam(
    first(params.mode),
    allowedModes,
    "digit",
  );
  const mode =
    requestedMode === "number" && digitCount > 4 ? "digit" : requestedMode;

  const result = await loadData(() =>
    getPrizeSeries(lotterySlug, prizeSlug),
  );

  const draws = result.ok ? rollingWindow(result.data, window) : [];
  const missing =
    draws.length > 0
      ? mode === "number"
        ? computeMissingNumbers(draws, digitCount)
        : computeMissing(draws, digitCount, mode)
      : null;

  const neverAppeared =
    missing?.entries.filter((entry) => entry.neverAppeared) ?? [];
  const appeared = missing?.entries.filter((entry) => !entry.neverAppeared) ?? [];
  const longestGap = appeared.reduce(
    (max, entry) => Math.max(max, entry.drawsSince ?? 0),
    0,
  );

  const shown = missing?.entries.slice(0, 100) ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Missing Numbers"
        title="เลขที่หายไป"
        description="นับจำนวนงวดตั้งแต่ค่าหนึ่งปรากฏล่าสุด และแยกค่าที่ไม่เคยปรากฏในชุดข้อมูลออกอย่างชัดเจน"
      />

      <FilterBar
        lottery={lotterySlug}
        prize={prizeSlug}
        windowValue={window ? String(window) : "all"}
        showWindow
        showMode
        mode={mode}
        modeOptions={[
          { value: "digit", label: "หลัก 0–9" },
          { value: "pair", label: "คู่ 00–99" },
          ...(digitCount <= 4
            ? [{ value: "number", label: "เลขทั้งชุด" }]
            : []),
        ]}
      />

      {!result.ok ? (
        <SetupNotice reason={result.reason} message={result.message} />
      ) : !missing ? (
        <EmptyState
          icon={<TimerOff className="size-5" />}
          title="ยังไม่มีข้อมูลสำหรับคำนวณ"
          description="ซิงก์หรือนำเข้าผลรางวัลก่อน แล้วกลับมาดูเลขที่หายไปอีกครั้ง"
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="งวดที่วิเคราะห์"
              value={formatNumber(draws.length)}
              hint={windowLabel(window)}
              icon={<CalendarClock />}
            />
            <StatCard
              label="ค่าที่ไม่เคยปรากฏ"
              value={formatNumber(missing.neverAppearedCount)}
              hint={`จาก ${formatNumber(missing.universeSize)} ค่าที่เป็นไปได้`}
              icon={<TimerOff />}
            />
            <StatCard
              label="ห่างนานที่สุด"
              value={`${formatNumber(longestGap)} งวด`}
              hint="นับเฉพาะค่าที่เคยปรากฏแล้ว"
            />
            <StatCard
              label="ประเภทรางวัล"
              value={prize?.nameTh ?? "—"}
              hint={`${digitCount} หลัก · ${mode === "digit" ? "รายหลัก" : mode === "pair" ? "รายคู่" : "ทั้งชุด"}`}
            />
          </div>

          {draws.length < 30 ? (
            <Alert variant="muted">
              <AlertDescription>
                จำนวนงวดเพียง {draws.length} งวด ตัวเลข “ห่างไป” จึงยังไม่สะท้อนรูปแบบระยะยาว
              </AlertDescription>
            </Alert>
          ) : null}

          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
              <div className="space-y-1">
                <CardTitle>ค่าที่เคยปรากฏแล้ว</CardTitle>
                <CardDescription>
                  เรียงจากจำนวนงวดที่ห่างไปมากที่สุด · แสดง 100 รายการแรก
                </CardDescription>
              </div>
              <Badge variant="muted">{formatNumber(appeared.length)} ค่า</Badge>
            </CardHeader>
            <CardContent>
              {appeared.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  ยังไม่มีค่าที่เคยปรากฏในช่วงข้อมูลนี้
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>ค่า</TableHead>
                      <TableHead className="text-right">จำนวนครั้ง</TableHead>
                      <TableHead className="text-right">ปรากฏล่าสุด</TableHead>
                      <TableHead className="text-right">ห่างไป</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {shown
                      .filter((entry) => !entry.neverAppeared)
                      .map((entry) => (
                        <TableRow key={entry.value}>
                          <TableCell>
                            <span className="tnum rounded border bg-muted/40 px-2 py-1 text-xs font-semibold">
                              {entry.value}
                            </span>
                          </TableCell>
                          <TableCell className="tnum text-right">
                            {formatNumber(entry.count)}
                          </TableCell>
                          <TableCell className="text-right text-[11px] text-muted-foreground">
                            {entry.lastSeenDate
                              ? formatThaiDate(entry.lastSeenDate)
                              : "—"}
                          </TableCell>
                          <TableCell className="tnum text-right">
                            {entry.drawsSince ?? "—"} งวด
                          </TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
              <div className="space-y-1">
                <CardTitle>ค่าที่ไม่เคยปรากฏ</CardTitle>
                <CardDescription>
                  ค่าเหล่านี้ไม่เคยออกในชุดข้อมูลที่เลือก ไม่ได้หมายความว่ามีโอกาสออกมากกว่า
                </CardDescription>
              </div>
              <Badge variant="outline">{formatNumber(neverAppeared.length)} ค่า</Badge>
            </CardHeader>
            <CardContent>
              {neverAppeared.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  ทุกค่าที่เป็นไปได้เคยปรากฏอย่างน้อยหนึ่งครั้งในช่วงนี้
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {neverAppeared.slice(0, 120).map((entry: MissingEntry) => (
                    <span
                      key={entry.value}
                      className="tnum rounded border border-dashed bg-muted/30 px-2 py-1 text-[11px] text-muted-foreground"
                    >
                      {entry.value}
                    </span>
                  ))}
                  {neverAppeared.length > 120 ? (
                    <span className="text-[11px] text-muted-foreground">
                      และอีก {formatNumber(neverAppeared.length - 120)} ค่า
                    </span>
                  ) : null}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
