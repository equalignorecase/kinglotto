import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Database,
  HeartPulse,
  RefreshCw,
  Server,
  TriangleAlert,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { SyncNowButton } from "@/components/sync-now-button";
import { StatCard } from "@/components/stat-card";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { SetupNotice } from "@/components/states";
import { loadData } from "@/lib/page-data";
import {
  getConflicts,
  getDataHealth,
  getSyncLogs,
  listDataSources,
} from "@/lib/queries";
import { LOTTERIES, type LotterySlug } from "@/lib/lotteries";
import {
  formatNumber,
  formatThaiDate,
  formatThaiDateTime,
} from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "สุขภาพข้อมูล",
};

export default async function DataHealthPage() {
  const result = await loadData(async () => {
    const [health, logs, conflicts, sources] = await Promise.all([
      getDataHealth(),
      getSyncLogs(25),
      getConflicts(20),
      listDataSources(),
    ]);
    return { health, logs, conflicts, sources };
  });

  if (!result.ok) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Data Health"
          title="สุขภาพข้อมูล"
          description="ตรวจสอบความครบถ้วน ความขัดแย้ง และประวัติการซิงก์ของข้อมูลผลรางวัล"
        />
        <SetupNotice reason={result.reason} message={result.message} />
      </div>
    );
  }

  const { health, logs, conflicts, sources } = result.data;
  const totalDraws = health.reduce(
    (sum, entry) => sum + (entry.summary?.drawCount ?? 0),
    0,
  );
  const totalConflicts = health.reduce(
    (sum, entry) => sum + entry.conflictCount,
    0,
  );
  const totalGaps = health.reduce((sum, entry) => sum + entry.gaps.length, 0);
  const lastLog = logs[0];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Data Health"
        title="สุขภาพข้อมูล"
        description="ตรวจสอบความครบถ้วน ช่วงข้อมูลที่อาจขาด ความขัดแย้งระหว่างแหล่งข้อมูล และประวัติการซิงก์จาก API จริง"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SyncNowButton variant="default" />
            <Button asChild variant="outline" size="sm">
              <Link href="/data-health">
                <RefreshCw className="size-4" /> รีเฟรชหน้า
              </Link>
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="งวดในฐานข้อมูล"
          value={formatNumber(totalDraws)}
          hint="รวมทั้งสองประเภทหวย"
          icon={<Database />}
        />
        <StatCard
          label="ช่วงที่อาจขาดข้อมูล"
          value={formatNumber(totalGaps)}
          hint="ตรวจจากระยะห่างระหว่างงวดที่ผิดปกติ"
          tooltip="คำนวณจากค่ามัธยฐานของระยะห่างระหว่างงวด แล้ว flag ช่วงที่ยาวกว่าค่าปกติ 2.5 เท่า"
          icon={<TriangleAlert />}
        />
        <StatCard
          label="ความขัดแย้งที่บันทึกไว้"
          value={formatNumber(totalConflicts)}
          hint="ข้อมูลจากแหล่งต่างกันไม่ตรงกัน"
          icon={<AlertTriangle />}
        />
        <StatCard
          label="ซิงก์ล่าสุด"
          value={
            lastLog ? formatThaiDateTime(lastLog.startedAt) : "ยังไม่เคยซิงก์"
          }
          hint={lastLog ? `สถานะ: ${lastLog.status}` : "ใช้ pnpm data:sync"}
          icon={<Clock />}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {health.map((entry, index) => {
          const slug = (["thai-government", "lao-lottery"] as const)[index];
          const lottery = slug ? LOTTERIES[slug] : undefined;
          return (
            <Card key={slug ?? index}>
              <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
                <div className="space-y-1">
                  <CardTitle className="flex items-center gap-2">
                    <HeartPulse className="size-4" />
                    {lottery?.nameTh ?? "ไม่ทราบประเภท"}
                  </CardTitle>
                  <CardDescription>
                    {entry.summary?.from && entry.summary.to
                      ? `${formatThaiDate(entry.summary.from)} – ${formatThaiDate(entry.summary.to)}`
                      : "ยังไม่มีข้อมูล"}
                  </CardDescription>
                </div>
                <StatusBadge status={entry.status} />
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <Metric
                    label="งวด"
                    value={formatNumber(entry.summary?.drawCount ?? 0)}
                  />
                  <Metric
                    label="เลขที่จัดเก็บ"
                    value={formatNumber(entry.summary?.numberCount ?? 0)}
                  />
                  <Metric
                    label="ยืนยันทางการ"
                    value={formatNumber(entry.summary?.confirmedCount ?? 0)}
                  />
                  <Metric
                    label="ข้อมูลสาธารณะ"
                    value={formatNumber(entry.summary?.provisionalCount ?? 0)}
                  />
                </div>

                <div className="space-y-1.5 rounded-lg border bg-muted/20 p-3 text-xs">
                  <p className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">ซิงก์ล่าสุด</span>
                    <span className="text-right font-medium">
                      {entry.lastSync
                        ? formatThaiDateTime(entry.lastSync.startedAt)
                        : "—"}
                    </span>
                  </p>
                  <p className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">สถานะซิงก์</span>
                    {entry.lastSync ? (
                      <StatusBadge status={entry.lastSync.status} />
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </p>
                  <p className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">ความขัดแย้ง</span>
                    <span className="tnum font-medium">
                      {formatNumber(entry.conflictCount)}
                    </span>
                  </p>
                </div>

                {entry.gaps.length > 0 ? (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-medium text-muted-foreground">
                      ช่วงที่อาจขาดข้อมูล
                    </p>
                    {entry.gaps.slice(0, 3).map((gap) => (
                      <p
                        key={`${gap.afterDate}-${gap.beforeDate}`}
                        className="rounded border border-border/70 bg-card px-2 py-1.5 text-[11px]"
                      >
                        {formatThaiDate(gap.afterDate)} →{" "}
                        {formatThaiDate(gap.beforeDate)} ·{" "}
                        <span className="tnum">{gap.days} วัน</span>
                        <span className="text-muted-foreground">
                          {" "}
                          (ปกติ ~{gap.expectedIntervalDays} วัน)
                        </span>
                      </p>
                    ))}
                    {entry.gaps.length > 3 ? (
                      <p className="text-[10px] text-muted-foreground">
                        และอีก {entry.gaps.length - 3} ช่วง
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <CheckCircle2 className="size-3.5" /> ไม่พบช่วงที่ผิดปกติ
                  </p>
                )}

                {entry.lastSync?.errorMessage ? (
                  <p className="rounded border border-destructive/30 bg-destructive/5 px-2 py-1.5 text-[11px] text-destructive">
                    {entry.lastSync.errorMessage}
                  </p>
                ) : null}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Alert variant="muted">
        <Server className="size-4" />
        <AlertTitle>การซิงก์ข้อมูล</AlertTitle>
        <AlertDescription className="space-y-2">
          <p>
            การซิงก์ทำผ่านคำสั่งเซิร์ฟเวอร์หรือ GitHub Actions
            และ API ภายในที่ป้องกันด้วย secret แบบ constant-time comparison
            หน้าจอนี้เป็นแบบอ่านอย่างเดียวเพื่อไม่ให้เปิดเผย secret ในเบราว์เซอร์
          </p>
          <pre className="overflow-x-auto rounded-lg border bg-muted/40 p-3 text-xs leading-relaxed text-foreground">
{`pnpm data:sync
pnpm data:import -- --lottery thai-government --from 2023-01-01 --to 2026-11-27
pnpm data:import -- --lottery lao-lottery --file ./data/lao-history.csv`}
          </pre>
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle>ประวัติการซิงก์</CardTitle>
          <CardDescription>25 รายการล่าสุด</CardDescription>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              ยังไม่มีประวัติการซิงก์ในฐานข้อมูล
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>เริ่ม</TableHead>
                  <TableHead>ประเภท</TableHead>
                  <TableHead>แหล่งข้อมูล</TableHead>
                  <TableHead>สถานะ</TableHead>
                  <TableHead className="text-right">ดึง</TableHead>
                  <TableHead className="text-right">เพิ่ม</TableHead>
                  <TableHead className="text-right">อัปเดต</TableHead>
                  <TableHead className="text-right">ข้าม</TableHead>
                  <TableHead className="text-right">ขัดแย้ง</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="text-[11px] text-muted-foreground">
                      {formatThaiDateTime(log.startedAt)}
                    </TableCell>
                    <TableCell className="text-xs">
                      {log.lotterySlug
                        ? LOTTERIES[log.lotterySlug as LotterySlug]?.shortNameTh ??
                          log.lotterySlug
                        : "—"}
                    </TableCell>
                    <TableCell className="text-xs">
                      {log.sourceSlug ?? "—"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={log.status} />
                    </TableCell>
                    <TableCell className="tnum text-right text-xs">
                      {formatNumber(log.fetchedCount)}
                    </TableCell>
                    <TableCell className="tnum text-right text-xs">
                      {formatNumber(log.insertedCount)}
                    </TableCell>
                    <TableCell className="tnum text-right text-xs">
                      {formatNumber(log.updatedCount)}
                    </TableCell>
                    <TableCell className="tnum text-right text-xs">
                      {formatNumber(log.skippedCount)}
                    </TableCell>
                    <TableCell className="tnum text-right text-xs">
                      {formatNumber(log.conflictCount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>ความขัดแย้งของข้อมูล</CardTitle>
          <CardDescription>
            ระบบจะไม่เขียนทับข้อมูลที่ยืนยันจากทางการ และจะบันทึกความขัดแย้งไว้ที่นี่
          </CardDescription>
        </CardHeader>
        <CardContent>
          {conflicts.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              ไม่พบความขัดแย้งของข้อมูล
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>งวดวันที่</TableHead>
                  <TableHead>ประเภท</TableHead>
                  <TableHead>แหล่งที่เข้ามา</TableHead>
                  <TableHead>เหตุผล</TableHead>
                  <TableHead>สถานะ</TableHead>
                  <TableHead className="text-right">บันทึกเมื่อ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {conflicts.map((conflict) => (
                  <TableRow key={conflict.id}>
                    <TableCell className="text-xs">
                      {formatThaiDate(conflict.drawDate)}
                    </TableCell>
                    <TableCell className="text-xs">
                      {LOTTERIES[conflict.lotterySlug as LotterySlug]
                        ?.shortNameTh ?? conflict.lotterySlug}
                    </TableCell>
                    <TableCell className="text-xs">
                      {conflict.incomingSourceSlug}
                    </TableCell>
                    <TableCell className="max-w-[320px] whitespace-normal text-[11px] text-muted-foreground">
                      {conflict.reason}
                    </TableCell>
                    <TableCell>
                      <Badge variant={conflict.resolved ? "muted" : "outline"}>
                        {conflict.resolved ? "แก้ไขแล้ว" : "รอตรวจสอบ"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right text-[11px] text-muted-foreground">
                      {formatThaiDateTime(conflict.createdAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>แหล่งข้อมูล</CardTitle>
          <CardDescription>
            ทุกแหล่งข้อมูลที่ระบบใช้ พร้อมข้อจำกัดและลิขสิทธิ์
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ชื่อ</TableHead>
                <TableHead>ชนิด</TableHead>
                <TableHead>URL</TableHead>
                <TableHead>ลิขสิทธิ์</TableHead>
                <TableHead>การอ้างอิง</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sources.map((source) => (
                <TableRow key={source.slug}>
                  <TableCell className="text-xs font-medium">
                    {source.name}
                  </TableCell>
                  <TableCell className="text-xs">{source.kind}</TableCell>
                  <TableCell className="max-w-[240px] whitespace-normal text-[11px] text-muted-foreground">
                    <a
                      href={source.baseUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline decoration-border underline-offset-2 hover:text-foreground"
                    >
                      {source.baseUrl}
                    </a>
                  </TableCell>
                  <TableCell className="text-[11px] text-muted-foreground">
                    {source.license ?? "—"}
                  </TableCell>
                  <TableCell className="max-w-[220px] whitespace-normal text-[11px]">
                    <a
                      href={source.attributionUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline decoration-border underline-offset-2 hover:text-foreground"
                    >
                      {source.attributionText}
                    </a>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-muted/25 p-2.5">
      <p className="text-[10px] text-muted-foreground">{label}</p>
      <p className="tnum mt-1 text-sm font-semibold">{value}</p>
    </div>
  );
}
