import type { CountEntry } from "@/lib/analytics/types";
import { cn } from "@/lib/utils";

function intensity(count: number, max: number): number {
  if (count <= 0 || max <= 0) return 0;
  return 0.07 + (count / max) * 0.83;
}

export function PairHeatmap({
  entries,
  className,
}: {
  entries: CountEntry[];
  className?: string;
}) {
  const sorted = [...entries].sort((a, b) => a.value.localeCompare(b.value));
  const max = Math.max(...sorted.map((entry) => entry.count), 1);

  return (
    <div className={cn("space-y-3", className)}>
      <div className="overflow-x-auto scrollbar-thin">
        <div className="grid min-w-[560px] grid-cols-10 gap-1">
          {sorted.map((entry) => {
            const alpha = intensity(entry.count, max);
            const strong = alpha > 0.55;
            return (
              <div
                key={entry.value}
                title={`${entry.value}: ${entry.count.toLocaleString("th-TH")} ครั้ง (${(entry.relative * 100).toFixed(2)}%)`}
                className="flex aspect-square flex-col items-center justify-center rounded-md border border-border/60 transition-transform hover:scale-[1.04]"
                style={{
                  backgroundColor:
                    alpha > 0
                      ? `color-mix(in oklab, var(--primary) ${Math.round(alpha * 100)}%, transparent)`
                      : "var(--muted)",
                  color: strong ? "var(--primary-foreground)" : "var(--foreground)",
                }}
              >
                <span className="tnum text-[11px] font-semibold leading-none">
                  {entry.value}
                </span>
                <span className="tnum mt-1 text-[9px] leading-none opacity-70">
                  {entry.count}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="flex items-center justify-end gap-2 text-[10px] text-muted-foreground">
        <span>น้อย</span>
        <div className="flex gap-0.5">
          {[0.1, 0.3, 0.5, 0.7, 0.9].map((value) => (
            <span
              key={value}
              className="size-3 rounded-[3px] border border-border/60"
              style={{
                backgroundColor: `color-mix(in oklab, var(--primary) ${Math.round(value * 100)}%, transparent)`,
              }}
            />
          ))}
        </div>
        <span>มาก</span>
      </div>
    </div>
  );
}

export function positionLabel(digitCount: number, position: number): string {
  const labels: Record<number, string[]> = {
    2: ["สิบ", "หน่วย"],
    3: ["ร้อย", "สิบ", "หน่วย"],
    4: ["พัน", "ร้อย", "สิบ", "หน่วย"],
    5: ["หมื่น", "พัน", "ร้อย", "สิบ", "หน่วย"],
    6: ["แสน", "หมื่น", "พัน", "ร้อย", "สิบ", "หน่วย"],
  };
  return labels[digitCount]?.[position] ?? `หลักที่ ${position + 1}`;
}

export function PositionHeatmap({
  byPosition,
  digitCount,
}: {
  byPosition: Array<{
    position: number;
    total: number;
    entries: CountEntry[];
  }>;
  digitCount: number;
}) {
  const max = Math.max(
    ...byPosition.flatMap((position) =>
      position.entries.map((entry) => entry.count),
    ),
    1,
  );

  return (
    <div className="overflow-x-auto scrollbar-thin">
      <div className="min-w-[620px]">
        <div className="grid grid-cols-[80px_repeat(10,minmax(0,1fr))] gap-1">
          <div />
          {Array.from({ length: 10 }, (_, digit) => (
            <div
              key={digit}
              className="pb-1 text-center text-[10px] font-medium text-muted-foreground"
            >
              {digit}
            </div>
          ))}

          {byPosition.map((position) => (
            <div key={position.position} className="contents">
              <div className="flex items-center text-[11px] text-muted-foreground">
                {positionLabel(digitCount, position.position)}
              </div>
              {position.entries.map((entry) => {
                const alpha = intensity(entry.count, max);
                const strong = alpha > 0.55;
                return (
                  <div
                    key={`${position.position}-${entry.value}`}
                    title={`หลัก${positionLabel(digitCount, position.position)} เลข ${entry.value}: ${entry.count.toLocaleString("th-TH")} ครั้ง`}
                    className="flex h-10 items-center justify-center rounded-md border border-border/60"
                    style={{
                      backgroundColor:
                        alpha > 0
                          ? `color-mix(in oklab, var(--primary) ${Math.round(alpha * 100)}%, transparent)`
                          : "var(--muted)",
                      color: strong
                        ? "var(--primary-foreground)"
                        : "var(--foreground)",
                    }}
                  >
                    <span className="tnum text-[11px] font-medium">
                      {entry.count}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
