import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { QuickAnalyzerControls } from "@/components/analyzer/quick-analyzer-controls";
import { AnalyzerTabs } from "@/components/analyzer/analyzer-tabs";
import { CandidatePicker } from "@/components/analyzer/candidate-picker";
import { ThisDrawSheet } from "@/components/analyzer/this-draw-sheet";
import { ReplayHistoryPanel } from "@/components/analyzer/replay-history-panel";
import { SyncNowButton } from "@/components/sync-now-button";
import { NumberChips } from "@/components/draw/number-display";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent } from "@/components/ui/card";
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
import {
  getDatasetSummary,
  getLatestDraws,
  getPrizeSeries,
} from "@/lib/queries";
import {
  analyzePatterns,
  computeHotCold,
  computeMissing,
  computeOddEven,
  computeProbabilityModel,
  computeReplayHistory,
  computeThisDrawCalculation,
  type DrawNumbers,
  type HotColdEntry,
} from "@/lib/analytics";
import { formatParityPattern } from "@/lib/analytics/oddEven";
import type {
  CandidateStatsContext,
  ExactHistoryInfo,
} from "@/lib/analytics/candidates";
import { parseLotteryParam, parsePrizeParam } from "@/lib/filters";
import { getLottery, getPrize } from "@/lib/lotteries";
import { formatNumber, formatPercent, formatThaiDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "วิเคราะห์งวดนี้",
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function parseQuickWindow(raw: string | undefined): {
  value: "20" | "50" | "all";
  latest?: number;
} {
  if (raw === "20") return { value: "20", latest: 20 };
  if (raw === "all") return { value: "all", latest: undefined };
  return { value: "50", latest: 50 };
}

function computeHighLow(draws: DrawNumbers[], digitCount: number) {
  let lowDigits = 0;
  let highDigits = 0;

  for (const draw of draws) {
    for (const number of draw.numbers) {
      if (number.length !== digitCount || !/^\d+$/.test(number)) continue;
      for (const ch of number) {
        const d = Number(ch);
        if (d <= 4) lowDigits += 1;
        else highDigits += 1;
      }
    }
  }

  const total = lowDigits + highDigits;
  return {
    total,
    lowDigits,
    highDigits,
    lowRate: total > 0 ? lowDigits / total : 0,
    highRate: total > 0 ? highDigits / total : 0,
  };
}

function formatGap(entry: Pick<HotColdEntry, "neverAppeared" | "drawsSince">) {
  if (entry.neverAppeared || entry.drawsSince == null) return "ยังไม่เคยออก";
  if (entry.drawsSince === 0) return "งวดล่าสุด";
  return `ห่าง ${entry.drawsSince} งวด`;
}

function MinimalSplitBar({
  leftLabel,
  rightLabel,
  leftRate,
  rightRate,
  leftCount,
  rightCount,
}: {
  leftLabel: string;
  rightLabel: string;
  leftRate: number;
  rightRate: number;
  leftCount: number;
  rightCount: number;
}) {
  const leftPct = Math.round(leftRate * 100);
  const rightPct = 100 - leftPct;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <span className="size-2 rounded-full bg-primary" />
          {leftLabel}{" "}
          <span className="tnum text-muted-foreground">
            {formatPercent(leftRate, 1)} ({formatNumber(leftCount)})
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium">
          <span className="tnum text-muted-foreground">
            {formatPercent(rightRate, 1)} ({formatNumber(rightCount)})
          </span>{" "}
          {rightLabel}
          <span className="size-2 rounded-full bg-slate-300 dark:bg-slate-600" />
        </span>
      </div>
      <div className="flex h-2 overflow-hidden rounded-full bg-muted">
        <div
          className="bg-primary transition-all"
          style={{ width: `${leftPct}%` }}
        />
        <div
          className="bg-slate-300 transition-all dark:bg-slate-600"
          style={{ width: `${rightPct}%` }}
        />
      </div>
    </div>
  );
}

function MinimalRankColumn({
  title,
  subtitle,
  dotClass,
  items,
  footerNote,
}: {
  title: string;
  subtitle: string;
  dotClass: string;
  items: Array<{ value: string; primary: string; secondary: string }>;
  footerNote?: React.ReactNode;
}) {
  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <div className="space-y-0.5">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <span aria-hidden="true" className={`size-2 rounded-full ${dotClass}`} />
            {title}
          </h3>
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        </div>

        <div className="divide-y divide-border/60">
          {items.map((item) => (
            <div
              key={item.value}
              className="flex items-center justify-between py-2 first:pt-0 last:pb-0"
            >
              <span className="tnum text-base font-semibold tracking-wider text-foreground">
                {item.value}
              </span>
              <div className="text-right">
                <p className="tnum text-xs font-medium text-foreground">
                  {item.primary}
                </p>
                <p className="tnum text-[11px] text-muted-foreground">
                  {item.secondary}
                </p>
              </div>
            </div>
          ))}
        </div>

        {footerNote ? (
          <div className="border-t border-border/60 pt-3 text-[11px] leading-relaxed text-muted-foreground">
            {footerNote}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

export default async function AnalyzeThisDrawPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const lotterySlug = parseLotteryParam(first(params.lottery));
  const prizeSlug = parsePrizeParam(lotterySlug, first(params.prize));
  const quickWindow = parseQuickWindow(first(params.window));

  const lotteryDef = getLottery(lotterySlug)!;
  const prizeDef = getPrize(lotterySlug, prizeSlug);
  const digitCount = prizeDef?.digitCount ?? 2;

  const windowOpt = quickWindow.latest ? { latest: quickWindow.latest } : {};

  const result = await loadData(async () => {
    const [latestAll, summary, allTwoDigitSeries, allThreeDigitSeries, selectedSeriesRaw] =
      await Promise.all([
        getLatestDraws(),
        getDatasetSummary(lotterySlug),
        getPrizeSeries(lotterySlug, "last-two-digit", {}),
        getPrizeSeries(lotterySlug, "last-three-digit", {}),
        prizeSlug === "last-two-digit" || prizeSlug === "last-three-digit"
          ? Promise.resolve(null)
          : getPrizeSeries(lotterySlug, prizeSlug, windowOpt),
      ]);

    const sliceWindow = (items: DrawNumbers[]) =>
      quickWindow.latest ? items.slice(-quickWindow.latest) : items;

    const twoDigitSeries = sliceWindow(allTwoDigitSeries);
    const threeDigitSeries = sliceWindow(allThreeDigitSeries);
    const series =
      prizeSlug === "last-two-digit"
        ? twoDigitSeries
        : prizeSlug === "last-three-digit"
          ? threeDigitSeries
          : (selectedSeriesRaw ?? []);

    return {
      latestAll,
      summary,
      series,
      twoDigitSeries,
      threeDigitSeries,
      allTwoDigitSeries,
      allThreeDigitSeries,
    };
  });

  if (!result.ok) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="วิเคราะห์งวดนี้"
          description="สรุปสถิติจากข้อมูลจริงในหน้าเดียว"
        />
        <SetupNotice reason={result.reason} message={result.message} />
      </div>
    );
  }

  const {
    latestAll,
    summary,
    series,
    twoDigitSeries,
    threeDigitSeries,
    allTwoDigitSeries,
    allThreeDigitSeries,
  } = result.data;
  const latestDraw = latestAll.find((d) => d.lotterySlug === lotterySlug);

  if (!summary || summary.drawCount === 0 || series.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="วิเคราะห์งวดนี้"
          description="เลือกประเภทหวยและรางวัลเพื่อดูสถิติจากข้อมูลจริง"
          actions={<SyncNowButton />}
        />
        <QuickAnalyzerControls
          lottery={lotterySlug}
          prize={prizeSlug}
          windowValue={quickWindow.value}
        />
        <EmptyState
          title={`ยังไม่มีข้อมูล${lotteryDef.shortNameTh}สำหรับรางวัลนี้`}
          description="กดปุ่มอัปเดตผลล่าสุดเพื่อดึงข้อมูลจริงเข้าฐานข้อมูล"
          action={<SyncNowButton lottery={lotterySlug} variant="default" />}
        />
      </div>
    );
  }

  // Compute analytics
  const digitHotCold = computeHotCold(series, digitCount, {
    mode: "digit",
    limit: 5,
  });
  const digitMissing = computeMissing(series, digitCount, "digit");

  const pairHotCold = computeHotCold(series, digitCount, {
    mode: "pair",
    limit: 6,
  });
  const pairMissing = computeMissing(series, digitCount, "pair");

  const oddEven = computeOddEven(series, digitCount);
  const highLow = computeHighLow(series, digitCount);
  const patterns = analyzePatterns(series);
  const probability = computeProbabilityModel(
    series,
    digitCount,
    prizeDef?.picksPerDraw ?? 1,
    { alpha: 5 },
  );
  const threePrizeDef = getPrize(lotterySlug, "last-three-digit");
  const thisDrawData = computeThisDrawCalculation({
    lotterySlug,
    lotteryNameTh: lotteryDef.shortNameTh,
    selectedPrizeSlug: prizeSlug,
    selectedPrizeNameTh: prizeDef?.nameTh ?? prizeSlug,
    selectedPrizeDigitCount: digitCount,
    selectedPrizePicksPerDraw: prizeDef?.picksPerDraw ?? 1,
    selectedPrizeSeries: series,
    twoDigitSeries,
    threeDigitSeries,
    threeDigitPicksPerDraw: threePrizeDef?.picksPerDraw ?? 1,
    alpha: 5,
  });
  const replayHistory = computeReplayHistory({
    lotterySlug,
    lotteryNameTh: lotteryDef.shortNameTh,
    allTwoDigitSeries,
    allThreeDigitSeries,
    threeDigitPicksPerDraw: threePrizeDef?.picksPerDraw ?? 1,
    windowSize: quickWindow.latest ?? null,
    evalCount: 15,
    alpha: 5,
  });

  // Build exact history map for CandidatePicker
  const exactHistory: Record<string, ExactHistoryInfo> = {};
  series.forEach((draw, drawIndex) => {
    for (const num of draw.numbers) {
      if (num.length !== digitCount || !/^\d+$/.test(num)) continue;
      const existing = exactHistory[num];
      exactHistory[num] = {
        count: (existing?.count ?? 0) + 1,
        lastSeenDate: draw.drawDate,
        drawsSince: series.length - 1 - drawIndex,
      };
    }
  });

  const candidateContext: CandidateStatsContext = {
    lotterySlug,
    lotteryNameTh: lotteryDef.shortNameTh,
    prizeSlug,
    prizeNameTh: prizeDef?.nameTh ?? prizeSlug,
    digitCount,
    picksPerDraw: prizeDef?.picksPerDraw ?? 1,
    drawCount: series.length,
    digitStats: digitMissing.entries.map((e) => ({
      digit: e.value,
      count: e.count,
      drawsSince: e.drawsSince,
      neverAppeared: e.neverAppeared,
    })),
    pairStats: pairMissing.entries.map((e) => ({
      pair: e.value,
      count: e.count,
      drawsSince: e.drawsSince,
      neverAppeared: e.neverAppeared,
    })),
    probabilityDigits: probability.digits.map((d) => ({
      digit: d.digit,
      bayesPosterior: d.bayesPosterior,
      markovNextProb: d.markovNextProb,
      geomTailProb: d.geomTailProb,
      compositeProb: d.compositeProb,
      compositeLift: d.compositeLift,
      zScore: d.zScore,
    })),
    exactHistory,
    topParityPatterns: oddEven.patterns.slice(0, 3).map((p) => p.value),
    sumMean: patterns.digitSums.mean,
    sumStdDev: patterns.digitSums.standardDeviation,
  };

  // Pair missing list
  const appearedPairsByGap = pairMissing.entries
    .filter((entry) => !entry.neverAppeared && entry.drawsSince != null)
    .sort(
      (a, b) =>
        (b.drawsSince ?? 0) - (a.drawsSince ?? 0) ||
        a.value.localeCompare(b.value),
    );
  const missingPairsToShow =
    appearedPairsByGap.length >= 4
      ? appearedPairsByGap.slice(0, 6)
      : pairMissing.entries.slice(0, 6);

  const neverAppearedExamples = pairMissing.entries
    .filter((entry) => entry.neverAppeared)
    .slice(0, 6)
    .map((entry) => entry.value);

  const topSums = [...patterns.digitSums.entries]
    .sort((a, b) => b.count - a.count || Number(a.value) - Number(b.value))
    .slice(0, 5);

  const pairLabel =
    digitCount === 2 ? "ชุดเลข 2 ตัว (00–99)" : "คู่เลข 2 หลัก (00–99)";
  const deepQuery = `lottery=${lotterySlug}&prize=${prizeSlug}&window=${quickWindow.value}`;

  // Compact latest draw prizes
  const primarySlug =
    lotterySlug === "thai-government" ? "first-prize" : "last-four-digit";
  const latestPrimary = latestDraw?.prizes.find((p) => p.slug === primarySlug);
  const latestSecondary =
    latestDraw?.prizes.filter(
      (p) =>
        p.slug !== primarySlug &&
        ["last-two-digit", "last-three-digit", "first-three-digit"].includes(
          p.slug,
        ),
    ) ?? [];

  // Panel 2: Hot / Cold / Missing
  const hotColdPanel = (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-3">
        <MinimalRankColumn
          title="เลขร้อน (ออกบ่อย)"
          subtitle={`${pairLabel} · Top 6`}
          dotClass="bg-orange-500"
          items={pairHotCold.hot.map((e) => ({
            value: e.value,
            primary: `${e.count} ครั้ง`,
            secondary: formatGap(e),
          }))}
        />
        <MinimalRankColumn
          title="เลขเย็น (ออกน้อย)"
          subtitle="เคยออกแต่น้อยครั้ง · Top 6"
          dotClass="bg-sky-500"
          items={pairHotCold.cold.map((e) => ({
            value: e.value,
            primary: `${e.count} ครั้ง`,
            secondary: formatGap(e),
          }))}
        />
        <MinimalRankColumn
          title="เลขหายนาน"
          subtitle="เว้นช่วงไม่ออกนานสุด · Top 6"
          dotClass="bg-rose-500"
          items={missingPairsToShow.map((e) => ({
            value: e.value,
            primary: formatGap(e),
            secondary: e.lastSeenDate
              ? formatThaiDate(e.lastSeenDate)
              : "ยังไม่พบ",
          }))}
          footerNote={
            pairMissing.neverAppearedCount > 0 ? (
              <>
                อีก{" "}
                <strong className="tnum text-foreground">
                  {pairMissing.neverAppearedCount}
                </strong>{" "}
                ชุดยังไม่เคยออกในช่วงนี้ เช่น{" "}
                <span className="tnum text-foreground">
                  {neverAppearedExamples.join(", ")}
                </span>
              </>
            ) : null
          }
        />
      </div>

      {/* Single Digit 0–9 Strip */}
      <Card>
        <CardContent className="grid gap-5 p-5 md:grid-cols-3">
          <div className="space-y-2.5">
            <p className="flex items-center gap-2 text-xs font-semibold">
              <span className="size-2 rounded-full bg-orange-500" />
              หลักร้อน (0–9)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {digitHotCold.hot.map((d) => (
                <span
                  key={d.value}
                  className="tnum inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-background px-2.5 py-1 text-xs"
                >
                  <strong className="text-sm">{d.value}</strong>
                  <span className="text-muted-foreground">{d.count}x</span>
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="flex items-center gap-2 text-xs font-semibold">
              <span className="size-2 rounded-full bg-sky-500" />
              หลักเย็น (0–9)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {digitHotCold.cold.map((d) => (
                <span
                  key={d.value}
                  className="tnum inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-background px-2.5 py-1 text-xs"
                >
                  <strong className="text-sm">{d.value}</strong>
                  <span className="text-muted-foreground">{d.count}x</span>
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="flex items-center gap-2 text-xs font-semibold">
              <span className="size-2 rounded-full bg-rose-500" />
              หลักหายนาน (0–9)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {digitMissing.entries.slice(0, 5).map((d) => (
                <span
                  key={d.value}
                  className="tnum inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-background px-2.5 py-1 text-xs"
                >
                  <strong className="text-sm">{d.value}</strong>
                  <span className="text-muted-foreground">{formatGap(d)}</span>
                </span>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-end gap-4 text-xs text-muted-foreground">
        <Link
          href={`/hot-cold?${deepQuery}`}
          className="inline-flex items-center gap-1 hover:text-foreground"
        >
          ตารางเลขร้อน/เย็นละเอียด <ArrowUpRight className="size-3.5" />
        </Link>
        <Link
          href={`/missing?${deepQuery}`}
          className="inline-flex items-center gap-1 hover:text-foreground"
        >
          ตารางเลขหายทั้งหมด <ArrowUpRight className="size-3.5" />
        </Link>
      </div>
    </div>
  );

  // Panel 3: Odd/Even, High/Low & Patterns
  const patternsPanel = (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="space-y-5 p-6">
            <div className="space-y-0.5">
              <h3 className="text-sm font-semibold">สมดุล คู่–คี่ และ สูง–ต่ำ</h3>
              <p className="text-xs text-muted-foreground">
                จาก {formatNumber(oddEven.totalNumbers)} เลข (
                {formatNumber(oddEven.totalDigits)} หลัก)
              </p>
            </div>

            <div className="space-y-4">
              <MinimalSplitBar
                leftLabel="หลักหน่วยคู่"
                rightLabel="หลักหน่วยคี่"
                leftRate={oddEven.evenNumberRate}
                rightRate={oddEven.oddNumberRate}
                leftCount={oddEven.evenNumbers}
                rightCount={oddEven.oddNumbers}
              />
              <MinimalSplitBar
                leftLabel="ทุกหลัก: คู่"
                rightLabel="คี่"
                leftRate={oddEven.evenDigitRate}
                rightRate={oddEven.oddDigitRate}
                leftCount={oddEven.evenDigits}
                rightCount={oddEven.oddDigits}
              />
              <MinimalSplitBar
                leftLabel="เลขต่ำ (0–4)"
                rightLabel="เลขสูง (5–9)"
                leftRate={highLow.lowRate}
                rightRate={highLow.highRate}
                leftCount={highLow.lowDigits}
                rightCount={highLow.highDigits}
              />
            </div>

            {oddEven.patterns.length > 0 ? (
              <div className="space-y-2 border-t border-border/60 pt-4">
                <p className="text-xs text-muted-foreground">
                  รูปแบบคู่-คี่ที่พบบ่อย
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {oddEven.patterns.slice(0, 4).map((p) => (
                    <span
                      key={p.value}
                      className="tnum rounded-lg bg-muted/70 px-2.5 py-1 text-xs font-medium"
                    >
                      {formatParityPattern(p.value)} ·{" "}
                      {formatPercent(p.relative, 0)}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-5 p-6">
            <div className="space-y-0.5">
              <h3 className="text-sm font-semibold">รูปแบบตัวเลข & ผลรวมหลัก</h3>
              <p className="text-xs text-muted-foreground">
                ความถี่ของรูปแบบพิเศษในช่วงที่เลือก
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                { label: "เลขเบิ้ล (เช่น 11, 77)", summary: patterns.doubleNumbers },
                { label: "มีเลขซ้ำในชุด", summary: patterns.repeatedDigits },
                { label: "เลขเรียง (เช่น 12, 78)", summary: patterns.sequential },
                { label: "ซ้ำงวดก่อนหน้า", summary: patterns.previousDrawRepeats },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-border/70 bg-background/50 p-3.5"
                >
                  <p className="text-[11px] text-muted-foreground">
                    {item.label}
                  </p>
                  <p className="tnum mt-1 text-lg font-semibold text-foreground">
                    {formatPercent(item.summary.rate, 1)}
                    <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                      ({item.summary.count})
                    </span>
                  </p>
                  {item.summary.examples.length > 0 ? (
                    <p className="tnum mt-1 truncate text-[11px] text-muted-foreground">
                      {item.summary.examples
                        .slice(0, 4)
                        .map((ex) => ex.value)
                        .join(", ")}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>

            <div className="space-y-2 border-t border-border/60 pt-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>ผลรวมหลักที่พบบ่อย</span>
                <span className="tnum">
                  เฉลี่ย {patterns.digitSums.mean.toFixed(1)} (ช่วง{" "}
                  {patterns.digitSums.min}–{patterns.digitSums.max})
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {topSums.map((s) => (
                  <span
                    key={s.value}
                    className="tnum rounded-lg border border-border/80 bg-background px-2.5 py-1 text-xs font-medium"
                  >
                    รวม {s.value} · {s.count} ครั้ง
                  </span>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center justify-end gap-4 text-xs text-muted-foreground">
        <Link
          href={`/odd-even?${deepQuery}`}
          className="inline-flex items-center gap-1 hover:text-foreground"
        >
          วิเคราะห์คู่/คี่ละเอียด <ArrowUpRight className="size-3.5" />
        </Link>
        <Link
          href={`/patterns?${deepQuery}`}
          className="inline-flex items-center gap-1 hover:text-foreground"
        >
          วิเคราะห์รูปแบบเลขละเอียด <ArrowUpRight className="size-3.5" />
        </Link>
      </div>
    </div>
  );

  // Panel 4: Probability Theory (Bayesian + Markov + Binomial/Geometric)
  const probabilityPanel = (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardContent className="space-y-2 p-5">
            <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <span
                className={`size-2 rounded-full ${
                  probability.chiSquare.isUniformConsistent
                    ? "bg-emerald-500"
                    : "bg-amber-500"
                }`}
              />
              Chi-Square Uniformity (0–9)
            </p>
            <p className="tnum text-xl font-semibold">
              p = {probability.chiSquare.pValue.toFixed(3)}
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {probability.chiSquare.isUniformConsistent
                ? "การกระจายของหลัก 0–9 สอดคล้องกับการสุ่มสม่ำเสมอ"
                : "พบความเบี่ยงเบนจากค่าคาดหวังบ้าง แต่ยังไม่เปลี่ยนโอกาสสุ่มในงวดถัดไป"}{" "}
              (χ² = {probability.chiSquare.statistic.toFixed(2)}, df ={" "}
              {probability.chiSquare.degreesOfFreedom})
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-2 p-5">
            <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <span className="size-2 rounded-full bg-primary" />
              Markov Chain จากงวดล่าสุด (
              {probability.latestNumbers.slice(0, 2).join(", ") || "—"})
            </p>
            <div className="flex flex-wrap items-baseline gap-2.5">
              {probability.topMarkovDigits.slice(0, 3).map((d) => (
                <span key={d.digit} className="tnum text-sm font-semibold">
                  หลัก {d.digit}{" "}
                  <span className="text-xs font-normal text-primary">
                    {formatPercent(d.markovNextProb, 1)}
                  </span>
                </span>
              ))}
            </div>
            {probability.parityTransition ? (
              <p className="tnum text-xs text-muted-foreground">
                หลังหลักหน่วยออก{" "}
                <strong className="text-foreground">
                  {probability.parityTransition.latestStateLabel}
                </strong>
                : งวดถัดไปออก {probability.parityTransition.nextOptionALabel}{" "}
                {formatPercent(probability.parityTransition.nextOptionAProb, 0)}{" "}
                / {probability.parityTransition.nextOptionBLabel}{" "}
                {formatPercent(probability.parityTransition.nextOptionBProb, 0)}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                ต้องมีข้อมูลอย่างน้อย 2 งวดเพื่อคำนวณเมทริกซ์เปลี่ยนผ่าน
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-2 p-5">
            <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <span className="size-2 rounded-full bg-rose-500" />
              Geometric Waiting Time (ระยะห่างงวด)
            </p>
            {probability.rarestGapDigit ? (
              <>
                <p className="tnum text-xl font-semibold">
                  หลัก {probability.rarestGapDigit.digit}{" "}
                  <span className="text-sm font-normal text-muted-foreground">
                    · ห่าง {probability.rarestGapDigit.drawsSince} งวด
                  </span>
                </p>
                <p className="tnum text-xs leading-relaxed text-muted-foreground">
                  โอกาสห่างยาวขนาดนี้ P(G ≥ {probability.rarestGapDigit.drawsSince}) ={" "}
                  <strong className="text-foreground">
                    {formatPercent(probability.rarestGapDigit.geomTailProb, 1)}
                  </strong>{" "}
                  (ค่าเฉลี่ยทฤษฎี E[G] ≈ {probability.expectedGapDraws.toFixed(1)} งวด)
                </p>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">ยังไม่มีข้อมูล</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="space-y-4 p-6">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold">
                ตารางความน่าจะเป็นรายหลัก 0–9
              </h3>
              <p className="text-xs text-muted-foreground">
                คะแนนรวม = Bayesian α={probability.alpha} (45%) + Markov จากงวดล่าสุด
                (30%) + Geometric ระยะห่าง (25%)
              </p>
            </div>
            <span className="tnum text-[11px] text-muted-foreground">
              ค่ามาตรฐานสม่ำเสมอ = 10.0% (1.00×) · {formatNumber(probability.totalDigits)} หลัก
            </span>
          </div>

          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">หลัก</TableHead>
                  <TableHead className="text-right">ออกจริง / คาดหวัง</TableHead>
                  <TableHead className="text-right">Bayesian (α=5)</TableHead>
                  <TableHead className="text-right">Markov ถัดไป</TableHead>
                  <TableHead className="text-right">Binomial Z-score</TableHead>
                  <TableHead className="text-right">Geometric P(G≥g)</TableHead>
                  <TableHead className="text-right">คะแนนรวม</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {probability.topCompositeDigits.map((d) => {
                  const zText = `${d.zScore >= 0 ? "+" : ""}${d.zScore.toFixed(2)}`;
                  const zDot =
                    d.deviationStatus === "high"
                      ? "bg-orange-500"
                      : d.deviationStatus === "low"
                        ? "bg-sky-500"
                        : "bg-emerald-500";
                  return (
                    <TableRow key={d.digit}>
                      <TableCell>
                        <span className="tnum inline-flex size-7 items-center justify-center rounded-lg border border-border/80 bg-background text-sm font-semibold">
                          {d.digit}
                        </span>
                      </TableCell>
                      <TableCell className="tnum text-right text-xs">
                        <span className="font-medium">{d.count}</span>
                        <span className="text-muted-foreground">
                          {" "}
                          / {d.expectedCount.toFixed(1)}
                        </span>
                      </TableCell>
                      <TableCell className="tnum text-right text-xs font-medium">
                        {formatPercent(d.bayesPosterior, 2)}
                      </TableCell>
                      <TableCell className="tnum text-right text-xs">
                        {formatPercent(d.markovNextProb, 2)}
                      </TableCell>
                      <TableCell className="tnum text-right text-xs">
                        <span className="inline-flex items-center gap-1.5">
                          <span className={`size-1.5 rounded-full ${zDot}`} />
                          {zText}
                        </span>
                      </TableCell>
                      <TableCell className="tnum text-right text-xs text-muted-foreground">
                        {formatPercent(d.geomTailProb, 1)} (ห่าง {d.drawsSince})
                      </TableCell>
                      <TableCell className="tnum text-right text-xs font-semibold text-primary">
                        {formatPercent(d.compositeProb, 2)}{" "}
                        <span className="font-normal text-muted-foreground">
                          ({d.compositeLift.toFixed(2)}×)
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          <p className="text-[11px] leading-relaxed text-muted-foreground">
            หมายเหตุเชิงคณิตศาสตร์: Bayesian smoothing ป้องกันการให้น้ำหนักเกินจริงจากงวดน้อย,
            Markov วัดรูปแบบเปลี่ยนผ่านที่เคยเกิดในอดีต และ Geometric วัดความหายากของช่วงที่ไม่ออก
            อย่างไรก็ตาม ในการออกรางวัลจริงทุกงวดเป็นเหตุการณ์อิสระต่อกัน ความน่าจะเป็นของทุกเลขยังคงเท่ากัน
          </p>
        </CardContent>
      </Card>
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="วิเคราะห์งวดนี้"
        description={`${lotteryDef.nameTh} · ${formatNumber(series.length)} งวด (${formatThaiDate(series[0]?.drawDate ?? "")} – ${formatThaiDate(series[series.length - 1]?.drawDate ?? "")})`}
        actions={<SyncNowButton />}
      />

      <QuickAnalyzerControls
        lottery={lotterySlug}
        prize={prizeSlug}
        windowValue={quickWindow.value}
      />

      {/* Compact Latest Draw Strip */}
      {latestDraw ? (
        <Card>
          <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    ผลล่าสุด · {formatThaiDate(latestDraw.drawDate)}
                  </span>
                  <StatusBadge status={latestDraw.status} />
                </div>
                {latestPrimary ? (
                  <div className="flex items-baseline gap-2.5">
                    <span className="text-xs text-muted-foreground">
                      {latestPrimary.nameTh}
                    </span>
                    <span className="tnum text-2xl font-bold tracking-[0.14em] text-primary">
                      {latestPrimary.numbers[0] ?? "—"}
                    </span>
                  </div>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border/60 pt-3 lg:border-t-0 lg:pt-0">
              {latestSecondary.map((prize) => (
                <div key={prize.slug} className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">
                    {prize.nameTh}
                  </span>
                  <NumberChips numbers={prize.numbers} />
                </div>
              ))}
              <Link
                href={`/history?lottery=${lotterySlug}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-primary"
              >
                ย้อนหลัง <ArrowUpRight className="size-3.5" />
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* 6 Calm Minimal Analysis Tabs — default to This Draw Calculation */}
      <AnalyzerTabs
        thisDrawPanel={<ThisDrawSheet data={thisDrawData} />}
        replayPanel={<ReplayHistoryPanel data={replayHistory} />}
        picksPanel={<CandidatePicker context={candidateContext} />}
        hotColdPanel={hotColdPanel}
        patternsPanel={patternsPanel}
        probabilityPanel={probabilityPanel}
      />
    </div>
  );
}
