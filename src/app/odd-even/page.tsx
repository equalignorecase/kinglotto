import type { Metadata } from "next";
import { CircleDot, Hash, Layers } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { FilterBar } from "@/components/filter-bar";
import { StatCard } from "@/components/stat-card";
import { OddEvenDonut } from "@/components/charts/odd-even-donut";
import { positionLabel } from "@/components/charts/heatmaps";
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
import { EmptyState, SetupNotice } from "@/components/states";
import { loadData } from "@/lib/page-data";
import { getPrizeSeries } from "@/lib/queries";
import {
  computeOddEven,
  formatParityPattern,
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
  title: "วิเคราะห์คู่ / คี่",
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function OddEvenPage({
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
  const oddEven =
    draws.length > 0 ? computeOddEven(draws, digitCount) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Odd & Even"
        title="วิเคราะห์คู่ / คี่"
        description="แยกสัดส่วนเลขคู่และเลขคี่ทั้งในระดับหลักและระดับเลข พร้อมรูปแบบการจัดเรียงคู่–คี่ในแต่ละตำแหน่ง"
      />

      <FilterBar
        lottery={lotterySlug}
        prize={prizeSlug}
        windowValue={window ? String(window) : "all"}
        showWindow
      />

      {!result.ok ? (
        <SetupNotice reason={result.reason} message={result.message} />
      ) : !oddEven ? (
        <EmptyState
          icon={<CircleDot className="size-5" />}
          title="ยังไม่มีข้อมูลสำหรับวิเคราะห์"
          description="ซิงก์หรือนำเข้าผลรางวัลก่อน แล้วกลับมาวิเคราะห์คู่–คี่อีกครั้ง"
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
              label="เลขคู่ (หลักหน่วย)"
              value={formatPercent(oddEven.evenNumberRate, 1)}
              hint={`${formatNumber(oddEven.evenNumbers)} จาก ${formatNumber(oddEven.totalNumbers)} เลข`}
              icon={<CircleDot />}
            />
            <StatCard
              label="หลักคู่"
              value={formatPercent(oddEven.evenDigitRate, 1)}
              hint={`${formatNumber(oddEven.evenDigits)} จาก ${formatNumber(oddEven.totalDigits)} หลัก`}
              icon={<Hash />}
            />
            <StatCard
              label="เลขคี่ (หลักหน่วย)"
              value={formatPercent(oddEven.oddNumberRate, 1)}
              hint={`${formatNumber(oddEven.oddNumbers)} จาก ${formatNumber(oddEven.totalNumbers)} เลข`}
              icon={<CircleDot />}
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-12">
            <Card className="xl:col-span-4">
              <CardHeader>
                <CardTitle className="flex items-center gap-1.5">
                  สัดส่วนหลักคู่ / คี่
                  <InfoTooltip content="นับทุกหลักทุกตำแหน่งของเลขในรางวัลที่เลือก" />
                </CardTitle>
                <CardDescription>
                  {formatNumber(oddEven.totalDigits)} หลัก
                </CardDescription>
              </CardHeader>
              <CardContent>
                <OddEvenDonut
                  even={oddEven.evenDigits}
                  odd={oddEven.oddDigits}
                  height={230}
                />
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg border bg-muted/25 p-2.5">
                    <p className="text-muted-foreground">หลักคู่</p>
                    <p className="tnum mt-1 font-semibold">
                      {formatPercent(oddEven.evenDigitRate, 1)}
                    </p>
                  </div>
                  <div className="rounded-lg border bg-muted/25 p-2.5">
                    <p className="text-muted-foreground">หลักคี่</p>
                    <p className="tnum mt-1 font-semibold">
                      {formatPercent(oddEven.oddDigitRate, 1)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="xl:col-span-4">
              <CardHeader>
                <CardTitle className="flex items-center gap-1.5">
                  สัดส่วนเลขคู่ / คี่
                  <InfoTooltip content="พิจารณาจากหลักสุดท้ายของเลข ซึ่งเป็นธรรมเนียมเดียวกับการตรวจเลข 2 ตัว" />
                </CardTitle>
                <CardDescription>
                  {formatNumber(oddEven.totalNumbers)} เลข
                </CardDescription>
              </CardHeader>
              <CardContent>
                <OddEvenDonut
                  even={oddEven.evenNumbers}
                  odd={oddEven.oddNumbers}
                  height={230}
                />
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg border bg-muted/25 p-2.5">
                    <p className="text-muted-foreground">เลขคู่</p>
                    <p className="tnum mt-1 font-semibold">
                      {formatPercent(oddEven.evenNumberRate, 1)}
                    </p>
                  </div>
                  <div className="rounded-lg border bg-muted/25 p-2.5">
                    <p className="text-muted-foreground">เลขคี่</p>
                    <p className="tnum mt-1 font-semibold">
                      {formatPercent(oddEven.oddNumberRate, 1)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="xl:col-span-4">
              <CardHeader>
                <CardTitle>รายตำแหน่ง</CardTitle>
                <CardDescription>จำนวนหลักคู่และคี่ในแต่ละตำแหน่ง</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>ตำแหน่ง</TableHead>
                      <TableHead className="text-right">คู่</TableHead>
                      <TableHead className="text-right">คี่</TableHead>
                      <TableHead className="text-right">สัดส่วนคู่</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {oddEven.byPosition.map((row) => (
                      <TableRow key={row.position}>
                        <TableCell className="text-xs">
                          {positionLabel(digitCount, row.position)}
                        </TableCell>
                        <TableCell className="tnum text-right">
                          {formatNumber(row.even)}
                        </TableCell>
                        <TableCell className="tnum text-right">
                          {formatNumber(row.odd)}
                        </TableCell>
                        <TableCell className="tnum text-right text-muted-foreground">
                          {formatPercent(
                            row.total > 0 ? row.even / row.total : 0,
                            1,
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                  <Badge variant="muted">
                    ทุกหลักคู่: {formatNumber(oddEven.allEvenDigits)}
                  </Badge>
                  <Badge variant="muted">
                    ทุกหลักคี่: {formatNumber(oddEven.allOddDigits)}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
              <div className="space-y-1">
                <CardTitle>รูปแบบการจัดเรียงคู่–คี่</CardTitle>
                <CardDescription>
                  รูปแบบเรียงตามตำแหน่งของเลข เช่น EOE = คู่–คี่–คู่ · แสดง 15 รูปแบบแรก
                </CardDescription>
              </div>
              <Badge variant="muted">{formatNumber(oddEven.patterns.length)} รูปแบบ</Badge>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>รูปแบบ</TableHead>
                    <TableHead>คำอ่าน</TableHead>
                    <TableHead className="text-right">จำนวน</TableHead>
                    <TableHead className="text-right">สัดส่วน</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {oddEven.patterns.slice(0, 15).map((pattern) => (
                    <TableRow key={pattern.value}>
                      <TableCell className="tnum font-medium">
                        {pattern.value}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatParityPattern(pattern.value)}
                      </TableCell>
                      <TableCell className="tnum text-right">
                        {formatNumber(pattern.count)}
                      </TableCell>
                      <TableCell className="tnum text-right">
                        {formatPercent(pattern.relative, 1)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
