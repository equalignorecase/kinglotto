import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-muted-foreground">
        404
      </p>
      <div className="space-y-1.5">
        <h1 className="text-lg font-semibold">ไม่พบหน้าที่ต้องการ</h1>
        <p className="text-sm text-muted-foreground">
          ลิงก์อาจถูกเปลี่ยนหรือหน้านี้ไม่มีอยู่
        </p>
      </div>
      <Button asChild variant="outline">
        <Link href="/">กลับไปแดชบอร์ด</Link>
      </Button>
    </div>
  );
}
