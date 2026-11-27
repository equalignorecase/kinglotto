"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Loader2, RotateCcw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LOTTERIES, type LotterySlug } from "@/lib/lotteries";
import { buildFilterHref, prizeOptions, WINDOW_OPTIONS } from "@/lib/filters";
import { cn } from "@/lib/utils";

export interface FilterBarProps {
  lottery: LotterySlug;
  prize?: string;
  windowValue?: string;
  from?: string;
  to?: string;
  search?: string;
  mode?: string;
  modeOptions?: Array<{ value: string; label: string }>;
  prizeChoices?: Array<{ value: string; label: string }>;
  showLottery?: boolean;
  showPrize?: boolean;
  showWindow?: boolean;
  showDates?: boolean;
  showSearch?: boolean;
  showMode?: boolean;
  className?: string;
}

export function FilterBar({
  lottery,
  prize,
  windowValue = "all",
  from,
  to,
  search,
  mode,
  modeOptions,
  prizeChoices,
  showLottery = true,
  showPrize = true,
  showWindow = true,
  showDates = false,
  showSearch = false,
  showMode = false,
  className,
}: FilterBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const definition = LOTTERIES[lottery];

  function update(updates: Record<string, string | null>) {
    const href = buildFilterHref(
      pathname,
      new URLSearchParams(searchParams.toString()),
      { ...updates, page: null },
    );
    startTransition(() => router.push(href, { scroll: false }));
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-xl border bg-card p-3 shadow-[0_1px_2px_0_rgb(0_0_0/0.03)] sm:flex-row sm:flex-wrap sm:items-end",
        className,
      )}
    >
      {showLottery ? (
        <Field label="ประเภทหวย">
          <Select
            value={lottery}
            onValueChange={(value) =>
              update({
                lottery: value,
                prize: null,
                mode: null,
                from: null,
                to: null,
              })
            }
          >
            <SelectTrigger className="w-full sm:w-[190px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.values(LOTTERIES).map((item) => (
                <SelectItem key={item.slug} value={item.slug}>
                  {item.shortNameTh}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      ) : null}

      {showPrize ? (
        <Field label="ประเภทรางวัล">
          <Select
            value={prize ?? definition.defaultPrizeSlug}
            onValueChange={(value) => update({ prize: value })}
          >
            <SelectTrigger className="w-full sm:w-[230px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(prizeChoices ?? prizeOptions(definition)).map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      ) : null}

      {showWindow ? (
        <Field label="ช่วงข้อมูล">
          <Select
            value={windowValue}
            onValueChange={(value) => update({ window: value })}
          >
            <SelectTrigger className="w-full sm:w-[170px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {WINDOW_OPTIONS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      ) : null}

      {showMode && modeOptions ? (
        <Field label="รูปแบบ">
          <Select
            value={mode ?? modeOptions[0]?.value}
            onValueChange={(value) => update({ mode: value })}
          >
            <SelectTrigger className="w-full sm:w-[190px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {modeOptions.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      ) : null}

      {showDates ? (
        <>
          <Field label="ตั้งแต่วันที่">
            <Input
              type="date"
              defaultValue={from ?? ""}
              max={to}
              onChange={(event) => update({ from: event.target.value || null })}
              className="w-full sm:w-[160px]"
            />
          </Field>
          <Field label="ถึงวันที่">
            <Input
              type="date"
              defaultValue={to ?? ""}
              min={from}
              onChange={(event) => update({ to: event.target.value || null })}
              className="w-full sm:w-[160px]"
            />
          </Field>
        </>
      ) : null}

      {showSearch ? (
        <Field label="ค้นหาเลข" className="sm:min-w-[180px] sm:flex-1">
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const value = new FormData(event.currentTarget).get("search");
              update({
                search: typeof value === "string" && value.trim() ? value.trim() : null,
              });
            }}
          >
            <Input
              name="search"
              defaultValue={search ?? ""}
              placeholder="เช่น 645654"
              inputMode="numeric"
              className="tnum"
            />
            <Button type="submit" size="icon" variant="outline" aria-label="ค้นหา">
              <Search className="size-4" />
            </Button>
          </form>
        </Field>
      ) : null}

      <div className="flex items-center gap-2 sm:ml-auto">
        {isPending ? (
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
        ) : null}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => router.push(pathname)}
        >
          <RotateCcw className="size-3.5" /> ล้างตัวกรอง
        </Button>
      </div>
    </div>
  );
}

function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label className="block text-[11px] font-medium text-muted-foreground">
        {label}
      </label>
      {children}
    </div>
  );
}
