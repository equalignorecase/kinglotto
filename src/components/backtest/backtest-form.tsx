import { FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LOTTERIES, type LotterySlug } from "@/lib/lotteries";
import { prizeOptions } from "@/lib/filters";
import { BACKTEST_LIMITS, type BacktestStrategy } from "@/lib/analytics";

const selectClassName =
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

const STRATEGIES: Array<{ value: BacktestStrategy; label: string }> = [
  { value: "hot", label: "เลือกเลขที่ออกบ่อย (Hot)" },
  { value: "cold", label: "เลือกเลขที่ออกน้อย (Cold)" },
  { value: "random", label: "สุ่มสม่ำเสมอ (Random)" },
];

export function BacktestForm({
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
  const lottery = LOTTERIES[lotterySlug];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FlaskConical className="size-4" /> ตั้งค่าการทดสอบย้อนหลัง
        </CardTitle>
        <CardDescription>
          Walk-forward backtest: แต่ละงวดใช้เฉพาะข้อมูลก่อนหน้าเท่านั้น
          เพื่อป้องกัน look-ahead bias
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action="/backtest" method="get" className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="ประเภทหวย">
              <select
                name="lottery"
                defaultValue={lotterySlug}
                className={selectClassName}
              >
                {Object.values(LOTTERIES).map((item) => (
                  <option key={item.slug} value={item.slug}>
                    {item.shortNameTh}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="ประเภทรางวัล">
              <select
                name="prize"
                defaultValue={prizeSlug}
                className={selectClassName}
              >
                {prizeOptions(lottery).map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="กลยุทธ์">
              <select
                name="strategy"
                defaultValue={strategy}
                className={selectClassName}
              >
                {STRATEGIES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Seed (กำหนดผลซ้ำได้)">
              <Input name="seed" defaultValue={seed} maxLength={64} />
            </Field>

            <Field label={`Training Window (5–${BACKTEST_LIMITS.maxTraining})`}>
              <Input
                name="training"
                type="number"
                min={5}
                max={BACKTEST_LIMITS.maxTraining}
                defaultValue={trainingWindow}
                required
              />
            </Field>

            <Field label="Evaluation Period (งวด)">
              <Input
                name="evaluation"
                type="number"
                min={1}
                max={BACKTEST_LIMITS.maxEvaluation}
                defaultValue={evaluationDraws ?? ""}
                placeholder="ว่าง = ทั้งหมดที่มี"
              />
            </Field>

            <Field label="จำนวนเลขที่เลือกต่องวด">
              <Input
                name="selection"
                type="number"
                min={1}
                max={BACKTEST_LIMITS.maxSelection}
                defaultValue={selectionSize}
                required
              />
            </Field>

            <div className="flex items-end">
              <Button type="submit" className="w-full">
                <FlaskConical className="size-4" /> เริ่มทดสอบ
              </Button>
            </div>
          </div>

          <p className="text-[11px] leading-relaxed text-muted-foreground">
            กลยุทธ์ Hot/Cold จัดอันดับจากความถี่ของเลขทั้งชุดใน Training Window
            และเลือกตามจำนวนที่กำหนด ส่วน baseline สุ่มชุดตัวเลขจากจักรวาลเดียวกันด้วย Seed
            เดียวกัน ผลลัพธ์ไม่ใช่การพยากรณ์ผลรางวัล
          </p>
        </form>
      </CardContent>
    </Card>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-[11px] font-medium text-muted-foreground">
        {label}
      </label>
      {children}
    </div>
  );
}
