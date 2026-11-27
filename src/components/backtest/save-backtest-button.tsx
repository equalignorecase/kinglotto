"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LotterySlug } from "@/lib/lotteries";
import type { BacktestStrategy } from "@/lib/analytics";

export function SaveBacktestButton({
  lotterySlug,
  prizeSlug,
  trainingWindow,
  evaluationDraws,
  selectionSize,
  strategy,
  seed,
}: {
  lotterySlug: LotterySlug;
  prizeSlug: string;
  trainingWindow: number;
  evaluationDraws: number | null;
  selectionSize: number;
  strategy: BacktestStrategy;
  seed: string;
}) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">(
    "idle",
  );
  const [message, setMessage] = useState<string | null>(null);

  async function save() {
    setState("saving");
    setMessage(null);
    try {
      const response = await fetch("/api/backtest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          lottery: lotterySlug,
          prize: prizeSlug,
          trainingWindow,
          evaluationDraws,
          selectionSize,
          strategy,
          seed,
        }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        error?: { message?: string };
      };
      if (!response.ok || !payload.ok) {
        throw new Error(payload.error?.message ?? "บันทึกไม่สำเร็จ");
      }
      setState("saved");
      setMessage("บันทึกผลการทดสอบแล้ว");
      router.refresh();
    } catch (error) {
      setState("error");
      setMessage(error instanceof Error ? error.message : "บันทึกไม่สำเร็จ");
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={save}
        disabled={state === "saving"}
      >
        {state === "saving" ? (
          <Loader2 className="size-4 animate-spin" />
        ) : state === "saved" ? (
          <Check className="size-4" />
        ) : (
          <Save className="size-4" />
        )}
        {state === "saved" ? "บันทึกแล้ว" : "บันทึกผลการทดสอบ"}
      </Button>
      {message ? (
        <span
          className={
            state === "error"
              ? "text-[11px] text-destructive"
              : "text-[11px] text-muted-foreground"
          }
        >
          {message}
        </span>
      ) : null}
    </div>
  );
}
