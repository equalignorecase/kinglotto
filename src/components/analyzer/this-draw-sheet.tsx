"use client";

import { useState } from "react";
import { Check, ChevronDown, ChevronUp, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatChancePercent } from "@/lib/analytics/candidates";
import type { ThisDrawCalculation } from "@/lib/analytics/thisDraw";
import { formatPercent, formatThaiDate } from "@/lib/utils";

export function ThisDrawSheet({ data }: { data: ThisDrawCalculation }) {
  const [copied, setCopied] = useState(false);
  const [showMethod, setShowMethod] = useState(false);

  const targetDateTh = formatThaiDate(data.targetDrawDate);
  const latestDateTh = data.latestDrawDate
    ? formatThaiDate(data.latestDrawDate)
    : "—";

  async function handleCopySummary() {
    const lines = [
      `สรุปคำนวณงวด ${targetDateTh} (${data.lotteryNameTh})`,
      ...(data.selectedPrizeRanking
        ? [
            `${data.selectedPrizeRanking.prizeNameTh} (Top ${data.selectedPrizeRanking.picks.length}): ${data.selectedPrizeRanking.picks.map((p) => p.value).join(", ")} (โอกาสรวม ${formatChancePercent(data.selectedPrizeRanking.combinedChance)})`,
          ]
        : []),
      `เลขวิ่งเด่น: ${data.runningDigits.map((d) => d.digit).join(", ")}`,
      `2 ตัวเด่น (Top 6): ${data.topTwoDigits.map((p) => p.value).join(", ")} (โอกาสรวม ${formatChancePercent(data.twoDigitCombinedChance)})`,
      `3 ตัวเด่น (Top 4): ${data.topThreeDigits.map((t) => t.value).join(", ")} (โอกาสรวม ${formatChancePercent(data.threeDigitCombinedChance)})`,
      `อ้างอิงสถิติจริงถึงงวด ${latestDateTh} · Bayesian α=${data.alpha} + Markov + Geometric`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <Card>
      <CardContent className="space-y-7 p-6">
        {/* Sheet Header */}
        <div className="flex flex-col gap-4 border-b border-border/70 pb-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                <span className="size-1.5 rounded-full bg-primary" />
                {data.lotteryNameTh}
              </span>
              <span className="text-xs text-muted-foreground">
                จัดอันดับคงที่ (Deterministic)
              </span>
            </div>
            <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
              สรุปคำนวณสำหรับงวด {targetDateTh}
            </h2>
            <p className="text-xs text-muted-foreground">
              อ้างอิงจากงวดล่าสุด {latestDateTh} (2 ตัว:{" "}
              <strong className="tnum text-foreground">
                {data.latestTwoDigitNumbers.join(", ") || "—"}
              </strong>{" "}
              · 3 ตัว:{" "}
              <strong className="tnum text-foreground">
                {data.latestThreeDigitNumbers.join(", ") || "—"}
              </strong>
              ) · คำนวณแยกจากประวัติจริง 2 ตัว {data.twoDigitDrawCount} งวด และ 3
              ตัว {data.threeDigitDrawCount} งวด
            </p>
          </div>

          <Button
            type="button"
            size="sm"
            onClick={handleCopySummary}
            className="shrink-0"
          >
            {copied ? (
              <>
                <Check aria-hidden="true" className="size-3.5" /> คัดลอกสรุปแล้ว
              </>
            ) : (
              <>
                <Copy aria-hidden="true" className="size-3.5" /> คัดลอกสรุปงวดนี้
              </>
            )}
          </Button>
        </div>

        {/* Featured Selected Prize Section (e.g. รางวัลที่ 1 / เลขหน้า 3 ตัว / เลขท้าย 4 ตัว) */}
        {data.selectedPrizeRanking ? (
          <section className="space-y-3 rounded-xl border border-primary/25 bg-primary/[0.03] p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-primary">
                <span className="size-2 rounded-full bg-primary" />
                {data.selectedPrizeRanking.prizeNameTh} ({data.selectedPrizeRanking.digitCount} หลัก · Top{" "}
                {data.selectedPrizeRanking.picks.length})
              </h3>
              <span className="tnum text-xs text-muted-foreground">
                โอกาสออก {formatChancePercent(data.selectedPrizeRanking.singleChance)} / ชุด · รวม{" "}
                {data.selectedPrizeRanking.picks.length} ชุด ={" "}
                <strong className="text-primary">
                  {formatChancePercent(data.selectedPrizeRanking.combinedChance)}
                </strong>
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {data.selectedPrizeRanking.picks.map((item) => (
                <div
                  key={item.value}
                  className="flex flex-col justify-between gap-2.5 rounded-xl border border-border/80 bg-card p-4"
                >
                  <div className="flex items-baseline justify-between">
                    <span className="tnum text-xs font-medium text-muted-foreground">
                      #{item.rank}
                    </span>
                    <span className="tnum rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                      {item.scoreIndex.toFixed(2)}×
                    </span>
                  </div>

                  <p className="tnum text-2xl font-bold tracking-[0.14em] text-primary">
                    {item.value}
                  </p>

                  <div className="space-y-1 border-t border-border/60 pt-2">
                    <p className="tnum text-[11px] text-muted-foreground">
                      {item.reason}
                    </p>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="tnum text-muted-foreground">
                        {item.parityLabel}
                      </span>
                      <span className="tnum font-medium text-primary">
                        {formatChancePercent(item.theoreticalChance)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {/* Tier 1: Top 3 Running Digits */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <span className="size-2 rounded-full bg-primary" />
              1. เลขวิ่งเด่น 3 ตัว (0–9)
            </h3>
            <span className="tnum text-xs text-muted-foreground">
              โอกาสติด 2 ตัว{" "}
              {formatChancePercent(
                data.runningDigits[0]?.twoDigitAppearChance ?? 0.19,
              )}{" "}
              · ติด 3 ตัว{" "}
              {formatChancePercent(
                data.runningDigits[0]?.threeDigitAppearChance ?? 0.271,
              )}{" "}
              / หลัก
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {data.runningDigits.map((d) => (
              <div
                key={d.digit}
                className="flex items-center justify-between gap-4 rounded-xl border border-border/80 bg-background/60 p-4"
              >
                <div className="flex items-center gap-3.5">
                  <span className="tnum text-xs font-medium text-muted-foreground">
                    #{d.rank}
                  </span>
                  <span className="tnum text-3xl font-bold text-primary">
                    {d.digit}
                  </span>
                </div>
                <div className="space-y-0.5 text-right">
                  <p className="tnum text-xs font-semibold text-foreground">
                    ดัชนี {d.compositeLift.toFixed(2)}×
                  </p>
                  <p className="tnum text-[11px] text-muted-foreground">
                    Bayes {formatPercent(d.bayesPosterior, 1)} · Markov{" "}
                    {formatPercent(d.markovNextProb, 1)}
                  </p>
                  <p className="tnum text-[11px] text-muted-foreground">
                    {d.drawsSince === 0
                      ? "เพิ่งออกงวดล่าสุด"
                      : `ห่าง ${d.drawsSince} งวด`}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Tier 2: Top 6 Two-Digit Sets */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <span className="size-2 rounded-full bg-indigo-500" />
              2. ชุด 2 ตัวเด่น (Top 6 จาก 00–99)
            </h3>
            <span className="tnum text-xs text-muted-foreground">
              โอกาสออก {formatChancePercent(data.twoDigitSingleChance)} / ชุด ·
              รวม 6 ชุด ={" "}
              <strong className="text-primary">
                {formatChancePercent(data.twoDigitCombinedChance)}
              </strong>
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {data.topTwoDigits.map((item) => (
              <div
                key={item.value}
                className="flex flex-col justify-between gap-2.5 rounded-xl border border-border/80 bg-background/60 p-4"
              >
                <div className="flex items-baseline justify-between">
                  <span className="tnum text-xs font-medium text-muted-foreground">
                    #{item.rank}
                  </span>
                  <span className="tnum rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                    {item.scoreIndex.toFixed(2)}×
                  </span>
                </div>

                <p className="tnum text-3xl font-bold tracking-[0.14em] text-foreground">
                  {item.value}
                </p>

                <div className="space-y-1 border-t border-border/60 pt-2">
                  <p className="tnum text-[11px] text-muted-foreground">
                    {item.reason}
                  </p>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="tnum text-muted-foreground">
                      {item.historyCount > 0
                        ? `เคยออก ${item.historyCount} ครั้ง`
                        : "ยังไม่เคยออก"}
                    </span>
                    <span className="tnum font-medium text-primary">
                      {formatChancePercent(item.theoreticalChance)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Tier 3: Top 4 Three-Digit Sets */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <span className="size-2 rounded-full bg-teal-500" />
              3. ชุด 3 ตัวเด่น (Top 4 จาก 000–999)
            </h3>
            <span className="tnum text-xs text-muted-foreground">
              โอกาสออก {formatChancePercent(data.threeDigitSingleChance)} / ชุด ·
              รวม 4 ชุด ={" "}
              <strong className="text-primary">
                {formatChancePercent(data.threeDigitCombinedChance)}
              </strong>
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {data.topThreeDigits.map((item) => (
              <div
                key={item.value}
                className="flex flex-col justify-between gap-2.5 rounded-xl border border-border/80 bg-background/60 p-4"
              >
                <div className="flex items-baseline justify-between">
                  <span className="tnum text-xs font-medium text-muted-foreground">
                    #{item.rank}
                  </span>
                  <span className="tnum rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                    {item.scoreIndex.toFixed(2)}×
                  </span>
                </div>

                <p className="tnum text-3xl font-bold tracking-[0.14em] text-foreground">
                  {item.value}
                </p>

                <div className="space-y-1 border-t border-border/60 pt-2">
                  <p className="tnum text-[11px] text-muted-foreground">
                    {item.reason}
                  </p>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="tnum text-muted-foreground">
                      {item.parityLabel}
                    </span>
                    <span className="tnum font-medium text-primary">
                      {formatChancePercent(item.theoreticalChance)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Transparent Method Breakdown */}
        <div className="rounded-xl border border-border/70 bg-muted/30 p-4">
          <button
            type="button"
            onClick={() => setShowMethod((v) => !v)}
            aria-expanded={showMethod}
            className="flex w-full items-center justify-between text-xs font-medium text-foreground"
          >
            <span>ที่มาและสูตรคำนวณสำหรับงวด {targetDateTh}</span>
            {showMethod ? (
              <ChevronUp aria-hidden="true" className="size-4 text-muted-foreground" />
            ) : (
              <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground" />
            )}
          </button>

          {showMethod ? (
            <div className="mt-3 space-y-2 border-t border-border/60 pt-3 text-xs leading-relaxed text-muted-foreground">
              <p>
                <strong className="text-foreground">1. Bayesian (45%):</strong>{" "}
                ใช้ Dirichlet prior α = {data.alpha} ปรับสมดุลความถี่หลัก 0–9
                จากประวัติจริง (2 ตัว {data.twoDigitDrawCount} งวด, 3 ตัว{" "}
                {data.threeDigitDrawCount} งวด)
              </p>
              <p>
                <strong className="text-foreground">2. Markov Chain (30%):</strong>{" "}
                คำนวณความน่าจะเป็นเปลี่ยนผ่านต่อจากงวดล่าสุด {latestDateTh}
                {data.parityHintTwoDigit ? ` · 2 ตัว: ${data.parityHintTwoDigit}` : ""}
              </p>
              <p>
                <strong className="text-foreground">3. Geometric Gap (25%):</strong>{" "}
                ประเมินระยะห่างงวดที่ไม่มาด้วย P(G ≥ g) และคัดช่วงผลรวมหลักปกติ (2 ตัว:{" "}
                {data.sumRangeTwoDigit.min}–{data.sumRangeTwoDigit.max}, 3 ตัว:{" "}
                {data.sumRangeThreeDigit.min}–{data.sumRangeThreeDigit.max})
              </p>
              <p>
                <strong className="text-foreground">4. ความน่าจะเป็นจริง:</strong>{" "}
                ทุกหมายเลขยังมีโอกาสออกรางวัลเท่ากันทุกงวด (2 ตัว 1% ต่อชุด, 3 ตัว{" "}
                {formatChancePercent(data.threeDigitSingleChance)} ต่อชุด)
                ดัชนี (×) คือระดับความสอดคล้องกับสถิติย้อนหลังเท่านั้น
              </p>
            </div>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
