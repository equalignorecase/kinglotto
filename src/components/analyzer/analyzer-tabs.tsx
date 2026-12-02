"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

export type AnalyzerTabKey =
  | "this-draw"
  | "replay"
  | "picks"
  | "hot-cold"
  | "patterns"
  | "probability";

const TABS: Array<{ key: AnalyzerTabKey; label: string }> = [
  { key: "this-draw", label: "คำนวณงวดนี้" },
  { key: "replay", label: "ประวัติคำนวณย้อนหลัง" },
  { key: "picks", label: "สุ่ม / ปรับแต่งชุดเลข" },
  { key: "hot-cold", label: "เลขร้อน · เย็น · หายนาน" },
  { key: "patterns", label: "คู่–คี่ & รูปแบบ" },
  { key: "probability", label: "ความน่าจะเป็น" },
];

export function AnalyzerTabs({
  thisDrawPanel,
  replayPanel,
  picksPanel,
  hotColdPanel,
  patternsPanel,
  probabilityPanel,
}: {
  thisDrawPanel: React.ReactNode;
  replayPanel: React.ReactNode;
  picksPanel: React.ReactNode;
  hotColdPanel: React.ReactNode;
  patternsPanel: React.ReactNode;
  probabilityPanel: React.ReactNode;
}) {
  const [active, setActive] = useState<AnalyzerTabKey>("this-draw");

  return (
    <div className="space-y-5">
      <div
        role="tablist"
        aria-label="หมวดการวิเคราะห์"
        className="flex items-center gap-1 overflow-x-auto border-b border-border/80 scrollbar-thin"
      >
        {TABS.map((tab) => {
          const isActive = active === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActive(tab.key)}
              className={cn(
                "relative whitespace-nowrap px-3.5 pb-3 pt-1 text-sm font-medium transition-colors duration-150",
                isActive
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
              {isActive ? (
                <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-primary" />
              ) : null}
            </button>
          );
        })}
      </div>

      <div role="tabpanel">
        {active === "this-draw"
          ? thisDrawPanel
          : active === "replay"
            ? replayPanel
            : active === "picks"
              ? picksPanel
              : active === "hot-cold"
                ? hotColdPanel
                : active === "patterns"
                  ? patternsPanel
                  : probabilityPanel}
      </div>
    </div>
  );
}
