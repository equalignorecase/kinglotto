import type { Metadata } from "next";
import { Activity, Flame, Snowflake, TimerOff } from "lucide-react";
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
  computeHotCold,
  rollingWindow,
  type HotColdEntry,
  type HotColdMode,
} from "@/lib/analytics";
import {
  parseEnumParam,
  parseLotteryParam,
  parsePrizeParam,
  parseWindowParam,
  windowLabel,
} from "@/lib/filters";
import { getPrize } from "@/lib/lotteries";
import { formatNumber, formatPercent, formatThaiDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "เลขร้อน / เลขเย็น",
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function EntryTable({
  entries,
  emptyMessage,
}: {
  entries: HotColdEntry[];
  emptyMessage: string;
}) {
  if (entries.length === 0) {
    return <p className="py-6 text-center text-xs text-muted-foreground">{emptyMessage}</p>;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-10">#</TableHead>
          <TableHead>เลข</TableHead>
          <TableHead className="text-right">จำนวน</TableHead>
          <TableHead className="text-right">สัดส่วน</TableHead>
          <TableHead className="text-right">ล่าสุด</TableHead>
          <TableHead className="text-right">ห่างไป</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map((entry, index) => (
          <TableRow key={entry.value}>
            <TableCell className="text-[10px] text-muted-foreground">
              {index + 1}
            </TableCell>
            <TableCell>
              <span className="tnum rounded border bg-muted/40 px-2 py-1 text-xs font-semibold">
                {entry.value}
              </span>
            </TableCell>
            <TableCell className="tnum text-right">{formatNumber(entry.count)}</TableCell>
            <TableCell className="tnum text-right">
              {formatPercent(entry.relative)}
            </TableCell>
            <TableCell className="text-right text-[11px] text-muted-foreground">
              {entry.lastSeenDate ? formatThaiDate(entry.lastSeenDate) : "—"}
            </TableCell>
            <TableCell className="tnum text-right text-[11px] text-muted-foreground">
              {entry.drawsSince == null ? "—" : `${entry.drawsSince} งวด`}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export default async function HotColdPage({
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

  const allowedModes: HotColdMode[] =
    digitCount <= 4 ? ["digit", "pair", "number"] : ["digit", "pair"];
  const requestedMode = parseEnumParam<HotColdMode>(
    first(params.mode),
    allowedModes,
    "digit",
  );
  const mode = allowedModes.includes(requestedMode) ? requestedMode : "digit";

  const result = await loadData(() =>
    getPrizeSeries(lotterySlug, prizeSlug),
  );

  const draws = result.ok ? rollingWindow(result.data, window) : [];
  const hotCold =
    draws.length > 0
      ? computeHotCold(draws, digitCount, { mode, limit: 10 })
      : null;

  const modeOptions = [
    { value: "digit", label: "หลัก 0–9" },
    { value: "pair", label: "คู่ 00–99" },
    ...(digitCount <= 4 ? [{ value: "number", label: "เลขทั้งชุด" }] : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Hot & Cold"
        title="เลขร้อน / เลขเย็น"
        description="จัดอันดับค่าที่พบมากและน้อยจากข้อมูลย้อนหลัง รวมค่าที่ไม่เคยปรากฏในช่วงที่เลือก ความถี่ในอดีตไม่ใช่ความน่าจะเป็นในอนาคต"
      />

      <FilterBar
        lottery={lotterySlug}
        prize={prizeSlug}
        windowValue={window ? String(window) : "all"}
        showWindow
        showMode
        mode={mode}
        modeOptions={modeOptions}
      />

      {!result.ok ? (
        <SetupNotice reason={result.reason} message={result.message} />
      ) : !hotCold ? (
        <EmptyState
          icon={<Activity className="size-5" />}
          title="ยังไม่มีข้อมูลสำหรับจัดอันดับ"
          description="ซิงก์หรือนำเข้าผลรางวัลก่อน แล้วกลับมาดูเลขร้อนและเลขเย็นอีกครั้ง"
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="งวดที่วิเคราะห์"
              value={formatNumber(draws.length)}
              hint={windowLabel(window)}
              icon={<Activity />}
            />
            <StatCard
              label="จำนวนค่าที่เป็นไปได้"
              value={formatNumber(hotCold.universeSize)}
              hint={
                mode === "digit"
                  ? "หลัก 0–9"
                  : mode === "pair"
                    ? "คู่ 00–99"
                    : `เลข ${digitCount} หลัก`
              }
              icon={<Flame />}
            />
            <StatCard
              label="ค่าที่ไม่เคยปรากฏ"
              value={formatNumber(hotCold.neverAppeared.length)}
              hint="ภายในช่วงข้อมูลที่เลือก"
              icon={<TimerOff />}
            />
            <StatCard
              label="ประเภทรางวัล"
              value={prize?.nameTh ?? "—"}
              hint={`${digitCount} หลัก`}
              icon={<Snowflake />}
            />
          </div>

          {digitCount > 4 ? (
            <Alert variant="muted">
              <AlertDescription>
                รางวัลนี้มี {digitCount} หลัก จำนวนชุดที่เป็นไปได้ทั้งหมด 1,000,000 ชุด
                จึงจำกัดการจัดอันดับเลขทั้งชุดไว้ไม่เกิน 4 หลัก เพื่อไม่ให้ตารางมีขนาดใหญ่เกินไป
                การวิเคราะห์หลักและคู่เลขยังใช้ได้ตามปกติ
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
                <div className="space-y-1">
                  <CardTitle className="flex items-center gap-2">
                    <Flame className="size-4" /> เลขร้อน 10 อันดับ
                  </CardTitle>
                  <CardDescription>ค่าที่พบมากที่สุดในชุดข้อมูล</CardDescription>
                </div>
                <Badge variant="default">สูงสุด</Badge>
              </CardHeader>
              <CardContent>
                <EntryTable
                  entries={hotCold.hot}
                  emptyMessage="ยังไม่มีค่าที่ปรากฏในชุดข้อมูลนี้"
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
                <div className="space-y-1">
                  <CardTitle className="flex items-center gap-2">
                    <Snowflake className="size-4" /> เลขเย็น 10 อันดับ
                  </CardTitle>
                  <CardDescription>
                    ค่าที่พบน้อยที่สุด โดยยังไม่รวมค่าที่ไม่เคยปรากฏ
                  </CardDescription>
                </div>
                <Badge variant="outline">ต่ำสุด</Badge>
              </CardHeader>
              <CardContent>
                <EntryTable
                  entries={hotCold.cold}
                  emptyMessage="ยังไม่มีข้อมูลเพียงพอ"
                />
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
              <div className="space-y-1">
                <CardTitle className="flex items-center gap-2">
                  <TimerOff className="size-4" /> ค่าที่ไม่เคยปรากฏในช่วงนี้
                </CardTitle>
                <CardDescription>
                  {formatNumber(hotCold.neverAppeared.length)} ค่า จากทั้งหมด{" "}
                  {formatNumber(hotCold.universeSize)} ค่า
                </CardDescription>
              </div>
              <Badge variant="muted">{windowLabel(window)}</Badge>
            </CardHeader>
            <CardContent>
              {hotCold.neverAppeared.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  ทุกค่าที่เป็นไปได้เคยปรากฏอย่างน้อยหนึ่งครั้งในช่วงข้อมูลนี้
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap gap-1.5">
                    {hotCold.neverAppeared.slice(0, 80).map((entry) => (
                      <span
                        key={entry.value}
                        className="tnum rounded border bg-muted/40 px-2 py-1 text-[11px]"
                      >
                        {entry.value}
                      </span>
                    ))}
                  </div>
                  {hotCold.neverAppeared.length > 80 ? (
                    <p className="mt-3 text-[11px] text-muted-foreground">
                      และอีก {formatNumber(hotCold.neverAppeared.length - 80)} ค่า
                    </p>
                  ) : null}
                </>
              )}
              <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                {hotCold.warning}
              </p>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
