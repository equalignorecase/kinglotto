import { Badge } from "@/components/ui/badge";

export function StatusBadge({
  status,
}: {
  status: "confirmed" | "provisional" | "success" | "partial" | "error" | "skipped" | "healthy" | "warning" | "empty";
}) {
  const map: Record<
    typeof status,
    { label: string; variant: "default" | "secondary" | "outline" | "muted" | "destructive" }
  > = {
    confirmed: { label: "ยืนยันจากทางการ", variant: "default" },
    provisional: { label: "ข้อมูลสาธารณะ", variant: "outline" },
    success: { label: "สำเร็จ", variant: "default" },
    partial: { label: "สำเร็จบางส่วน", variant: "secondary" },
    error: { label: "ผิดพลาด", variant: "destructive" },
    skipped: { label: "ข้าม", variant: "muted" },
    healthy: { label: "ปกติ", variant: "default" },
    warning: { label: "ควรตรวจสอบ", variant: "secondary" },
    empty: { label: "ยังไม่มีข้อมูล", variant: "muted" },
  };

  const config = map[status];
  return <Badge variant={config.variant}>{config.label}</Badge>;
}
