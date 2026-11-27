import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { GeneratorPanel } from "@/components/generator/generator-panel";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "สร้างชุดตัวเลข",
};

export default function GeneratorPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Number Generator"
        title="สร้างชุดตัวเลข"
        description="สร้างชุดตัวเลขแบบสุ่มสม่ำเสมอภายใต้เงื่อนไขที่กำหนด เพื่อใช้เป็นเครื่องมือสำรวจความเป็นไปได้ ไม่ใช่การทำนายผลรางวัล"
        actions={
          <Badge variant="outline" className="gap-1.5">
            <ShieldCheck className="size-3.5" /> ไม่มีเดิมพัน
          </Badge>
        }
      />

      <GeneratorPanel />

      <Alert variant="muted">
        <ShieldCheck className="size-4" />
        <AlertTitle>ข้อจำกัดที่ควรทราบ</AlertTitle>
        <AlertDescription>
          <ul className="list-disc space-y-1 pl-4">
            <li>
              การออกรางวัลเป็นการสุ่มอิสระต่อกัน ประวัติการออกในอดีตไม่เปลี่ยนความน่าจะเป็นของงวดถัดไป
            </li>
            <li>
              ชุดตัวเลขทุกชุดที่ผ่านเงื่อนไขมีโอกาสถูกเลือกเท่ากัน
              ไม่มีชุดใด “ร้อน” หรือ “ดีกว่า” ชุดอื่น
            </li>
            <li>
              เว็บไซต์นี้ไม่มีบริการซื้อสลาก รับแทง หรือให้คำแนะนำการลงทุนใดๆ
            </li>
          </ul>
        </AlertDescription>
      </Alert>
    </div>
  );
}
