import type { Metadata } from "next";
import { CalendarDays, CalendarRange, Layers, TrendingUp } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { FilterBar } from "@/components/filter-bar";
import { StatCard } from "@/components/stat-card";
import { CalendarBarChart } from "@/components/charts/calendar-bar-chart";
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
import { Alert, AlertDescription } from "@/components/ui/alert";import { EmptyState, SetupNotice } from "@/components/states";
import { loadData } from "@/lib/page-data";
import { getPrizeSeries } from "@/lib/queries";
import {
  analyzeCalendar,
  rollingWindow,
  type CalendarGroup,
} from "@/lib/analytics";
import {
  parseLotteryParam,
  parsePrizeParam,
  parseWindowParam,
  windowLabel,
} from "@/lib/filters";
import { getPrize } from "@/lib/lotteries";
import { formatNumber, formatPercent, formatThaiDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ปฏิทินผลรางวัล",
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function GroupTable({
  groups,
  unitLabel,
}: {
  groups: CalendarGroup[];
  unitLabel: string;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{unitLabel}</TableHead>
          <TableHead className="text-right">งวด</TableHead>
          <TableHead className="text-right">สัดส่วน</TableHead>
          <TableHead className="text-right">เลข</TableHead>
          <TableHead>หลักที่พบบ่อย</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {groups.map((group) => {
          const top = [...group.digitDistribution]
            .sort((a, b) => b.count - a.count)
            .slice(0, 3);
          return (
            <TableRow key={group.key}>
              <TableCell className="text-xs font-medium">{group.label}</TableCell>
              <TableCell className="tnum text-right">
                {formatNumber(group.drawCount)}
              </TableCell>
              <TableCell className="tnum text-right text-muted-foreground">
                {formatPercent(group.share, 1)}
              </TableCell>
              <TableCell className="tnum text-right text-muted-foreground">
                {formatNumber(group.numberCount)}
              </TableCell>
              <TableCell>
                <span className="flex flex-wrap gap-1">
                  {top.map((entry) => (
                    <span
                      key={entry.value}
                      className="tnum rounded border bg-muted/40 px-1.5 py-0.5 text-[10px]"
                      title={`${entry.count} ครั้ง · ${formatPercent(entry.relative, 1)}`}
                    >
                      {entry.value}
                      <span className="ml-1 text-muted-foreground">
                        {entry.count}
                      </span>
                    </span>
                  ))}
                </span>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

export default async function CalendarPage({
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

  const result = await loadData(() =>
    getPrizeSeries(lotterySlug, prizeSlug),
  );
  const draws = result.ok ? rollingWindow(result.data, window) : [];
  const calendar = draws.length > 0 ? analyzeCalendar(draws, digitCount) : null;

  const busiestWeekday = calendar
    ? [...calendar.byWeekday].sort((a, b) => b.drawCount - a.drawCount)[0]
    : undefined;
  const busiestMonth = calendar
    ? [...calendar.byMonth].sort((a, b) => b.drawCount - a.drawCount)[0]
    : undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Draw Calendar"
        title="ปฏิทินผลรางวัล"
        description="สรุปจำนวนงวดและลักษณะของหลักตามวันในสัปดาห์ เดือน และปี โดยอิงจากวันที่ออกรางวัลจริงในฐานข้อมูล ไม่ได้กำหนดตารางออกรางวัลล่วงหน้า"
      />

      <FilterBar
        lottery={lotterySlug}
        prize={prizeSlug}
        windowValue={window ? String(window) : "all"}
        showWindow
      />

      {!result.ok ? (
        <SetupNotice reason={result.reason} message={result.message} />
      ) : !calendar ? (
        <EmptyState
          icon={<CalendarDays className="size-5" />}
          title="ยังไม่มีข้อมูลสำหรับปฏิทิน"
          description="ซิงก์หรือนำเข้าผลรางวัลก่อน แล้วกลับมาดูปฏิทินการออกรางวัลอีกครั้ง"
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="งวดที่วิเคราะห์"
              value={formatNumber(calendar.totalDraws)}
              hint={windowLabel(window)}
              icon={<Layers />}
            />
            <StatCard
              label="ช่วงวันที่"
              value={
                calendar.range.from && calendar.range.to
                  ? `${calendar.range.from.slice(0, 4)}–${calendar.range.to.slice(0, 4)}`
                  : "—"
              }
              hint={
                calendar.range.from && calendar.range.to
                  ? `${formatThaiDate(calendar.range.from)} – ${formatThaiDate(calendar.range.to)}`
                  : "ยังไม่มีข้อมูล"
              }
              icon={<CalendarRange />}
            />
            <StatCard
              label="วันที่มีงวดมากที่สุด"
              value={busiestWeekday?.label ?? "—"}
              hint={
                busiestWeekday
                  ? `${formatNumber(busiestWeekday.drawCount)} งวด · ${formatPercent(busiestWeekday.share, 1)}`
                  : "—"
              }
              icon={<CalendarDays />}
            />
            <StatCard
              label="เดือนที่มีงวดมากที่สุด"
              value={busiestMonth?.label ?? "—"}
              hint={
                busiestMonth
                  ? `${formatNumber(busiestMonth.drawCount)} งวด · ${formatPercent(busiestMonth.share, 1)}`
                  : "—"
              }
              icon={<TrendingUp />}
            />
          </div>

          {calendar.warning.message ? (
            <Alert variant="muted">
              <AlertDescription>{calendar.warning.message}</AlertDescription>
            </Alert>
          ) : null}

          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
              <div className="space-y-1">
                <CardTitle>จำนวนงวดตามวันในสัปดาห์</CardTitle>
                <CardDescription>
                  {prize?.nameTh} · {calendar.totalDraws} งวด
                </CardDescription>
              </div>
              <Badge variant="muted">Asia/Bangkok</Badge>
            </CardHeader>
            <CardContent>
              <CalendarBarChart data={calendar.byWeekday} height={260} />
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                จำนวนงวดในแต่ละวันสะท้อนตารางออกรางวัลจริงของแต่ละประเภท
                ไม่ได้บ่งชี้ว่าวันใดมีโอกาสถูกรางวัลมากกว่า
              </p>
            </CardContent>
          </Card>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>สรุปรายเดือน</CardTitle>
                <CardDescription>
                  จำนวนงวดและหลักที่พบบ่อยในแต่ละเดือน (รวมทุกปี)
                </CardDescription>
              </CardHeader>
              <CardContent>
                <GroupTable groups={calendar.byMonth} unitLabel="เดือน" />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>สรุปรายปี</CardTitle>
                <CardDescription>
                  จำนวนงวดและหลักที่พบบ่อยในแต่ละปี (พ.ศ.)
                </CardDescription>
              </CardHeader>
              <CardContent>
                <GroupTable groups={calendar.byYear} unitLabel="ปี" />
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>สรุปรายวันในสัปดาห์</CardTitle>
              <CardDescription>
                ใช้เปรียบเทียบว่าวันใดมีข้อมูลมากพอสำหรับการวิเคราะห์
              </CardDescription>
            </CardHeader>
            <CardContent>
              <GroupTable groups={calendar.byWeekday} unitLabel="วัน" />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
