import Link from "next/link";
import { ArrowUpRight, CalendarDays } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { NumberBoxes, NumberChips } from "@/components/draw/number-display";
import { StatusBadge } from "@/components/status-badge";
import type { DrawRecord } from "@/lib/queries";
import { LOTTERIES, type LotterySlug } from "@/lib/lotteries";
import { formatThaiDate } from "@/lib/utils";

export function LatestDrawCard({ draw }: { draw: DrawRecord }) {
  const lottery = LOTTERIES[draw.lotterySlug as LotterySlug];
  if (!lottery) return null;

  const primarySlug =
    draw.lotterySlug === "thai-government" ? "first-prize" : "last-four-digit";
  const primary = draw.prizes.find((prize) => prize.slug === primarySlug);
  const secondary = draw.prizes.filter(
    (prize) =>
      prize.slug !== primarySlug &&
      ["last-two-digit", "last-three-digit", "first-three-digit"].includes(
        prize.slug,
      ),
  );

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold">{lottery.shortNameTh}</h2>
            <Badge variant="muted">{draw.drawIdentifier || "ล่าสุด"}</Badge>
          </div>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarDays className="size-3.5" />
            งวดวันที่ {formatThaiDate(draw.drawDate)}
          </p>
        </div>
        <StatusBadge status={draw.status} />
      </CardHeader>
      <CardContent className="space-y-4">
        {primary ? (
          <div className="space-y-2 rounded-lg border border-border/70 bg-muted/25 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-muted-foreground">
                {primary.nameTh}
              </span>
              <span className="text-[10px] text-muted-foreground">
                {primary.amount
                  ? `${Number(primary.amount).toLocaleString("th-TH")} บาท`
                  : ""}
              </span>
            </div>
            <NumberBoxes value={primary.numbers[0] ?? ""} size="lg" />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">ไม่พบรางวัลหลักในงวดนี้</p>
        )}

        <div className="space-y-2">
          {secondary.map((prize) => (
            <div
              key={prize.slug}
              className="flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <span className="text-muted-foreground">{prize.nameTh}</span>
              <NumberChips numbers={prize.numbers} />
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between border-t border-border/70 pt-3 text-[10px] text-muted-foreground">
          <span>แหล่งข้อมูล: {draw.sourceName}</span>
          <Link
            href={`/history?lottery=${draw.lotterySlug}`}
            className="inline-flex items-center gap-1 underline decoration-border underline-offset-2 hover:text-foreground"
          >
            ดูผลย้อนหลัง <ArrowUpRight className="size-3" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
