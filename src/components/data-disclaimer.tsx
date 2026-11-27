import { ExternalLink } from "lucide-react";
import { DATA_SOURCE_SEEDS } from "@/lib/lotteries";

export function DataDisclaimer({ compact = false }: { compact?: boolean }) {
  return (
    <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
      <p>
        ข้อมูลผลรางวัลอ้างอิงประกาศของสำนักงานสลากกินแบ่งรัฐบาล และแหล่งข้อมูลสาธารณะ
        การขึ้นเงินรางวัลต้องยึดตามประกาศทางการเท่านั้น
      </p>
      {!compact ? (
        <p>
          สถิติทั้งหมดคำนวณจากข้อมูลย้อนหลังด้วยวิธีที่ตรวจสอบได้
          ไม่ใช่การพยากรณ์หรือการรับประกันผลรางวัลในอนาคต และเว็บไซต์นี้ไม่มีบริการรับแทงหรือการพนันใดๆ
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span>แหล่งข้อมูล:</span>
        {DATA_SOURCE_SEEDS.filter((source) => source.slug !== "manual-import").map(
          (source) => (
            <a
              key={source.slug}
              href={source.attributionUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 underline decoration-border underline-offset-2 hover:text-foreground"
            >
              {source.attributionText}
              <ExternalLink className="size-3" />
            </a>
          ),
        )}
      </div>
    </div>
  );
}
