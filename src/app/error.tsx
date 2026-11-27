"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <div className="flex size-11 items-center justify-center rounded-full border bg-muted/50">
        <AlertTriangle className="size-5 text-muted-foreground" />
      </div>
      <div className="max-w-md space-y-1.5">
        <h1 className="text-lg font-semibold">เกิดข้อผิดพลาดบางอย่าง</h1>
        <p className="text-sm text-muted-foreground">
          หน้าเพจนี้ไม่สามารถโหลดได้ในขณะนี้ กรุณาลองอีกครั้ง
        </p>
      </div>
      <Button onClick={reset} variant="outline">
        ลองอีกครั้ง
      </Button>
    </div>
  );
}
