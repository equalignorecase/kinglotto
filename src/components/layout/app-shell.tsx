"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  CircleDot,
  Dices,
  ExternalLink,
  Fingerprint,
  FlaskConical,
  GitCompareArrows,
  HeartPulse,
  History,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  TimerOff,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { DataDisclaimer } from "@/components/data-disclaimer";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const PRIMARY_NAV: NavItem[] = [
  { href: "/", label: "วิเคราะห์งวดนี้", icon: Sparkles },
  { href: "/history", label: "ผลย้อนหลัง", icon: History },
  { href: "/generator", label: "สร้างชุดตัวเลข", icon: Dices },
  { href: "/data-health", label: "สุขภาพข้อมูล", icon: HeartPulse },
];

const ADVANCED_NAV: NavItem[] = [
  { href: "/frequency", label: "ความถี่ตัวเลข", icon: BarChart3 },
  { href: "/hot-cold", label: "เลขร้อน / เลขเย็น", icon: Activity },
  { href: "/missing", label: "เลขที่หายไป", icon: TimerOff },
  { href: "/odd-even", label: "คู่ / คี่", icon: CircleDot },
  { href: "/patterns", label: "รูปแบบเลข", icon: Fingerprint },
  { href: "/calendar", label: "ปฏิทินผลรางวัล", icon: CalendarDays },
  { href: "/comparison", label: "เปรียบเทียบหวย", icon: GitCompareArrows },
  { href: "/backtest", label: "Backtesting", icon: FlaskConical },
];

const TITLES: Record<string, string> = {
  "/": "วิเคราะห์งวดนี้",
  "/history": "ผลย้อนหลัง",
  "/frequency": "ความถี่ตัวเลข",
  "/hot-cold": "เลขร้อน / เลขเย็น",
  "/missing": "เลขที่หายไป",
  "/odd-even": "วิเคราะห์คู่ / คี่",
  "/patterns": "วิเคราะห์รูปแบบเลข",
  "/calendar": "ปฏิทินผลรางวัล",
  "/comparison": "เปรียบเทียบหวย",
  "/backtest": "Backtesting",
  "/generator": "สร้างชุดตัวเลข",
  "/data-health": "สุขภาพข้อมูล",
};

function isAdvancedPath(pathname: string): boolean {
  return ADVANCED_NAV.some((item) => pathname.startsWith(item.href));
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(() =>
    isAdvancedPath(pathname),
  );

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const stored = window.localStorage.getItem("kinglotto:sidebar");
      if (stored === "collapsed") setCollapsed(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (isAdvancedPath(pathname)) {
      const frame = window.requestAnimationFrame(() => setAdvancedOpen(true));
      return () => window.cancelAnimationFrame(frame);
    }
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  function toggleCollapsed() {
    setCollapsed((value) => {
      const next = !value;
      window.localStorage.setItem(
        "kinglotto:sidebar",
        next ? "collapsed" : "expanded",
      );
      return next;
    });
  }

  const title = TITLES[pathname] ?? "KingLotto";

  function renderNavItem(item: NavItem) {
    const active =
      item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
    const Icon = item.icon;
    return (
      <li key={item.href}>
        <Link
          href={item.href}
          title={collapsed ? item.label : undefined}
          onClick={() => setMobileOpen(false)}
          className={cn(
            "group flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition-colors duration-150",
            active
              ? "bg-primary/[0.09] font-medium text-primary"
              : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
            collapsed && "lg:justify-center lg:px-0",
          )}
        >
          <Icon
            aria-hidden="true"
            className={cn(
              "size-4 shrink-0",
              active ? "text-primary" : "opacity-70 group-hover:opacity-100",
            )}
          />
          <span className={cn("truncate", collapsed && "lg:hidden")}>
            {item.label}
          </span>
        </Link>
      </li>
    );
  }

  return (
    <div className="min-h-dvh bg-background">
      {mobileOpen ? (
        <button
          type="button"
          aria-label="ปิดเมนู"
          className="fixed inset-0 z-40 bg-slate-950/30 backdrop-blur-[2px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col border-r border-border/80 bg-card transition-[width,transform] duration-200",
          collapsed ? "lg:w-[64px]" : "lg:w-[228px]",
          "w-[252px]",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
        )}
      >
        <div
          className={cn(
            "flex h-14 shrink-0 items-center gap-2.5 px-4",
            collapsed && "lg:justify-center lg:px-2",
          )}
        >
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2.5"
            aria-label="KingLotto หน้าหลัก"
          >
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">
              K
            </span>
            <span
              className={cn(
                "truncate text-sm font-semibold tracking-tight",
                collapsed && "lg:hidden",
              )}
            >
              KingLotto
            </span>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            className="ml-auto lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="ปิดเมนู"
          >
            <X className="size-4" />
          </Button>
        </div>

        <nav className="scrollbar-thin flex-1 overflow-y-auto px-2.5 py-2">
          <ul className="space-y-0.5">{PRIMARY_NAV.map(renderNavItem)}</ul>

          <div className="mt-4 border-t border-border/70 pt-3">
            <button
              type="button"
              onClick={() => setAdvancedOpen((open) => !open)}
              aria-expanded={advancedOpen}
              title={collapsed ? "สถิติเชิงลึก" : undefined}
              className={cn(
                "mb-1 flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground",
                collapsed && "lg:justify-center lg:px-0",
              )}
            >
              <span className={cn(collapsed && "lg:sr-only")}>
                สถิติเชิงลึก
              </span>
              {advancedOpen ? (
                <ChevronDown aria-hidden="true" className="size-3.5 shrink-0" />
              ) : (
                <ChevronRight aria-hidden="true" className="size-3.5 shrink-0" />
              )}
            </button>
            {advancedOpen ? (
              <ul className="space-y-0.5">{ADVANCED_NAV.map(renderNavItem)}</ul>
            ) : null}
          </div>
        </nav>

        <div className="shrink-0 space-y-1 border-t border-border/70 p-2.5">
          <div
            className={cn(
              "flex items-center justify-between gap-1",
              collapsed && "lg:flex-col lg:justify-center",
            )}
          >
            <a
              href="https://xn--t3cmiit.com"
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                "flex min-w-0 items-center gap-2 rounded-lg px-2 py-1.5 text-[11px] text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground",
                collapsed && "lg:justify-center lg:px-2",
              )}
              title="แหล่งข้อมูล ผลหวย.com"
            >
              <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
              <span className={cn("truncate", collapsed && "lg:hidden")}>
                ผลหวย.com
              </span>
            </a>
            <div className="hidden lg:block">
              <ThemeToggle />
            </div>
          </div>

          <button
            type="button"
            onClick={toggleCollapsed}
            className={cn(
              "hidden w-full items-center gap-2 rounded-lg px-2 py-1.5 text-[11px] text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground lg:flex",
              collapsed && "justify-center",
            )}
          >
            {collapsed ? (
              <PanelLeftOpen aria-hidden="true" className="size-3.5" />
            ) : (
              <PanelLeftClose aria-hidden="true" className="size-3.5" />
            )}
            <span className={cn(collapsed && "hidden")}>ย่อเมนู</span>
          </button>
        </div>
      </aside>

      <div
        className={cn(
          "flex min-h-dvh flex-col transition-[padding] duration-200",
          collapsed ? "lg:pl-[64px]" : "lg:pl-[228px]",
        )}
      >
        {/* Minimal header on mobile only — desktop gets pure distraction-free canvas */}
        <header className="sticky top-0 z-30 flex h-13 items-center gap-3 border-b border-border/80 bg-card/90 px-4 backdrop-blur-md lg:hidden">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileOpen(true)}
            aria-label="เปิดเมนู"
          >
            <Menu className="size-4" />
          </Button>
          <p className="truncate text-sm font-semibold">{title}</p>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </header>

        <main className="w-full flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {children}
          <footer className="mt-12 border-t border-border/70 pt-6">
            <DataDisclaimer />
          </footer>
        </main>
      </div>
    </div>
  );
}
