import type { Metadata } from "next";
import { GitCompareArrows, Hash, Layers, Scale } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { FilterBar } from "@/components/filter-bar";
import { StatCard } from "@/components/stat-card";
import { ComparisonBarChart } from "@/components/charts/comparison-bar-chart";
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
import { compareLotteries, rollingWindow } from "@/lib/analytics";
import {
  parseEnumParam,
  parseLotteryParam,
  parseWindowParam,
  windowLabel,
} from "@/lib/filters";
import { LOTTERIES, getLottery, getPrize } from "@/lib/lotteries";
import { formatNumber, formatPercent } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "เปรียบเทียบหวย",
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

const COMPARABLE_PRIZES = ["last-two-digit", "last-three-digit"] as const;

export default async function ComparisonPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  // The lottery selector only controls the highlighted context on this page.
  const primarySlug = parseLotteryParam(first(params.lottery));
  const secondarySlug = primarySlug === "thai-government" ? "lao-lottery" : "thai-government";
  const prizeSlug = parseEnumParam(
    first(params.prize),
    COMPARABLE_PRIZES,
    "last-two-digit",
  );
  const window = parseWindowParam(first(params.window));
  const prize = getPrize("thai-government", prizeSlug);
  const digitCount = prize?.digitCount ?? 2;

  const result = await loadData(async () => {
    const [primary, secondary] = await Promise.all([
      getPrizeSeries(primarySlug, prizeSlug),
      getPrizeSeries(secondarySlug, prizeSlug),
    ]);
    return { primary, secondary };
  });

  const primaryDraws = result.ok ? rollingWindow(result.data.primary, window) : [];
  const secondaryDraws = result.ok ? rollingWindow(result.data.secondary, window) : [];

  const comparison =
    primaryDraws.length > 0 || secondaryDraws.length > 0
      ? compareLotteries(prizeSlug, digitCount, [
          {
            lotterySlug: primarySlug,
            nameTh: getLottery(primarySlug)?.nameTh ?? primarySlug,
            draws: primaryDraws,
          },
          {
            lotterySlug: secondarySlug,
            nameTh: getLottery(secondarySlug)?.nameTh ?? secondarySlug,
            draws: secondaryDraws,
          },
        ])
      : null;

  const chartData =
    comparison?.digitDifference.map((entry) => ({
      value: entry.value,
      a: entry.relativeA * 100,
      b: entry.relativeB * 100,
    })) ?? [];

  const biggestGap = comparison
    ? [...comparison.digitDifference].sort(
        (a, b) => Math.abs(b.differencePoints) - Math.abs(a.differencePoints),
      )[0]
    : undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Cross-Lottery Comparison"
        title="เปรียบเทียบหวย"
        description="เปรียบเทียบการกระจายตัวของหลัก 0–9 ระหว่างสลากกินแบ่งรัฐบาลไทยและหวยลาวพัฒนา ด้วยสัดส่วนสัมพัทธ์และ Chi-square homogeneity test"
        actions={
          <Badge variant="outline" className="gap-1.5">
            <GitCompareArrows className="size-3.5" /> เทียบ 2 ประเภท
          </Badge>
        }
      />

      <FilterBar
        lottery={primarySlug}
        prize={prizeSlug}
        windowValue={window ? String(window) : "all"}
        showWindow
        prizeChoices={COMPARABLE_PRIZES.map((slug) => ({
          value: slug,
          label:
            getPrize("thai-government", slug)?.nameTh ?? slug,
        }))}
      />
      <p className="-mt-3 text-xs leading-relaxed text-muted-foreground">
        ระบบจะเปรียบเทียบประเภทหวยที่เลือกกับอีกประเภทหนึ่งโดยอัตโนมัติ
        และจำกัดเฉพาะรางวัลที่ทั้งสองประเภทมีร่วมกัน
      </p>

      <div className="grid gap-2 sm:grid-cols-2">
        {([primarySlug, secondarySlug] as const).map((slug, index) => {
          const lottery = LOTTERIES[slug];
          const draws = index === 0 ? primaryDraws : secondaryDraws;
          return (
            <div
              key={slug}
              className="flex items-center justify-between gap-3 rounded-xl border bg-card p-3"
            >
              <div>
                <p className="text-sm font-medium">{lottery.nameTh}</p>
                <p className="text-[11px] text-muted-foreground">
                  {formatNumber(draws.length)} งวด · {windowLabel(window)}
                </p>
              </div>
              <Badge variant={index === 0 ? "default" : "outline"}>
                {index === 0 ? "ชุด A" : "ชุด B"}
              </Badge>
            </div>
          );
        })}
      </div>

      {!result.ok ? (
        <SetupNotice reason={result.reason} message={result.message} />
      ) : !comparison || (primaryDraws.length === 0 && secondaryDraws.length === 0) ? (
        <EmptyState
          icon={<GitCompareArrows className="size-5" />}
          title="ยังไม่มีข้อมูลสำหรับเปรียบเทียบ"
          description="ต้องมีผลรางวัลของทั้งสองประเภทหวยก่อน จึงจะเปรียบเทียบการกระจายตัวได้"
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="งวดชุด A"
              value={formatNumber(primaryDraws.length)}
              hint={getLottery(primarySlug)?.shortNameTh}
              icon={<Layers />}
            />
            <StatCard
              label="งวดชุด B"
              value={formatNumber(secondaryDraws.length)}
              hint={getLottery(secondarySlug)?.shortNameTh}
              icon={<Layers />}
            />
            <StatCard
              label="Chi-square p-value"
              value={comparison.chiSquare.pValue.toFixed(3)}
              hint={`χ² = ${comparison.chiSquare.statistic.toFixed(2)} · df = ${comparison.chiSquare.degreesOfFreedom}`}
              tooltip="ทดสอบว่าการกระจายตัวของหลักระหว่างสองชุดแตกต่างกันหรือไม่ ค่า p ต่ำกว่า 0.05 จึงถือว่ามีหลักฐานเชิงสถิติ"
              icon={<Scale />}
            />
            <StatCard
              label="หลักที่ต่างกันมากที่สุด"
              value={biggestGap ? biggestGap.value : "—"}
              hint={
                biggestGap
                  ? `${biggestGap.differencePoints >= 0 ? "+" : ""}${biggestGap.differencePoints.toFixed(2)} percentage points`
                  : "—"
              }
              icon={<Hash />}
            />
          </div>

          <Alert variant="muted">
            <AlertDescription>
              จำนวนงวดของทั้งสองประเภทแตกต่างกัน จึงใช้สัดส่วนสัมพัทธ์ (ร้อยละ)
              แทนจำนวนครั้งดิบ และทดสอบความต่างด้วย Chi-square homogeneity
              ผลลัพธ์เป็นเพียงลักษณะของข้อมูลในอดีต ไม่ใช่การพยากรณ์
            </AlertDescription>
          </Alert>

          <Card>
            <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
              <div className="space-y-1">
                <CardTitle className="flex items-center gap-1.5">
                  สัดส่วนหลัก 0–9 ระหว่างสองประเภท
                  <InfoTooltip content="แกน Y เป็นร้อยละของหลักทั้งหมดในแต่ละชุดข้อมูล จึงเปรียบเทียบได้แม้จำนวนงวดต่างกัน" />
                </CardTitle>
                <CardDescription>
                  {prize?.nameTh} · {digitCount} หลัก
                </CardDescription>
              </div>
              <Badge variant="muted">ร้อยละ</Badge>
            </CardHeader>
            <CardContent>
              <ComparisonBarChart
                data={chartData}
                keys={[
                  {
                    key: "a",
                    label: getLottery(primarySlug)?.shortNameTh ?? "ชุด A",
                  },
                  {
                    key: "b",
                    label: getLottery(secondarySlug)?.shortNameTh ?? "ชุด B",
                  },
                ]}
                height={320}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>ตารางเปรียบเทียบรายหลัก</CardTitle>
              <CardDescription>
                Relative frequency ของแต่ละหลักและส่วนต่าง (percentage points)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>หลัก</TableHead>
                    <TableHead className="text-right">
                      {getLottery(primarySlug)?.shortNameTh} (%)
                    </TableHead>
                    <TableHead className="text-right">
                      {getLottery(secondarySlug)?.shortNameTh} (%)
                    </TableHead>
                    <TableHead className="text-right">ส่วนต่าง (pp)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {comparison.digitDifference.map((entry) => (
                    <TableRow key={entry.value}>
                      <TableCell className="tnum font-medium">
                        {entry.value}
                      </TableCell>
                      <TableCell className="tnum text-right">
                        {formatPercent(entry.relativeA)}
                      </TableCell>
                      <TableCell className="tnum text-right">
                        {formatPercent(entry.relativeB)}
                      </TableCell>
                      <TableCell
                        className={`tnum text-right ${
                          Math.abs(entry.differencePoints) >= 1
                            ? "font-medium text-foreground"
                            : "text-muted-foreground"
                        }`}
                      >
                        {entry.differencePoints >= 0 ? "+" : ""}
                        {entry.differencePoints.toFixed(2)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {comparison.warning ? (
            <Alert variant="muted">
              <AlertDescription>{comparison.warning}</AlertDescription>
            </Alert>
          ) : null}
        </>
      )}
    </div>
  );
}
