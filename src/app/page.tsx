import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CalendarRange,
  CheckCircle2,
  Database,
  Hash,
  Layers,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { LatestDrawCard } from "@/components/draw/latest-draw-card";
import { DigitBarChart } from "@/components/charts/digit-bar-chart";
import { OddEvenDonut } from "@/components/charts/odd-even-donut";
import { PairHeatmap } from "@/components/charts/heatmaps";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState, SetupNotice } from "@/components/states";
import { StatusBadge } from "@/components/status-badge";
import { InfoTooltip } from "@/components/info-tooltip";
import { loadData } from "@/lib/page-data";
import {
  getDatasetSummary,
  getLatestDraws,
  getPrizeSeries,
  getSyncLogs,
} from "@/lib/queries";
import {
  chiSquareUniform,
  computeDigitFrequency,
  computeOddEven,
  computePairFrequency,
} from "@/lib/analytics";
import { formatNumber, formatPercent, formatThaiDate, formatThaiDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "แดชบอร์ด",
};

export default async function OverviewPage() {
  const result = await loadData(async () => {
    const [latest, thaiSummary, laoSummary, thaiSeries, laoSeries, logs] =
      await Promise.all([
        getLatestDraws(),
        getDatasetSummary("thai-government"),
        getDatasetSummary("lao-lottery"),
        getPrizeSeries("thai-government", "last-two-digit", { latest: 50 }),
        getPrizeSeries("lao-lottery", "last-two-digit", { latest: 50 }),
        getSyncLogs(20),
      ]);
    return { latest, thaiSummary, laoSummary, thaiSeries, laoSeries, logs };
  });

  if (!result.ok) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Overview"
          title="แดชบอร์ดสถิติ"
          description="ภาพรวมผลรางวัลและสถิติจากข้อมูลจริงของสลากกินแบ่งรัฐบาลไทยและหวยลาวพัฒนา"
        />
        <SetupNotice reason={result.reason} message={result.message} />
      </div>
    );
  }

  const { latest, thaiSummary, laoSummary, thaiSeries, laoSeries, logs } =
    result.data;

  const totalDraws =
    (thaiSummary?.drawCount ?? 0) + (laoSummary?.drawCount ?? 0);

  if (totalDraws === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Overview"
          title="แดชบอร์ดสถิติ"
          description="ภาพรวมผลรางวัลและสถิติจากข้อมูลจริงของสลากกินแบ่งรัฐบาลไทยและหวยลาวพัฒนา"
        />
        <EmptyState
          title="ยังไม่มีผลรางวัลในฐานข้อมูล"
          description="ฐานข้อมูลเชื่อมต่อแล้วแต่ยังไม่มีข้อมูลผลรางวัล เริ่มต้นด้วยการซิงก์ผลล่าสุดหรือนำเข้าข้อมูลย้อนหลัง"
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild size="sm">
                <Link href="/data-health">
                  ไปที่หน้าสุขภาพข้อมูล <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href="/history">ดูคำแนะนำการนำเข้า</Link>
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  const combined = [...thaiSeries, ...laoSeries];
  const digitFrequency = computeDigitFrequency(combined, 2);
  const pairFrequency = computePairFrequency(combined);
  const oddEven = computeOddEven(combined, 2);
  const chi = chiSquareUniform(digitFrequency.entries.map((entry) => entry.count));

  const confirmed =
    (thaiSummary?.confirmedCount ?? 0) + (laoSummary?.confirmedCount ?? 0);
  const totalNumbers =
    (thaiSummary?.numberCount ?? 0) + (laoSummary?.numberCount ?? 0);

  const ranges = [thaiSummary?.from, laoSummary?.from].filter(
    (value): value is string => Boolean(value),
  );
  const rangeTo = [thaiSummary?.to, laoSummary?.to]
    .filter((value): value is string => Boolean(value))
    .sort()
    .at(-1);
  const rangeFrom = ranges.sort()[0];

  const latestByLottery = new Map(
    logs.map((log) => [log.lotterySlug, log]),
  );

  const distributionMessage =
    chi.pValue >= 0.05
      ? "ไม่พบหลักฐานเชิงสถิติว่าการกระจายตัวของหลัก 0–9 ต่างจากสม่ำเสมออย่างมีนัยสำคัญ"
      : "การกระจายตัวของหลัก 0–9 ต่างจากสม่ำเสมอในระดับหนึ่ง แต่ยังไม่บ่งชี้ถึงโอกาสออกรางวัลในอนาคต";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title="แดชบอร์ดสถิติ"
        description="ภาพรวมผลรางวัลและสถิติจากข้อมูลจริงของสลากกินแบ่งรัฐบาลไทยและหวยลาวพัฒนา ทุกค่าคำนวณจากข้อมูลย้อนหลังและไม่ใช่การพยากรณ์"
        actions={
          <Badge variant="outline" className="gap-1.5">
            <CheckCircle2 className="size-3.5" /> ข้อมูลจริงจาก API
          </Badge>
        }
      />

      <div className="grid gap-4 md:grid-cols-2">
        {latest.map((draw) => (
          <LatestDrawCard key={draw.id} draw={draw} />
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="งวดทั้งหมด (ไทย)"
          value={formatNumber(thaiSummary?.drawCount ?? 0)}
          hint={
            thaiSummary?.from
              ? `${formatThaiDate(thaiSummary.from)} – ${formatThaiDate(thaiSummary.to ?? "")}`
              : "ยังไม่มีข้อมูล"
          }
          icon={<Database />}
        />
        <StatCard
          label="งวดทั้งหมด (ลาว)"
          value={formatNumber(laoSummary?.drawCount ?? 0)}
          hint={
            laoSummary?.from
              ? `${formatThaiDate(laoSummary.from)} – ${formatThaiDate(laoSummary.to ?? "")}`
              : "ยังไม่มีข้อมูล"
          }
          icon={<Layers />}
        />
        <StatCard
          label="เลขที่จัดเก็บ"
          value={formatNumber(totalNumbers)}
          hint="นับเฉพาะเลขรางวัลทั้งหมดในทุกงวด"
          icon={<Hash />}
        />
        <StatCard
          label="ยืนยันจากแหล่งทางการ"
          value={totalDraws > 0 ? formatPercent(confirmed / totalDraws, 1) : "—"}
          hint={`${formatNumber(confirmed)} จาก ${formatNumber(totalDraws)} งวด`}
          tooltip="งวดที่ยืนยันจาก GLO จะถูกล็อกไม่ให้แหล่งข้อมูลสาธารณะเขียนทับโดยอัตโนมัติ"
          icon={<CheckCircle2 />}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <Card className="xl:col-span-8">
          <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-1.5">
                ความถี่หลัก 0–9
                <InfoTooltip content="นับทุกหลักของเลขท้าย 2 ตัว จาก 50 งวดล่าสุดของแต่ละประเภทหวย รวมกันเพื่อภาพรวมเท่านั้น" />
              </CardTitle>
              <CardDescription>
                เลขท้าย 2 ตัว · ไทย {thaiSeries.length} งวด + ลาว {laoSeries.length} งวด
              </CardDescription>
            </div>
            <Badge variant="muted">รวม 2 ประเภท</Badge>
          </CardHeader>
          <CardContent className="space-y-3">
            <DigitBarChart data={digitFrequency.entries} height={250} />
            <p className="text-xs leading-relaxed text-muted-foreground">
              {distributionMessage} (χ² = {chi.statistic.toFixed(2)}, df ={" "}
              {chi.degreesOfFreedom}, p = {chi.pValue.toFixed(3)})
            </p>
          </CardContent>
        </Card>

        <Card className="xl:col-span-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5">
              สัดส่วนคู่ / คี่
              <InfoTooltip content="นับจากหลักทุกตำแหน่งของเลขท้าย 2 ตัวในชุดข้อมูลเดียวกับกราฟความถี่" />
            </CardTitle>
            <CardDescription>
              {formatNumber(oddEven.totalDigits)} หลัก จาก{" "}
              {formatNumber(oddEven.totalNumbers)} เลข
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <OddEvenDonut
              even={oddEven.evenDigits}
              odd={oddEven.oddDigits}
              height={200}
            />
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg border bg-muted/25 p-2.5">
                <p className="text-muted-foreground">เลขคู่ (หลักหน่วย)</p>
                <p className="tnum mt-1 font-semibold">
                  {formatPercent(oddEven.evenNumberRate, 1)}
                </p>
              </div>
              <div className="rounded-lg border bg-muted/25 p-2.5">
                <p className="text-muted-foreground">เลขคี่ (หลักหน่วย)</p>
                <p className="tnum mt-1 font-semibold">
                  {formatPercent(oddEven.oddNumberRate, 1)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="xl:col-span-8">
          <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-1.5">
                Heatmap เลข 00–99
                <InfoTooltip content="ความเข้มของสีแทนจำนวนครั้งที่พบในชุดข้อมูล ตัวเลขในช่องคือจำนวนครั้งจริง" />
              </CardTitle>
              <CardDescription>
                ความถี่สัมพัทธ์และจำนวนครั้งของเลขท้าย 2 ตัว
              </CardDescription>
            </div>
            <Badge variant="muted">{formatNumber(pairFrequency.totalObservations)} ตัวอย่าง</Badge>
          </CardHeader>
          <CardContent>
            <PairHeatmap entries={pairFrequency.entries} />
          </CardContent>
        </Card>

        <div className="space-y-4 xl:col-span-4">
          <Card>
            <CardHeader>
              <CardTitle>สถานะข้อมูล</CardTitle>
              <CardDescription>เวลาอัปเดตล่าสุดและสถานะการซิงก์</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {(["thai-government", "lao-lottery"] as const).map((slug) => {
                const summary =
                  slug === "thai-government" ? thaiSummary : laoSummary;
                const log = latestByLottery.get(slug);
                return (
                  <div
                    key={slug}
                    className="space-y-1.5 rounded-lg border bg-muted/20 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium">
                        {slug === "thai-government" ? "หวยไทย" : "หวยลาว"}
                      </span>
                      <StatusBadge
                        status={
                          log
                            ? log.status
                            : summary && summary.drawCount > 0
                              ? "healthy"
                              : "empty"
                        }
                      />
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      อัปเดตล่าสุด:{" "}
                      {log
                        ? formatThaiDateTime(log.startedAt)
                        : summary?.lastFetchedAt
                          ? formatThaiDateTime(summary.lastFetchedAt)
                          : "—"}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {formatNumber(summary?.drawCount ?? 0)} งวด ·{" "}
                      {formatNumber(summary?.numberCount ?? 0)} เลข
                    </p>
                  </div>
                );
              })}
              <Button asChild variant="outline" size="sm" className="w-full">
                <Link href="/data-health">
                  ดูสุขภาพข้อมูล <ArrowRight className="size-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-1.5">
                ช่วงข้อมูล
                <InfoTooltip content="ช่วงวันที่ของข้อมูลที่จัดเก็บในฐานข้อมูลปัจจุบัน" />
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-muted-foreground">
              <p className="flex items-center gap-2">
                <CalendarRange className="size-3.5" />
                {rangeFrom && rangeTo
                  ? `${formatThaiDate(rangeFrom)} – ${formatThaiDate(rangeTo)}`
                  : "ยังไม่มีข้อมูล"}
              </p>
              <p className="flex items-center gap-2">
                <BarChart3 className="size-3.5" />
                วิเคราะห์จากเลขท้าย 2 ตัวล่าสุดประเภทละ 50 งวด
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
