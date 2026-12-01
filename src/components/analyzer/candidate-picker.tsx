"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Ban,
  Check,
  Copy,
  Lock,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  computeHitChance,
  formatChancePercent,
  generateCandidateSets,
  type CandidateStatsContext,
  type CandidateStrategy,
} from "@/lib/analytics/candidates";
import { cn } from "@/lib/utils";

const STRATEGY_META: Array<{
  value: CandidateStrategy;
  label: string;
  desc: string;
  dotClass: string;
}> = [
  {
    value: "probability",
    label: "ความน่าจะเป็น (Bayes+Markov)",
    desc: "ผสาน Bayesian α=5 (45%) + Markov จากงวดล่าสุด (30%) + Geometric ระยะห่าง (25%)",
    dotClass: "bg-primary",
  },
  {
    value: "balanced",
    label: "สมดุลสถิติ",
    desc: "ผสมหลักเด่นให้สอดคล้องกับคู่-คี่และช่วงผลรวมที่พบบ่อย",
    dotClass: "bg-indigo-500",
  },
  {
    value: "hot",
    label: "ตามเลขร้อน",
    desc: "ให้น้ำหนักกับเลขและหลักที่ออกบ่อยในช่วงนี้",
    dotClass: "bg-orange-500",
  },
  {
    value: "overdue",
    label: "ดักเลขหายนาน",
    desc: "ให้น้ำหนักกับเลขและหลักที่เว้นช่วงไม่ออกนานสุด",
    dotClass: "bg-rose-500",
  },
];

const COUNT_OPTIONS = [3, 6, 10] as const;
const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;

type DigitRule = "neutral" | "include" | "exclude";

export function CandidatePicker({
  context,
}: {
  context: CandidateStatsContext;
}) {
  const storageKey = `kinglotto:pins:${context.lotterySlug}:${context.prizeSlug}`;

  const [strategy, setStrategy] = useState<CandidateStrategy>("probability");
  const [count, setCount] = useState<number>(6);
  const [seed, setSeed] = useState<number>(1);
  const [showFilters, setShowFilters] = useState<boolean>(false);
  const [digitRules, setDigitRules] = useState<Record<string, DigitRule>>({});
  const [pinned, setPinned] = useState<string[]>([]);
  const [copiedMode, setCopiedMode] = useState<"pinned" | "all" | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as unknown;
          if (Array.isArray(parsed)) {
            setPinned(
              parsed.filter(
                (item): item is string =>
                  typeof item === "string" &&
                  item.length === context.digitCount,
              ),
            );
            return;
          }
        }
      } catch {
        // Ignore corrupted localStorage
      }
      setPinned([]);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [storageKey, context.digitCount]);

  function savePinned(next: string[]) {
    setPinned(next);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }

  const includeDigits = useMemo(
    () =>
      Object.entries(digitRules)
        .filter(([, rule]) => rule === "include")
        .map(([digit]) => digit),
    [digitRules],
  );

  const excludeDigits = useMemo(
    () =>
      Object.entries(digitRules)
        .filter(([, rule]) => rule === "exclude")
        .map(([digit]) => digit),
    [digitRules],
  );

  const generated = useMemo(
    () =>
      generateCandidateSets(context, {
        strategy,
        count,
        seed,
        includeDigits,
        excludeDigits,
      }),
    [context, strategy, count, seed, includeDigits, excludeDigits],
  );

  function cycleDigitRule(digit: string) {
    setDigitRules((prev) => {
      const current = prev[digit] ?? "neutral";
      if (current === "neutral") {
        if (includeDigits.length >= context.digitCount) {
          return { ...prev, [digit]: "exclude" };
        }
        return { ...prev, [digit]: "include" };
      }
      if (current === "include") {
        return { ...prev, [digit]: "exclude" };
      }
      const next = { ...prev };
      delete next[digit];
      return next;
    });
  }

  function togglePin(value: string) {
    if (pinned.includes(value)) {
      savePinned(pinned.filter((item) => item !== value));
    } else {
      savePinned([...pinned, value]);
    }
  }

  async function copyNumbers(numbers: string[], mode: "pinned" | "all") {
    if (numbers.length === 0) return;
    const text = `${context.lotteryNameTh} · ${context.prizeNameTh}: ${numbers.join(", ")}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(mode);
      window.setTimeout(() => setCopiedMode(null), 2000);
    } catch {
      // Clipboard API unavailable
    }
  }

  const activeMeta = STRATEGY_META.find((m) => m.value === strategy)!;
  const activeFilterCount = includeDigits.length + excludeDigits.length;
  const singleChance = computeHitChance(
    context.digitCount,
    context.picksPerDraw,
    1,
  );
  const pinnedCombinedChance = computeHitChance(
    context.digitCount,
    context.picksPerDraw,
    pinned.length,
  );
  const displayedCombinedChance = computeHitChance(
    context.digitCount,
    context.picksPerDraw,
    generated.items.length,
  );

  return (
    <Card>
      <CardContent className="space-y-6 p-6">
        {/* Clean Swiss Header + Actions */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-base font-semibold tracking-tight">
                {context.prizeNameTh}
              </h2>
              <span className="tnum rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                โอกาสออก {formatChancePercent(singleChance)} / ชุด
              </span>
            </div>
            <p className="text-xs text-muted-foreground">{activeMeta.desc}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-muted/80 p-0.5">
              {COUNT_OPTIONS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setCount(n)}
                  className={cn(
                    "tnum rounded-md px-2.5 py-1 text-xs font-medium transition-all duration-150",
                    count === n
                      ? "bg-card text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {n}
                </button>
              ))}
            </div>

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setShowFilters((v) => !v)}
              className={cn(
                activeFilterCount > 0 && "border-primary/40 text-primary",
              )}
            >
              <SlidersHorizontal aria-hidden="true" className="size-3.5" />
              กรองหลัก
              {activeFilterCount > 0 ? (
                <span className="tnum ml-1 rounded-full bg-primary/15 px-1.5 text-[10px] font-semibold text-primary">
                  {activeFilterCount}
                </span>
              ) : null}
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={() => setSeed((s) => s + 1)}
            >
              <Shuffle aria-hidden="true" className="size-3.5" /> สุ่มชุดใหม่
            </Button>
          </div>
        </div>

        {/* Minimal Strategy Pills with semantic dots */}
        <div className="flex flex-wrap items-center gap-2">
          {STRATEGY_META.map((item) => {
            const active = item.value === strategy;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => {
                  setStrategy(item.value);
                  setSeed(1);
                }}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all duration-150",
                  active
                    ? "border-foreground/20 bg-foreground/[0.05] font-semibold text-foreground"
                    : "border-transparent bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn("size-2 rounded-full", item.dotClass)}
                />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Optional Digit Lock / Exclude Bar */}
        {showFilters ? (
          <div className="space-y-3 rounded-xl border border-border/80 bg-muted/30 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
                <span className="font-medium text-foreground">
                  ล็อก / ตัดหลัก 0–9
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="size-2 rounded-full bg-emerald-500" /> กด 1
                  ครั้ง = ต้องมี
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="size-2 rounded-full bg-rose-500" /> กด 2 ครั้ง
                  = ตัดออก
                </span>
              </div>
              {activeFilterCount > 0 ? (
                <button
                  type="button"
                  onClick={() => setDigitRules({})}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw aria-hidden="true" className="size-3" /> ล้าง
                </button>
              ) : null}
            </div>

            <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
              {DIGITS.map((digit) => {
                const rule = digitRules[digit] ?? "neutral";
                return (
                  <button
                    key={digit}
                    type="button"
                    onClick={() => cycleDigitRule(digit)}
                    className={cn(
                      "tnum flex h-9 items-center justify-center gap-1 rounded-lg border text-sm font-semibold transition-colors duration-150",
                      rule === "include"
                        ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : rule === "exclude"
                          ? "border-rose-500/50 bg-rose-500/10 text-rose-600 line-through dark:text-rose-400"
                          : "border-border/80 bg-card text-foreground hover:border-foreground/30",
                    )}
                  >
                    {rule === "include" ? (
                      <Lock aria-hidden="true" className="size-3" />
                    ) : null}
                    {rule === "exclude" ? (
                      <Ban aria-hidden="true" className="size-3" />
                    ) : null}
                    {digit}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {generated.warning ? (
          <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
            {generated.warning}
          </p>
        ) : null}

        {/* Spacious Minimal Number Grid */}
        {generated.items.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {generated.items.map((item) => {
              const isPinned = pinned.includes(item.value);
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => togglePin(item.value)}
                  className={cn(
                    "group flex flex-col justify-between gap-3 rounded-xl border p-4 text-left transition-all duration-150",
                    isPinned
                      ? "border-emerald-500/60 bg-emerald-500/[0.04]"
                      : "border-border/80 bg-background/50 hover:border-primary/40 hover:bg-card",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "tnum font-semibold tracking-[0.12em] text-foreground",
                        context.digitCount >= 6
                          ? "text-xl"
                          : context.digitCount >= 4
                            ? "text-2xl"
                            : "text-3xl",
                      )}
                    >
                      {item.value}
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 text-[11px] font-medium transition-colors",
                        isPinned
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-muted-foreground group-hover:text-primary",
                      )}
                    >
                      {isPinned ? (
                        <>
                          <span className="size-2 rounded-full bg-emerald-500" />
                          เลือกแล้ว
                        </>
                      ) : (
                        "+ เลือก"
                      )}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                      {item.tags.map((tag, i) => (
                        <span key={tag} className="tnum inline-flex items-center gap-1.5">
                          {i > 0 ? (
                            <span aria-hidden="true" className="opacity-40">
                              ·
                            </span>
                          ) : null}
                          {tag}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2 text-[11px]">
                      <span className="tnum truncate text-muted-foreground">
                        {item.historyLabel}
                      </span>
                      <span className="tnum flex shrink-0 items-center gap-1.5 font-medium">
                        {strategy === "probability" ? (
                          <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                            {item.probabilityIndex.toFixed(2)}×
                          </span>
                        ) : null}
                        <span className="text-primary">
                          {formatChancePercent(item.theoreticalChance)}
                        </span>
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Quiet Shortlist & Copy Strip */}
        <div className="flex flex-col gap-3 rounded-xl border border-border/80 bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-foreground">
                ชุดที่เลือกไว้ ({pinned.length})
              </span>
              {pinned.length > 0 ? (
                <span className="tnum inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                  <span className="size-1.5 rounded-full bg-emerald-500" />
                  โอกาสถูกรวม {formatChancePercent(pinnedCombinedChance)}
                </span>
              ) : generated.items.length > 0 ? (
                <span className="tnum text-muted-foreground">
                  โอกาสรวม {generated.items.length} ชุดที่แสดง:{" "}
                  {formatChancePercent(displayedCombinedChance)}
                </span>
              ) : null}
            </div>

            {pinned.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {pinned.map((num) => (
                  <span
                    key={num}
                    className="tnum inline-flex items-center gap-1 rounded-lg border border-border/80 bg-card px-2.5 py-0.5 text-xs font-semibold"
                  >
                    {num}
                    <button
                      type="button"
                      onClick={() => togglePin(num)}
                      aria-label={`เอา ${num} ออก`}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <X aria-hidden="true" className="size-3" />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                คลิกที่การ์ดตัวเลขด้านบนเพื่อเก็บชุดที่ชอบไว้คัดลอกทีเดียว
              </p>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {pinned.length > 0 ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => copyNumbers(pinned, "pinned")}
                >
                  {copiedMode === "pinned" ? (
                    <>
                      <Check aria-hidden="true" className="size-3.5" /> คัดลอกแล้ว
                    </>
                  ) : (
                    <>
                      <Copy aria-hidden="true" className="size-3.5" /> คัดลอก (
                      {pinned.length})
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => savePinned([])}
                >
                  <Trash2 aria-hidden="true" className="size-3.5" /> ล้าง
                </Button>
              </>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={generated.items.length === 0}
                onClick={() =>
                  copyNumbers(
                    generated.items.map((i) => i.value),
                    "all",
                  )
                }
              >
                {copiedMode === "all" ? (
                  <>
                    <Check aria-hidden="true" className="size-3.5" /> คัดลอกแล้ว
                  </>
                ) : (
                  <>
                    <Copy aria-hidden="true" className="size-3.5" /> คัดลอกทั้งหมด
                  </>
                )}
              </Button>
            )}
          </div>
        </div>

        <p className="text-[11px] text-muted-foreground">
          คำนวณจากสถิติย้อนหลัง {context.drawCount} งวดเพื่อช่วยกรองตัวเลขเท่านั้น
          ทุกหมายเลขมีโอกาสออกเท่ากันทางคณิตศาสตร์
        </p>
      </CardContent>
    </Card>
  );
}
