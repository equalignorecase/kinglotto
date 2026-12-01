"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { LOTTERIES, type LotterySlug } from "@/lib/lotteries";
import { cn } from "@/lib/utils";

const QUICK_PRIZES: Record<LotterySlug, string[]> = {
  "thai-government": [
    "last-two-digit",
    "last-three-digit",
    "first-three-digit",
    "first-prize",
  ],
  "lao-lottery": ["last-two-digit", "last-three-digit", "last-four-digit"],
};

const QUICK_WINDOWS = [
  { value: "20", label: "20 งวด" },
  { value: "50", label: "50 งวด" },
  { value: "all", label: "ทั้งหมด" },
] as const;

export function QuickAnalyzerControls({
  lottery,
  prize,
  windowValue,
}: {
  lottery: LotterySlug;
  prize: string;
  windowValue: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const definition = LOTTERIES[lottery];
  const prizeList = QUICK_PRIZES[lottery]
    .map((slug) => definition.prizes.find((p) => p.slug === slug))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  function navigate(next: {
    lottery?: LotterySlug;
    prize?: string;
    window?: string;
  }) {
    const targetLottery = next.lottery ?? lottery;
    const targetPrize =
      next.lottery && next.lottery !== lottery
        ? LOTTERIES[next.lottery].defaultPrizeSlug
        : (next.prize ?? prize);
    const targetWindow = next.window ?? windowValue;

    const params = new URLSearchParams();
    params.set("lottery", targetLottery);
    params.set("prize", targetPrize);
    params.set("window", targetWindow);

    startTransition(() => {
      router.push(`/?${params.toString()}`, { scroll: false });
    });
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-2">
        {/* Lottery segmented control */}
        <div
          role="tablist"
          aria-label="เลือกประเภทหวย"
          className="inline-flex rounded-xl bg-muted/80 p-1"
        >
          {(["thai-government", "lao-lottery"] as const).map((slug) => {
            const active = slug === lottery;
            return (
              <button
                key={slug}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => navigate({ lottery: slug })}
                className={cn(
                  "rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all duration-150",
                  active
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {LOTTERIES[slug].shortNameTh}
              </button>
            );
          })}
        </div>

        <span
          aria-hidden="true"
          className="hidden h-5 w-px bg-border/80 sm:inline-block"
        />

        {/* Prize pills */}
        <div className="flex flex-wrap items-center gap-1">
          {prizeList.map((item) => {
            const active = item.slug === prize;
            return (
              <button
                key={item.slug}
                type="button"
                onClick={() => navigate({ prize: item.slug })}
                className={cn(
                  "rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors duration-150",
                  active
                    ? "bg-primary/[0.1] font-semibold text-primary"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                )}
              >
                {item.nameTh}
              </button>
            );
          })}
        </div>
      </div>

      {/* Window selector */}
      <div className="flex items-center gap-1.5">
        {isPending ? (
          <Loader2
            aria-hidden="true"
            className="size-3.5 animate-spin text-muted-foreground"
          />
        ) : null}
        <div className="inline-flex rounded-xl bg-muted/70 p-0.5">
          {QUICK_WINDOWS.map((item) => {
            const active = item.value === windowValue;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => navigate({ window: item.value })}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-xs font-medium transition-all duration-150",
                  active
                    ? "bg-card text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
