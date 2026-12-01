"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, RefreshCw, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { syncLatestDrawsAction, type SyncActionResult } from "@/app/actions";
import type { LotterySlug } from "@/lib/lotteries";
import { cn } from "@/lib/utils";

export function SyncNowButton({
  lottery,
  size = "sm",
  variant = "outline",
  className,
}: {
  lottery?: LotterySlug;
  size?: "sm" | "default";
  variant?: "outline" | "default" | "secondary";
  className?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<SyncActionResult | null>(null);

  function handleSync() {
    setFeedback(null);
    startTransition(async () => {
      const result = await syncLatestDrawsAction(lottery);
      setFeedback(result);
      if (result.ok) {
        router.refresh();
      }
    });
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <Button
        type="button"
        size={size}
        variant={variant}
        onClick={handleSync}
        disabled={isPending}
      >
        <RefreshCw className={cn("size-3.5", isPending && "animate-spin")} />
        {isPending ? "กำลังอัปเดต..." : "อัปเดตผลล่าสุด"}
      </Button>
      {feedback ? (
        <span
          className={cn(
            "inline-flex items-center gap-1 text-xs",
            feedback.ok ? "text-emerald-600 dark:text-emerald-400" : "text-destructive",
          )}
        >
          {feedback.ok ? (
            <Check className="size-3.5 shrink-0" />
          ) : (
            <AlertCircle className="size-3.5 shrink-0" />
          )}
          {feedback.message}
        </span>
      ) : null}
    </div>
  );
}
