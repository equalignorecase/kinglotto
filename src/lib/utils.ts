import { clsx, type ClassValue } from "clsx";
import { format, parseISO } from "date-fns";
import { th } from "date-fns/locale";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const BANGKOK_TZ = "Asia/Bangkok";

/** Formats an ISO date (YYYY-MM-DD) with a Thai month name and Buddhist era year. */
export function formatThaiDate(isoDate: string): string {
  try {
    const date = parseISO(isoDate);
    const buddhistYear = date.getFullYear() + 543;
    return `${format(date, "d MMM", { locale: th })} ${buddhistYear}`;
  } catch {
    return isoDate;
  }
}

export function formatThaiDateTime(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("th-TH", {
    timeZone: BANGKOK_TZ,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function formatBangkokDate(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: BANGKOK_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function formatNumber(value: number, maximumFractionDigits = 2): string {
  return new Intl.NumberFormat("th-TH", {
    maximumFractionDigits,
  }).format(value);
}

export function formatPercent(value: number, maximumFractionDigits = 2): string {
  return `${formatNumber(value * 100, maximumFractionDigits)}%`;
}

export function formatAmount(value: string | null): string {
  if (!value) return "—";
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return value;
  return formatNumber(numeric, 0);
}

export function todayInBangkok(): string {
  return formatBangkokDate(new Date());
}

export function addDaysIso(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function* eachDate(from: string, to: string): Generator<string> {
  let current = from;
  while (current <= to) {
    yield current;
    current = addDaysIso(current, 1);
  }
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

export function csvEscape(value: string | number | null | undefined): string {
  const text = value == null ? "" : String(value);
  if (/[",\n\r]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

export function toCsv(headers: string[], rows: Array<Array<string | number | null>>): string {
  return [headers.map(csvEscape).join(","), ...rows.map((row) => row.map(csvEscape).join(","))].join(
    "\r\n",
  );
}
