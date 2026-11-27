import type { Metadata } from "next";
import { Fingerprint, Hash, Layers, Repeat2, RotateCcw } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { FilterBar } from "@/components/filter-bar";
import { StatCard } from "@/components/stat-card";
import { DigitSumChart } from "@/components/charts/digit-sum-chart";
import { InfoTooltip } from "@/components/info-tooltip";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState, SetupNotice } from "@/components/states";
import { loadData } from "@/lib/page-data";
import { getPrizeSeries } from "@/lib/queries";
import {
  analyzePatterns,
  PATTERN_DEFINITIONS,
  rollingWindow,
  type PatternSummary,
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
  title: "วิเคราะห์รูปแบบเลข",
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function PatternCard({
  title,
  definition,
  summary,
  icon,
}: {
  title: string;
  definition: string;
  summary: PatternSummary;
  icon?: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-1.5">
            {icon}
            {title}
            <InfoTooltip content={definition} />
          </CardTitle>
          <CardDescription className="line-clamp-2">{definition}</CardDescription>
        </div>
        <Badge variant="muted">{formatPercent(summary.rate, 1)}</Badge>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-end justify-between gap-2">
          <p className="tnum text-2xl font-semibold">{formatNumber(summary.count)}</p>
          <p className="text-[11px] text-muted-foreground">ครั้ง</p>
        </div>
        <div className="min-h-[26px]">
          {summary.examples.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {summary.examples.map((example) => (
                <span
                  key={`${example.value}-${example.drawDate}`}
                  className="tnum rounded border bg-muted/40 px-1.5 py-0.5 text-[10px]"
                  title={`งวด ${formatThaiDate(example.drawDate)}`}
                >
                  {example.value}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-muted-foreground">ไม่พบในชุดข้อมูลนี้</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default async function PatternsPage({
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
  const patterns = draws.length > 0 ? analyzePatterns(draws) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Pattern Analysis"
        title="วิเคราะห์รูปแบบเลข"
        description="ตรวจจับเลขเบิ้ล เลขซ้ำ เลขเรียง เลขพาลินโดรม เลขกลับด้าน เลขซ้ำงวดก่อน และการกระจายของผลรวมหลัก โดยใช้นิยามที่ระบุไว้ชัดเจน"
      />

      <FilterBar
        lottery={lotterySlug}
        prize={prizeSlug}
        windowValue={window ? String(window) : "all"}
        showWindow
      />

      {!result.ok ? (
        <SetupNotice reason={result.reason} message={result.message} />
      ) : !patterns ? (
        <EmptyState
          icon={<Fingerprint className="size-5" />}
          title="ยังไม่มีข้อมูลสำหรับตรวจจับรูปแบบ"
          description="ซิงก์หรือนำเข้าผลรางวัลก่อน แล้วกลับมาวิเคราะห์รูปแบบอีกครั้ง"
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="งวดที่วิเคราะห์"
              value={formatNumber(patterns.totalDraws)}
              hint={windowLabel(window)}
              icon={<Layers />}
            />
            <StatCard
              label="เลขที่ตรวจ"
              value={formatNumber(patterns.totalNumbers)}
              hint={`${prize?.nameTh ?? ""}`}
              icon={<Hash />}
            />
            <StatCard
              label="เลขซ้ำงวดก่อน"
              value={formatPercent(patterns.previousDrawRepeats.rate, 1)}
              hint={`${formatNumber(patterns.previousDrawRepeats.count)} ครั้ง`}
              icon={<Repeat2 />}
            />
            <StatCard
              label="ผลรวมหลักเฉลี่ย"
              value={patterns.digitSums.mean.toFixed(2)}
              hint={`SD = ${patterns.digitSums.standardDeviation.toFixed(2)}`}
              icon={<Fingerprint />}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <PatternCard
              title="เลขเบิ้ล"
              definition={PATTERN_DEFINITIONS.doubleNumbers}
              summary={patterns.doubleNumbers}
            />
            <PatternCard
              title="เลขซ้ำ"
              definition={PATTERN_DEFINITIONS.repeatedDigits}
              summary={patterns.repeatedDigits}
              icon={<Repeat2 className="size-4" />}
            />
            <PatternCard
              title="เลขเรียง"
              definition={PATTERN_DEFINITIONS.sequential}
              summary={patterns.sequential}
            />
            <PatternCard
              title="เลขพาลินโดรม"
              definition={PATTERN_DEFINITIONS.palindromes}
              summary={patterns.palindromes}
            />
            <PatternCard
              title="เลขกลับด้านในชุดข้อมูล"
              definition={PATTERN_DEFINITIONS.reverseInDataset}
              summary={patterns.reverseInDataset}
              icon={<RotateCcw className="size-4" />}
            />
            <PatternCard
              title="เลขซ้ำงวดก่อน"
              definition={PATTERN_DEFINITIONS.previousDrawRepeats}
              summary={patterns.previousDrawRepeats}
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-12">
            <Card className="xl:col-span-7">
              <CardHeader>
                <CardTitle>การกระจายของผลรวมหลัก</CardTitle>
                <CardDescription>
                  ผลรวมของทุกหลักในเลข · ต่ำสุด {patterns.digitSums.min} · สูงสุด{" "}
                  {patterns.digitSums.max}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <DigitSumChart data={patterns.digitSums.entries} height={280} />
              </CardContent>
            </Card>

            <Card className="xl:col-span-5">
              <CardHeader>
                <CardTitle>สถิติผลรวมหลัก</CardTitle>
                <CardDescription>คำนวณจากเลขทุกชุดในช่วงที่เลือก</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {[
                  ["ค่าเฉลี่ย", patterns.digitSums.mean.toFixed(2)],
                  ["มัธยฐาน", patterns.digitSums.median.toFixed(2)],
                  ["ส่วนเบี่ยงเบนมาตรฐาน", patterns.digitSums.standardDeviation.toFixed(2)],
                  ["ค่าต่ำสุด", String(patterns.digitSums.min)],
                  ["ค่าสูงสุด", String(patterns.digitSums.max)],
                  ["จำนวนเลข", formatNumber(patterns.totalNumbers)],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between border-b border-border/60 py-2 text-xs last:border-0"
                  >
                    <span className="text-muted-foreground">{label}</span>
                    <span className="tnum font-medium">{value}</span>
                  </div>
                ))}
                <p className="pt-2 text-[11px] leading-relaxed text-muted-foreground">
                  รูปแบบที่พบในอดีตเป็นเพียงลักษณะของข้อมูล ไม่ได้เพิ่มหรือลดโอกาสถูกรางวัลในอนาคต
                </p>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
