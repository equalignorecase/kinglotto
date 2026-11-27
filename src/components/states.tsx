import { AlertTriangle, Database, Inbox, RefreshCw } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function EmptyState({
  title = "ยังไม่มีข้อมูล",
  description,
  action,
  icon,
}: {
  title?: string;
  description: React.ReactNode;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[320px] flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-border bg-card/40 p-8 text-center">
      <div className="flex size-11 items-center justify-center rounded-full border bg-muted/50 text-muted-foreground">
        {icon ?? <Inbox className="size-5" />}
      </div>
      <div className="max-w-md space-y-1.5">
        <h2 className="text-sm font-semibold">{title}</h2>
        <div className="text-sm leading-relaxed text-muted-foreground">
          {description}
        </div>
      </div>
      {action}
    </div>
  );
}

export function SetupNotice({
  reason,
  message,
}: {
  reason: "no-db" | "no-schema" | "error";
  message?: string;
}) {
  const isDb = reason === "no-db";
  const isSchema = reason === "no-schema";

  return (
    <Alert variant="default" className="bg-card">
      <Database className="size-4" />
      <AlertTitle className="flex items-center gap-2">
        {isDb
          ? "ยังไม่ได้เชื่อมต่อฐานข้อมูล"
          : isSchema
            ? "ยังไม่ได้สร้างตารางฐานข้อมูล"
            : "เกิดข้อผิดพลาดในการโหลดข้อมูล"}
        <Badge variant="muted">ตั้งค่า</Badge>
      </AlertTitle>
      <AlertDescription className="space-y-3 text-muted-foreground">
        {isDb ? (
          <p>
            คัดลอก <code className="rounded bg-muted px-1 py-0.5">.env.example</code>{" "}
            เป็น <code className="rounded bg-muted px-1 py-0.5">.env</code>{" "}
            แล้วกำหนด <code className="rounded bg-muted px-1 py-0.5">DATABASE_URL</code>{" "}
            จาก Neon จากนั้นรัน migration และ seed
          </p>
        ) : isSchema ? (
          <p>รันคำสั่ง migration เพื่อสร้างตารางทั้งหมด</p>
        ) : (
          <p>{message ?? "โปรดตรวจสอบการเชื่อมต่อฐานข้อมูลและ log ของเซิร์ฟเวอร์"}</p>
        )}
        <pre className="overflow-x-auto rounded-lg border bg-muted/40 p-3 text-xs leading-relaxed text-foreground">
{`cp .env.example .env
pnpm db:migrate
pnpm db:seed
pnpm data:import -- --lottery thai-government --from 2025-01-01 --to 2026-11-27
pnpm data:sync`}
        </pre>
        {!isDb && message ? (
          <p className="text-xs text-muted-foreground">{message}</p>
        ) : null}
      </AlertDescription>
    </Alert>
  );
}

export function DataErrorState({ message }: { message: string }) {
  return (
    <Alert variant="destructive">
      <AlertTriangle className="size-4" />
      <AlertTitle>ไม่สามารถโหลดข้อมูลได้</AlertTitle>
      <AlertDescription className="space-y-2">
        <p>{message}</p>
        <Button asChild size="sm" variant="outline">
          <a href="">
            <RefreshCw className="size-4" /> ลองอีกครั้ง
          </a>
        </Button>
      </AlertDescription>
    </Alert>
  );
}
