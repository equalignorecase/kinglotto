"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { ReplayHistorySummary } from "@/lib/analytics/replay";
import { cn, formatPercent, formatThaiDate } from "@/lib/utils";

type FilterMode = "all" | "any" | "exact";

export function ReplayHistoryPanel({
  data,
}: {
  data: ReplayHistorySummary;
}) {
  const [filter, setFilter] = useState<FilterMode>("all");

  const filteredEntries = data.entries.filter((entry) => {
    if (filter === "exact") return entry.exactHit;
    if (filter === "any") return entry.anyHit;
    return true;
  });

  if (data.evaluatedCount === 0) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm text-muted-foreground">
          ต้องมีข้อมูลย้อนหลังอย่างน้อย 6 งวดขึ้นไปเพื่อจำลองประวัติการคำนวณ
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      {/* 3 Minimal KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="space-y-1.5 p-5">
            <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <span className="size-2 rounded-full bg-primary" />
              เลขวิ่ง 3 ตัวเข้า 2 ตัวล่าง
            </p>
            <p className="tnum text-2xl font-semibold">
              {data.runningInTwoHits} / {data.evaluatedCount}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                งวด ({formatPercent(data.runningInTwoRate, 1)})
              </span>
            </p>
            <p className="tnum text-xs text-muted-foreground">
              ค่าคาดหวังตามทฤษฎี {formatPercent(data.runningInTwoTheoretical, 1)} ·
              เข้า 3 ตัว {data.runningInThreeHits}/{data.evaluatedCount} งวด (
              {formatPercent(data.runningInThreeRate, 0)})
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1.5 p-5">
            <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <span className="size-2 rounded-full bg-emerald-500" />
              ชุด 2 ตัวเด่น (Top 6) เข้าตรง
            </p>
            <p className="tnum text-2xl font-semibold">
              {data.twoDigitHits} / {data.evaluatedCount}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                งวด ({formatPercent(data.twoDigitRate, 1)})
              </span>
            </p>
            <p className="tnum text-xs text-muted-foreground">
              ค่าคาดหวังตามทฤษฎี {formatPercent(data.twoDigitTheoretical, 1)}{" "}
              ต่องวด (6 ใน 100)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1.5 p-5">
            <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <span className="size-2 rounded-full bg-teal-500" />
              ชุด 3 ตัวเด่น (Top 4) เข้าตรง
            </p>
            <p className="tnum text-2xl font-semibold">
              {data.threeDigitHits} / {data.evaluatedCount}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                งวด ({formatPercent(data.threeDigitRate, 1)})
              </span>
            </p>
            <p className="tnum text-xs text-muted-foreground">
              ค่าคาดหวังตามทฤษฎี {formatPercent(data.threeDigitTheoretical, 2)}{" "}
              ต่องวด
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Comparison Table */}
      <Card>
        <CardContent className="space-y-4 p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <h3 className="text-sm font-semibold">
                ประวัติคำนวณย้อนหลัง {data.evaluatedCount} งวดล่าสุด (
                {data.lotteryNameTh})
              </h3>
              <p className="text-xs text-muted-foreground">
                Walk-forward Replay: ทุกงวดใช้เฉพาะข้อมูลก่อนวันออกรางวัล (
                {data.windowLabel}) ไม่มีข้อมูลอนาคตปนเปื้อน
              </p>
            </div>

            <div className="inline-flex rounded-xl bg-muted/80 p-0.5">
              {(
                [
                  { key: "all", label: `ทั้งหมด (${data.evaluatedCount})` },
                  { key: "any", label: `เข้า (${data.anyHitCount})` },
                  { key: "exact", label: `เข้า 2–3 ตัวตรง (${data.exactHitCount})` },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setFilter(opt.key)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs font-medium transition-all duration-150",
                    filter === opt.key
                      ? "bg-card text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {filteredEntries.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              ไม่มีงวดที่ตรงกับตัวกรองนี้ในช่วง {data.evaluatedCount} งวดล่าสุด
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[120px]">งวดวันที่</TableHead>
                    <TableHead className="min-w-[130px]">ผลจริงที่ออก</TableHead>
                    <TableHead className="min-w-[125px]">
                      เลขวิ่งเด่น (3)
                    </TableHead>
                    <TableHead className="min-w-[230px]">
                      ชุด 2 ตัวเด่น (Top 6)
                    </TableHead>
                    <TableHead className="min-w-[200px]">
                      ชุด 3 ตัวเด่น (Top 4)
                    </TableHead>
                    <TableHead className="min-w-[120px] text-right">
                      สรุปผล
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredEntries.map((entry, idx) => {
                    const matchedTwoSet = new Set(entry.matchedTwo);
                    const matchedThreeSet = new Set(entry.matchedThree);
                    const matchedRunTwoSet = new Set(entry.matchedRunningInTwo);
                    const matchedRunThreeSet = new Set(
                      entry.matchedRunningInThree,
                    );

                    const statusBadge =
                      entry.matchedTwo.length > 0 &&
                      entry.matchedThree.length > 0
                        ? {
                            label: "เข้า 2+3 ตัวตรง",
                            cls: "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
                          }
                        : entry.matchedTwo.length > 0
                          ? {
                              label: `เข้า 2 ตัว (${entry.matchedTwo.join(",")})`,
                              cls: "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
                            }
                          : entry.matchedThree.length > 0
                            ? {
                                label: `เข้า 3 ตัว (${entry.matchedThree.join(",")})`,
                                cls: "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
                              }
                            : entry.matchedRunningInTwo.length > 0
                              ? {
                                  label: `เข้าวิ่งล่าง (${entry.matchedRunningInTwo.join(",")})`,
                                  cls: "border-primary/30 bg-primary/10 text-primary",
                                }
                              : entry.matchedRunningInThree.length > 0
                                ? {
                                    label: `เข้าวิ่ง 3 ตัว (${entry.matchedRunningInThree.join(",")})`,
                                    cls: "border-border bg-muted/70 text-foreground",
                                  }
                                : {
                                    label: "ไม่เข้า",
                                    cls: "border-transparent bg-muted/50 text-muted-foreground",
                                  };

                    return (
                      <TableRow key={entry.drawDate}>
                        <TableCell className="align-top">
                          <div className="space-y-0.5">
                            <p className="tnum text-xs font-semibold">
                              {formatThaiDate(entry.drawDate)}
                            </p>
                            <p className="tnum text-[10px] text-muted-foreground">
                              {idx === 0 && filter === "all"
                                ? "งวดล่าสุด · "
                                : ""}
                              ใช้ {entry.trainingTwoCount} งวดก่อน
                            </p>
                          </div>
                        </TableCell>

                        <TableCell className="align-top">
                          <div className="space-y-1">
                            <p className="tnum text-xs">
                              <span className="text-muted-foreground">2 ตัว: </span>
                              <strong className="text-foreground">
                                {entry.actualTwo.join(", ") || "—"}
                              </strong>
                            </p>
                            <p className="tnum text-[11px] text-muted-foreground">
                              3 ตัว:{" "}
                              <span className="font-medium text-foreground">
                                {entry.actualThree.join(", ") || "—"}
                              </span>
                            </p>
                          </div>
                        </TableCell>

                        <TableCell className="align-top">
                          <div className="flex flex-wrap gap-1">
                            {entry.predictedRunning.map((d) => {
                              const hitTwo = matchedRunTwoSet.has(d);
                              const hitThree = matchedRunThreeSet.has(d);
                              return (
                                <span
                                  key={d}
                                  title={
                                    hitTwo
                                      ? "เข้าหลัก 2 ตัวล่าง"
                                      : hitThree
                                        ? "เข้าหลัก 3 ตัวท้าย"
                                        : "ไม่เข้า"
                                  }
                                  className={cn(
                                    "tnum inline-flex size-7 items-center justify-center rounded-md border text-xs font-semibold",
                                    hitTwo
                                      ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                      : hitThree
                                        ? "border-primary/40 bg-primary/10 text-primary"
                                        : "border-border/70 bg-background text-muted-foreground",
                                  )}
                                >
                                  {d}
                                </span>
                              );
                            })}
                          </div>
                        </TableCell>

                        <TableCell className="align-top">
                          <div className="flex flex-wrap gap-1">
                            {entry.predictedTwo.map((num) => {
                              const hit = matchedTwoSet.has(num);
                              return (
                                <span
                                  key={num}
                                  className={cn(
                                    "tnum inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium",
                                    hit
                                      ? "border-emerald-600 bg-emerald-600 font-bold text-white"
                                      : "border-border/70 bg-background text-foreground",
                                  )}
                                >
                                  {num}
                                </span>
                              );
                            })}
                          </div>
                        </TableCell>

                        <TableCell className="align-top">
                          <div className="flex flex-wrap gap-1">
                            {entry.predictedThree.map((num) => {
                              const hit = matchedThreeSet.has(num);
                              return (
                                <span
                                  key={num}
                                  className={cn(
                                    "tnum inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium",
                                    hit
                                      ? "border-emerald-600 bg-emerald-600 font-bold text-white"
                                      : "border-border/70 bg-background text-foreground",
                                  )}
                                >
                                  {num}
                                </span>
                              );
                            })}
                          </div>
                        </TableCell>

                        <TableCell className="align-top text-right">
                          <span
                            className={cn(
                              "tnum inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap",
                              statusBadge.cls,
                            )}
                          >
                            {statusBadge.label}
                          </span>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          <p className="text-[11px] leading-relaxed text-muted-foreground">
            สีเขียวเข้ม = เข้าเลขตรง (2 ตัวหรือ 3 ตัว), สีเขียวอ่อน = เลขวิ่งเข้า 2 ตัวล่าง,
            สีน้ำเงิน = เลขวิ่งเข้า 3 ตัวท้าย · ใช้เพื่อตรวจสอบความเที่ยงตรงของสูตรย้อนหลังอย่างโปร่งใส
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
