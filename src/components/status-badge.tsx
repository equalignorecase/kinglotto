import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function StatusBadge({
  status,
}: {
  status:
    | "confirmed"
    | "provisional"
    | "success"
    | "partial"
    | "error"
    | "skipped"
    | "healthy"
    | "warning"
    | "empty";
}) {
  const map: Record<typeof status, { label: string; className: string }> = {
    confirmed: {
      label: "ยืนยันจากทางการ",
      className:
        "border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
    },
    provisional: {
      label: "ข้อมูลสาธารณะ",
      className:
        "border-sky-500/30 bg-sky-500/15 text-sky-700 dark:text-sky-300",
    },
    success: {
      label: "สำเร็จ",
      className:
        "border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
    },
    partial: {
      label: "สำเร็จบางส่วน",
      className:
        "border-amber-500/30 bg-amber-500/15 text-amber-700 dark:text-amber-300",
    },
    error: {
      label: "ผิดพลาด",
      className:
        "border-rose-500/30 bg-rose-500/15 text-rose-700 dark:text-rose-300",
    },
    skipped: {
      label: "ข้าม",
      className: "border-transparent bg-muted text-muted-foreground",
    },
    healthy: {
      label: "ปกติ",
      className:
        "border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
    },
    warning: {
      label: "ควรตรวจสอบ",
      className:
        "border-amber-500/30 bg-amber-500/15 text-amber-700 dark:text-amber-300",
    },
    empty: {
      label: "ยังไม่มีข้อมูล",
      className: "border-transparent bg-muted text-muted-foreground",
    },
  };

  const config = map[status];
  return (
    <Badge variant="outline" className={cn("font-medium", config.className)}>
      {config.label}
    </Badge>
  );
}
