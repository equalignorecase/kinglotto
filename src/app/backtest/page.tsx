import type { Metadata } from "next";
import {
  FlaskConical,
  Target,
  TrendingDown,
  TrendingUp,
  TriangleAlert,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { BacktestForm } from "@/components/backtest/backtest-form";
import { SaveBacktestButton } from "@/components/backtest/save-backtest-button";
import { CumulativeHitsChart } from "@/components/charts/cumulative-hits-chart";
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
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { EmptyState, SetupNotice } from "@/components/states";
import { loadData } from "@/lib/page-data";
import { getPrizeSeries, getRecentBacktests } from "@/lib/queries";
import {
  BacktestValidationError,
  runBacktest,
  type BacktestResult,
  type BacktestStrategy,
} from "@/lib/analytics";
import {
  parseEnumParam,
  parseLotteryParam,
  parsePrizeParam,
} from "@/lib/filters";
import { LOTTERIES, getPrize } from "@/lib/lotteries";
import {
  formatNumber,
  formatPercent,
  formatThaiDate,
  formatThaiDateTime,
} from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Backtesting",
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function readInteger(
  value: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function readOptionalInteger(
  value: string | undefined,
  min: number,
  max: number,
): number | null {
  if (!value) return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) return null;
  return Math.min(max, Math.max(min, parsed));
}

export default async function BacktestPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const lotterySlug = parseLotteryParam(first(params.lottery));
  const prizeSlug = parsePrizeParam(lotterySlug, first(params.prize));
  const prize = getPrize(lotterySlug, prizeSlug);
  const strategy = parseEnumParam<BacktestStrategy>(
    first(params.strategy),
    ["hot", "cold", "random"],
    "hot",
  );
  const trainingWindow = readInteger(first(params.training), 30, 5, 500);
  const evaluationDraws = readOptionalInteger(first(params.evaluation), 1, 1000);
  const selectionSize = readInteger(first(params.selection), 5, 1, 100);
  const seed = (first(params.seed) ?? "kinglotto").slice(0, 64) || "kinglotto";

  const result = await loadData(async () => {
    const [series, recent] = await Promise.all([
      getPrizeSeries(lotterySlug, prizeSlug),
      getRecentBacktests(8),
    ]);
    return { series, recent };
  });

  let backtest: BacktestResult | null = null;
  let backtestError: string | null = null;

  if (result.ok && result.data.series.length > 0) {
    try {
      backtest = runBacktest(result.data.series, {
        prizeSlug,
        digitCount: prize?.digitCount ?? 2,
        trainingWindow,
        evaluationDraws,
        selectionSize,
        strategy,
        seed,
      });
    } catch (error) {
      if (error instanceof BacktestValidationError) {
        backtestError = error.message;
      } else {
        throw error;
      }
    }
  }

  const lottery = LOTTERIES[lotterySlug];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Walk-Forward Backtesting"
        title="ทดสอบย้อนหลัง"
        description="ประเมินว่ากลยุทธ์เลือกเลขจากความถี่ในอดีตให้ผลต่างจากฐานสุ่มหรือไม่ ด้วยการทดสอบแบบเดินหน้า (walk-forward) ที่ไม่ใช้ข้อมูลอนาคต"
        actions={<Badge variant="outline">{lottery.shortNameTh}</Badge>}
      />

      <BacktestForm
        lotterySlug={lotterySlug}
        prizeSlug={prizeSlug}
        trainingWindow={trainingWindow}
        evaluationDraws={evaluationDraws}
        selectionSize={selectionSize}
        strategy={strategy}
        seed={seed}
      />

      {!result.ok ? (
        <SetupNotice reason={result.reason} message={result.message} />
      ) : result.data.series.length === 0 ? (
        <EmptyState
          icon={<FlaskConical className="size-5" />}
          title="ยังไม่มีข้อมูลสำหรับทดสอบย้อนหลัง"
          description="ต้องมีผลรางวัลอย่างน้อย Training Window + 1 งวดก่อนจึงจะทดสอบได้"
        />
      ) : backtestError ? (
        <Alert variant="destructive">
          <TriangleAlert className="size-4" />
          <AlertTitle>ไม่สามารถทดสอบด้วยเงื่อนไขนี้ได้</AlertTitle>
          <AlertDescription>{backtestError}</AlertDescription>
        </Alert>
      ) : backtest ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="งวดที่ประเมิน"
              value={formatNumber(backtest.evaluationDraws)}
              hint={`${formatThaiDate(backtest.evaluationFrom)} – ${formatThaiDate(backtest.evaluationTo)}`}
              icon={<FlaskConical />}
            />
            <StatCard
              label="อัตราการถูกของกลยุทธ์"
              value={formatPercent(backtest.hitRate, 2)}
              hint={`${formatNumber(backtest.hits)} จาก ${formatNumber(backtest.evaluationDraws)} งวด`}
              tooltip={`ช่วงความเชื่อมั่น 95% (Wilson): ${formatPercent(backtest.hitRateInterval.low, 2)} – ${formatPercent(backtest.hitRateInterval.high, 2)}`}
              icon={<Target />}
            />
            <StatCard
              label="อัตราการถูกของฐานสุ่ม"
              value={formatPercent(backtest.baselineHitRate, 2)}
              hint={`${formatNumber(backtest.baselineHits)} จาก ${formatNumber(backtest.evaluationDraws)} งวด`}
              icon={<FlaskConical />}
            />
            <StatCard
              label="ส่วนต่างจากฐานสุ่ม"
              value={`${backtest.lift >= 0 ? "+" : ""}${(backtest.lift * 100).toFixed(2)} pp`}
              hint={`ความน่าจะเป็นคาดหมาย ${formatPercent(backtest.expectedHitRate, 2)}`}
              tooltip="ผลต่างของอัตราการถูกระหว่างกลยุทธ์กับฐานสุ่ม ค่าบวกไม่ได้แปลว่ากลยุทธ์ใช้พยากรณ์ได้จริง เพราะอาจเกิดจากความแปรปรวน"
              icon={backtest.lift >= 0 ? <TrendingUp /> : <TrendingDown />}
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-12">
            <Card className="xl:col-span-8">
              <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
                <div className="space-y-1">
                  <CardTitle className="flex items-center gap-1.5">
                    จำนวนครั้งที่ถูกสะสม
                    <InfoTooltip content="เส้นทึบคือกลยุทธ์ที่เลือกตามความถี่ เส้นประคือฐานสุ่มที่ใช้จำนวนเลขและจักรวาลเดียวกัน" />
                  </CardTitle>
                  <CardDescription>
                    {backtest.params.strategy} · {backtest.params.digitCount} หลัก ·
                    เลือก {backtest.params.selectionSize} เลข/งวด
                  </CardDescription>
                </div>
                <Badge variant="muted">Seed: {backtest.params.seed}</Badge>
              </CardHeader>
              <CardContent>
                <CumulativeHitsChart data={backtest.timeline} height={300} />
              </CardContent>
            </Card>

            <Card className="xl:col-span-4">
              <CardHeader>
                <CardTitle>พารามิเตอร์</CardTitle>
                <CardDescription>ใช้ Seed เดิมเพื่อผลลัพธ์ที่ทำซ้ำได้</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {[
                  ["รางวัล", prize?.nameTh ?? prizeSlug],
                  ["จำนวนหลัก", String(backtest.params.digitCount)],
                  ["Training Window", `${backtest.params.trainingWindow} งวด`],
                  ["Evaluation", `${backtest.evaluationDraws} งวด`],
                  ["เลขที่เลือก", `${backtest.params.selectionSize} เลข`],
                  ["จักรวาลทั้งหมด", formatNumber(backtest.universeSize)],
                  ["งวดทั้งหมดในชุดข้อมูล", formatNumber(result.data.series.length)],
                  [
                    "ช่วงความเชื่อมั่นกลยุทธ์",
                    `${formatPercent(backtest.hitRateInterval.low, 2)} – ${formatPercent(backtest.hitRateInterval.high, 2)}`,
                  ],
                  [
                    "ช่วงความเชื่อมั่นฐานสุ่ม",
                    `${formatPercent(backtest.baselineInterval.low, 2)} – ${formatPercent(backtest.baselineInterval.high, 2)}`,
                  ],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between gap-3 border-b border-border/60 py-2 text-xs last:border-0"
                  >
                    <span className="text-muted-foreground">{label}</span>
                    <span className="tnum text-right font-medium">{value}</span>
                  </div>
                ))}
                <div className="pt-2">
                  <SaveBacktestButton
                    lotterySlug={lotterySlug}
                    prizeSlug={prizeSlug}
                    trainingWindow={backtest.params.trainingWindow}
                    evaluationDraws={backtest.params.evaluationDraws}
                    selectionSize={backtest.params.selectionSize}
                    strategy={backtest.params.strategy}
                    seed={backtest.params.seed}
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          <Alert variant="muted">
            <TriangleAlert className="size-4" />
            <AlertTitle>ข้อจำกัดของการทดสอบย้อนหลัง</AlertTitle>
            <AlertDescription>
              <ul className="list-disc space-y-1 pl-4">
                {backtest.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>

          <Card>
            <CardHeader>
              <CardTitle>รายละเอียดรายงวด</CardTitle>
              <CardDescription>
                เลขที่กลยุทธ์เลือก เทียบกับผลจริงในแต่ละงวด
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>งวดวันที่</TableHead>
                    <TableHead>เลขที่เลือก</TableHead>
                    <TableHead>ผลจริง</TableHead>
                    <TableHead className="text-right">ผล</TableHead>
                    <TableHead className="text-right">คาดหมาย</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {backtest.timeline.map((entry) => (
                    <TableRow key={entry.drawDate}>
                      <TableCell className="text-xs">
                        {formatThaiDate(entry.drawDate)}
                      </TableCell>
                      <TableCell>
                        <span className="flex flex-wrap gap-1">
                          {entry.selected.slice(0, 6).map((number) => (
                            <span
                              key={number}
                              className="tnum rounded border bg-muted/40 px-1.5 py-0.5 text-[10px]"
                            >
                              {number}
                            </span>
                          ))}
                          {entry.selected.length > 6 ? (
                            <span className="text-[10px] text-muted-foreground">
                              +{entry.selected.length - 6}
                            </span>
                          ) : null}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="flex flex-wrap gap-1">
                          {entry.actual.map((number) => (
                            <span
                              key={number}
                              className="tnum rounded border bg-muted/40 px-1.5 py-0.5 text-[10px]"
                            >
                              {number}
                            </span>
                          ))}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant={entry.hit ? "default" : "muted"}>
                          {entry.hit ? "ถูก" : "ไม่ถูก"}
                        </Badge>
                      </TableCell>
                      <TableCell className="tnum text-right text-[11px] text-muted-foreground">
                        {formatPercent(entry.expectedProbability, 3)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      ) : null}

      {result.ok && result.data.recent.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>ผลการทดสอบที่บันทึกไว้</CardTitle>
            <CardDescription>8 รายการล่าสุดจากฐานข้อมูล</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>วันที่บันทึก</TableHead>
                  <TableHead>ประเภท</TableHead>
                  <TableHead>รางวัล</TableHead>
                  <TableHead>กลยุทธ์</TableHead>
                  <TableHead className="text-right">Training</TableHead>
                  <TableHead className="text-right">อัตราถูก</TableHead>
                  <TableHead className="text-right">คาดหมาย</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.data.recent.map((run) => (
                  <TableRow key={run.id}>
                    <TableCell className="text-[11px] text-muted-foreground">
                      {formatThaiDateTime(run.createdAt)}
                    </TableCell>
                    <TableCell className="text-xs">
                      {LOTTERIES[run.lotterySlug as keyof typeof LOTTERIES]
                        ?.shortNameTh ?? run.lotterySlug}
                    </TableCell>
                    <TableCell className="text-xs">{run.prizeSlug}</TableCell>
                    <TableCell className="text-xs">{run.strategy}</TableCell>
                    <TableCell className="tnum text-right text-xs">
                      {run.trainingWindow}
                    </TableCell>
                    <TableCell className="tnum text-right text-xs">
                      {formatPercent(Number(run.hitRate), 2)}
                    </TableCell>
                    <TableCell className="tnum text-right text-xs text-muted-foreground">
                      {formatPercent(Number(run.expectedHitRate), 2)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
