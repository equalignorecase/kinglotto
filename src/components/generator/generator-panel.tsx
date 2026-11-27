"use client";

import { useState } from "react";
import {
  Check,
  ClipboardCopy,
  Dices,
  Loader2,
  RefreshCw,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { NumberBoxes } from "@/components/draw/number-display";
import { Badge } from "@/components/ui/badge";
import { formatNumber } from "@/lib/utils";

const selectClassName =
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

const DIGIT_COUNTS = [2, 3, 4, 6] as const;

interface GeneratorResponse {
  ok: boolean;
  data?: {
    numbers: string[];
    candidateSpace: number;
    requestedCount: number;
    warnings: string[];
  };
  error?: { message?: string; details?: string[] };
}

export function GeneratorPanel() {
  const [digitCount, setDigitCount] = useState<(typeof DIGIT_COUNTS)[number]>(2);
  const [count, setCount] = useState(5);
  const [parity, setParity] = useState("any");
  const [repeat, setRepeat] = useState("any");
  const [includeDigits, setIncludeDigits] = useState("");
  const [excludeDigits, setExcludeDigits] = useState("");
  const [minSum, setMinSum] = useState("");
  const [maxSum, setMaxSum] = useState("");

  const [pending, setPending] = useState(false);
  const [numbers, setNumbers] = useState<string[] | null>(null);
  const [candidateSpace, setCandidateSpace] = useState<number | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function generate() {
    setPending(true);
    setError(null);
    setCopied(false);
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          digitCount,
          count,
          parity,
          repeat,
          includeDigits: includeDigits
            .split(/[^0-9]/)
            .filter(Boolean),
          excludeDigits: excludeDigits
            .split(/[^0-9]/)
            .filter(Boolean),
          minSum: minSum === "" ? null : Number(minSum),
          maxSum: maxSum === "" ? null : Number(maxSum),
        }),
      });
      const payload = (await response.json()) as GeneratorResponse;
      if (!response.ok || !payload.ok || !payload.data) {
        throw new Error(
          payload.error?.message ??
            payload.error?.details?.join(" · ") ??
            "ไม่สามารถสร้างชุดตัวเลขได้",
        );
      }
      setNumbers(payload.data.numbers);
      setCandidateSpace(payload.data.candidateSpace);
      setWarnings(payload.data.warnings);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "ไม่สามารถสร้างชุดตัวเลขได้",
      );
    } finally {
      setPending(false);
    }
  }

  async function copy() {
    if (!numbers) return;
    try {
      await navigator.clipboard.writeText(numbers.join("\n"));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="grid gap-4 xl:grid-cols-12">
      <Card className="xl:col-span-5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Dices className="size-4" /> เงื่อนไขการสร้าง
          </CardTitle>
          <CardDescription>
            สุ่มแบบสม่ำเสมอภายในเงื่อนไข ไม่มีการให้คะแนนหรือจัดอันดับความน่าจะเป็น
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="จำนวนหลัก">
              <select
                className={selectClassName}
                value={digitCount}
                onChange={(event) =>
                  setDigitCount(
                    Number(event.target.value) as (typeof DIGIT_COUNTS)[number],
                  )
                }
              >
                {DIGIT_COUNTS.map((value) => (
                  <option key={value} value={value}>
                    {value} หลัก
                  </option>
                ))}
              </select>
            </Field>

            <Field label="จำนวนชุด (1–20)">
              <Input
                type="number"
                min={1}
                max={20}
                value={count}
                onChange={(event) => setCount(Number(event.target.value))}
              />
            </Field>

            <Field label="คู่ / คี่ (หลักหน่วย)">
              <select
                className={selectClassName}
                value={parity}
                onChange={(event) => setParity(event.target.value)}
              >
                <option value="any">ไม่กำหนด</option>
                <option value="even">เลขคู่</option>
                <option value="odd">เลขคี่</option>
              </select>
            </Field>

            <Field label="เงื่อนไขเลขซ้ำ">
              <select
                className={selectClassName}
                value={repeat}
                onChange={(event) => setRepeat(event.target.value)}
              >
                <option value="any">ไม่กำหนด</option>
                <option value="unique">ห้ามซ้ำ (Unique)</option>
                <option value="has-repeat">ต้องมีเลขซ้ำ</option>
              </select>
            </Field>

            <Field label="ต้องมีหลัก (คั่นด้วย ,)">
              <Input
                placeholder="เช่น 1,3"
                value={includeDigits}
                onChange={(event) => setIncludeDigits(event.target.value)}
                inputMode="numeric"
              />
            </Field>

            <Field label="ห้ามมีหลัก (คั่นด้วย ,)">
              <Input
                placeholder="เช่น 0,9"
                value={excludeDigits}
                onChange={(event) => setExcludeDigits(event.target.value)}
                inputMode="numeric"
              />
            </Field>

            <Field label="ผลรวมหลักต่ำสุด">
              <Input
                type="number"
                min={0}
                max={9 * digitCount}
                value={minSum}
                onChange={(event) => setMinSum(event.target.value)}
                placeholder="ไม่กำหนด"
              />
            </Field>

            <Field label="ผลรวมหลักสูงสุด">
              <Input
                type="number"
                min={0}
                max={9 * digitCount}
                value={maxSum}
                onChange={(event) => setMaxSum(event.target.value)}
                placeholder="ไม่กำหนด"
              />
            </Field>
          </div>

          <Button
            type="button"
            className="w-full"
            onClick={generate}
            disabled={pending}
          >
            {pending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : numbers ? (
              <RefreshCw className="size-4" />
            ) : (
              <Dices className="size-4" />
            )}
            {numbers ? "สร้างชุดใหม่" : "สร้างชุดตัวเลข"}
          </Button>

          <p className="text-[11px] leading-relaxed text-muted-foreground">
            ตัวสร้างใช้การสุ่มแบบ reservoir sampling จากทุกชุดที่ผ่านเงื่อนไข
            เพื่อให้แต่ละชุดมีโอกาสถูกเลือกเท่ากัน ผลลัพธ์จึงไม่มีความหมายเชิงพยากรณ์
          </p>
        </CardContent>
      </Card>

      <Card className="xl:col-span-7">
        <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
          <div className="space-y-1">
            <CardTitle>ชุดตัวเลขที่สร้าง</CardTitle>
            <CardDescription>
              {numbers
                ? `${numbers.length} ชุด · ${digitCount} หลัก`
                : "ตั้งค่าเงื่อนไขแล้วกดสร้างชุดตัวเลข"}
            </CardDescription>
          </div>
          {numbers ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={copy}
            >
              {copied ? (
                <Check className="size-4" />
              ) : (
                <ClipboardCopy className="size-4" />
              )}
              {copied ? "คัดลอกแล้ว" : "คัดลอก"}
            </Button>
          ) : null}
        </CardHeader>
        <CardContent className="space-y-4">
          {error ? (
            <Alert variant="destructive">
              <TriangleAlert className="size-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          {!numbers && !error ? (
            <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 rounded-lg border border-dashed bg-muted/20 p-6 text-center">
              <div className="flex size-11 items-center justify-center rounded-full border bg-muted/50">
                <Dices className="size-5 text-muted-foreground" />
              </div>
              <p className="max-w-sm text-sm text-muted-foreground">
                ระบบจะแสดงชุดตัวเลขที่ผ่านเงื่อนไขทั้งหมด
                พร้อมจำนวนชุดที่เป็นไปได้ในจักรวาลที่กรองแล้ว
              </p>
            </div>
          ) : null}

          {numbers ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="muted">
                  จักรวาลที่ผ่านเงื่อนไข {formatNumber(candidateSpace ?? 0)} ชุด
                </Badge>
                <Badge variant="outline">{digitCount} หลัก</Badge>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {numbers.map((number) => (
                  <div
                    key={number}
                    className="flex items-center justify-between gap-2 rounded-lg border bg-muted/20 px-3 py-2"
                  >
                    <NumberBoxes value={number} size="sm" />
                    <span className="tnum text-[10px] text-muted-foreground">
                      #{numbers.indexOf(number) + 1}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : null}

          {warnings.length > 0 ? (
            <div className="space-y-1 rounded-lg border bg-muted/20 p-3 text-[11px] leading-relaxed text-muted-foreground">
              {warnings.map((warning) => (
                <p key={warning}>· {warning}</p>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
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
