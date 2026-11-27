import type { Metadata } from "next";
import { BarChart3, Grid3X3, Hash, Layers } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { FilterBar } from "@/components/filter-bar";
import { StatCard } from "@/components/stat-card";
import { DigitBarChart } from "@/components/charts/digit-bar-chart";
import { PairHeatmap, PositionHeatmap } from "@/components/charts/heatmaps";
import { InfoTooltip } from "@/components/info-tooltip";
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
  chiSquareUniform,
  computeDigitFrequency,
  computeNumberFrequency,
  computePairFrequency,
  rollingWindow,
} from "@/lib/analytics";
import {
  parseLotteryParam,
  parsePrizeParam,
  parseWindowParam,
  windowLabel,
} from "@/lib/filters";
import { getPrize } from "@/lib/lotteries";
import { formatNumber, formatPercent } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ความถี่ตัวเลข",
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function FrequencyPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const lotterySlug = parseLotteryParam(first(params.lottery));
  const prizeSlug = parsePrizeParam(lotterySlug, first(params.prize));
  const window = parseWindowParam(first(params.window));
  const prize = getPrize(lotterySlug, prizeSlug);

  const result = await loadData(() =>
    getPrizeSeries(lotterySlug, prizeSlug),
  );

  const draws = result.ok ? rollingWindow(result.data, window) : [];
  const digitCount = prize?.digitCount ?? 2;
  const frequency = computeDigitFrequency(draws, digitCount);
  const pairs = computePairFrequency(draws);
  const numbers = computeNumberFrequency(draws, digitCount);
  const chi = chiSquareUniform(frequency.entries.map((entry) => entry.count));
  const pairIsSliding = digitCount > 2;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Frequency Analysis"
        title="ความถี่ตัวเลข"
        description="นับความถี่แบบสัมบูรณ์และสัมพัทธ์ของหลัก 0–9 และคู่เลข 00–99 พร้อมการกระจายรายตำแหน่ง ค่าทั้งหมดคำนวณจากงวดที่เลือกเท่านั้น"
      />

      <FilterBar
        lottery={lotterySlug}
        prize={prizeSlug}
        windowValue={window ? String(window) : "all"}
        showWindow
      />

      {!result.ok ? (
        <SetupNotice reason={result.reason} message={result.message} />
      ) : draws.length === 0 ? (
        <EmptyState
          icon={<BarChart3 className="size-5" />}
          title="ยังไม่มีข้อมูลสำหรับวิเคราะห์"
          description="ซิงก์หรือนำเข้าผลรางวัลก่อน แล้วกลับมาวิเคราะห์ความถี่อีกครั้ง"
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="งวดที่วิเคราะห์"
              value={formatNumber(draws.length)}
              hint={windowLabel(window)}
              icon={<Layers />}
            />
            <StatCard
              label="เลขที่นำมาวิเคราะห์"
              value={formatNumber(frequency.distinctObservations)}
              hint={`${prize?.nameTh ?? ""} · ${digitCount} หลัก`}
              icon={<Hash />}
            />
            <StatCard
              label="หลักทั้งหมด"
              value={formatNumber(frequency.totalObservations)}
              hint="ทุกตำแหน่งของทุกเลข"
              icon={<Grid3X3 />}
            />
            <StatCard
              label="Chi-square p-value"
              value={chi.pValue.toFixed(3)}
              hint={`χ² = ${chi.statistic.toFixed(2)} · df = ${chi.degreesOfFreedom}`}
              tooltip="ทดสอบว่าการกระจายตัวของหลัก 0–9 ต่างจากแบบสม่ำเสมอหรือไม่ ค่า p ต่ำกว่า 0.05 จึงถือว่ามีหลักฐานเชิงสถิติ"
              icon={<BarChart3 />}
            />
          </div>

          {draws.length < 30 ? (
            <Alert variant="muted">
              <AlertDescription>
                ขนาดตัวอย่างเพียง {draws.length} งวด ความถี่ที่เห็นอาจแกว่งมาก
                และยังไม่ควรสรุปเป็นรูปแบบถาวร
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="grid gap-4 xl:grid-cols-12">
            <Card className="xl:col-span-7">
              <CardHeader>
                <CardTitle className="flex items-center gap-1.5">
                  ความถี่หลัก 0–9
                  <InfoTooltip content="นับทุกหลักในทุกเลขของรางวัลที่เลือก เช่น เลข 3 ตัว 2 ชุด จะนับ 6 หลักต่องวด" />
                </CardTitle>
                <CardDescription>
                  {prize?.nameTh} · {draws.length} งวด
                </CardDescription>
              </CardHeader>
              <CardContent>
                <DigitBarChart data={frequency.entries} height={280} />
              </CardContent>
            </Card>

            <Card className="xl:col-span-5">
              <CardHeader>
                <CardTitle>ตารางความถี่หลัก</CardTitle>
                <CardDescription>
                  Absolute Frequency และ Relative Frequency
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>หลัก</TableHead>
                      <TableHead className="text-right">จำนวนครั้ง</TableHead>
                      <TableHead className="text-right">สัดส่วน</TableHead>
                      <TableHead className="text-right">เทียบ 10%</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {frequency.entries.map((entry) => (
                      <TableRow key={entry.value}>
                        <TableCell className="tnum font-medium">
                          {entry.value}
                        </TableCell>
                        <TableCell className="tnum text-right">
                          {formatNumber(entry.count)}
                        </TableCell>
                        <TableCell className="tnum text-right">
                          {formatPercent(entry.relative)}
                        </TableCell>
                        <TableCell className="tnum text-right text-muted-foreground">
                          {(entry.relative * 100 - 10 >= 0 ? "+" : "") +
                            (entry.relative * 100 - 10).toFixed(2)}
                          %
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card className="xl:col-span-7">
              <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
                <div className="space-y-1">
                  <CardTitle className="flex items-center gap-1.5">
                    Heatmap คู่เลข 00–99
                    <InfoTooltip
                      content={
                        pairIsSliding
                          ? "สำหรับเลขมากกว่า 2 หลัก จะนับคู่ที่อยู่ติดกันทุกตำแหน่ง เช่น 1234 นับ 12, 23, 34"
                          : "นับเลขท้าย 2 ตัวโดยตรง"
                      }
                    />
                  </CardTitle>
                  <CardDescription>
                    {pairIsSliding ? "นับคู่ที่อยู่ติดกันทุกตำแหน่ง" : "นับเลข 2 หลักโดยตรง"}
                  </CardDescription>
                </div>
                <Badge variant="muted">
                  {formatNumber(pairs.totalObservations)} ตัวอย่าง
                </Badge>
              </CardHeader>
              <CardContent>
                <PairHeatmap entries={pairs.entries} />
              </CardContent>
            </Card>

            <Card className="xl:col-span-5">
              <CardHeader>
                <CardTitle>ความถี่รายตำแหน่ง</CardTitle>
                <CardDescription>
                  กระจายของหลักในแต่ละตำแหน่งของเลข {digitCount} หลัก
                </CardDescription>
              </CardHeader>
              <CardContent>
                <PositionHeatmap
                  byPosition={frequency.byPosition}
                  digitCount={digitCount}
                />
              </CardContent>
            </Card>

            <Card className="xl:col-span-12">
              <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
                <div className="space-y-1">
                  <CardTitle>เลขที่พบมากที่สุด</CardTitle>
                  <CardDescription>
                    เรียงตามจำนวนครั้งที่พบในรางวัล {prize?.nameTh} · แสดง 15 อันดับแรก
                  </CardDescription>
                </div>
                <Badge variant="muted">
                  {formatNumber(numbers.entries.length)} ค่าที่เคยพบ
                </Badge>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {numbers.entries.slice(0, 15).map((entry, index) => (
                    <div
                      key={entry.value}
                      className="flex items-center gap-2 rounded-lg border bg-muted/25 px-3 py-2"
                    >
                      <span className="text-[10px] text-muted-foreground">
                        #{index + 1}
                      </span>
                      <span className="tnum text-sm font-semibold">
                        {entry.value}
                      </span>
                      <span className="tnum text-[11px] text-muted-foreground">
                        {formatNumber(entry.count)} ครั้ง
                      </span>
                    </div>
                  ))}
                </div>
                <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                  จำนวนค่าที่เป็นไปได้ทั้งหมด {formatNumber(numbers.universeSize)} ค่า
                  แต่มีเพียง {formatNumber(numbers.entries.length)} ค่าที่เคยปรากฏในช่วงนี้
                  การที่เลขหนึ่งออกบ่อยในอดีตไม่ได้เพิ่มความน่าจะเป็นในงวดถัดไป
                </p>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
