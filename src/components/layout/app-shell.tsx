"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  CalendarDays,
  CircleDot,
  Dices,
  ExternalLink,
  Fingerprint,
  FlaskConical,
  GitCompareArrows,
  HeartPulse,
  History,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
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

interface NavGroup {
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "ภาพรวม",
    items: [
      { href: "/", label: "แดชบอร์ด", icon: LayoutDashboard },
      { href: "/history", label: "ผลย้อนหลัง", icon: History },
    ],
  },
  {
    label: "วิเคราะห์สถิติ",
    items: [
      { href: "/frequency", label: "ความถี่ตัวเลข", icon: BarChart3 },
      { href: "/hot-cold", label: "เลขร้อน / เลขเย็น", icon: Activity },
      { href: "/missing", label: "เลขที่หายไป", icon: TimerOff },
      { href: "/odd-even", label: "คู่ / คี่", icon: CircleDot },
      { href: "/patterns", label: "รูปแบบเลข", icon: Fingerprint },
      { href: "/calendar", label: "ปฏิทินผลรางวัล", icon: CalendarDays },
      { href: "/comparison", label: "เปรียบเทียบหวย", icon: GitCompareArrows },
    ],
  },
  {
    label: "เครื่องมือ",
    items: [
      { href: "/backtest", label: "Backtesting", icon: FlaskConical },
      { href: "/generator", label: "สร้างชุดตัวเลข", icon: Dices },
    ],
  },
  {
    label: "ระบบ",
    items: [{ href: "/data-health", label: "สุขภาพข้อมูล", icon: HeartPulse }],
  },
];

const TITLES: Record<string, string> = {
  "/": "แดชบอร์ด",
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

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const stored = window.localStorage.getItem("kinglotto:sidebar");
      if (stored === "collapsed") setCollapsed(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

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

  return (
    <div className="min-h-dvh bg-background">
      {mobileOpen ? (
        <button
          type="button"
          aria-label="ปิดเมนู"
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col border-r border-border bg-background transition-[width,transform] duration-200",
          collapsed ? "lg:w-[72px]" : "lg:w-[264px]",
          "w-[280px]",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
        )}
      >
        <div
          className={cn(
            "flex h-16 shrink-0 items-center gap-3 border-b border-border px-4",
            collapsed && "lg:justify-center lg:px-2",
          )}
        >
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2.5"
            aria-label="KingLotto หน้าหลัก"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-foreground/15 bg-primary text-[13px] font-semibold text-primary-foreground">
              K
            </span>
            <span
              className={cn(
                "min-w-0 leading-tight",
                collapsed && "lg:hidden",
              )}
            >
              <span className="block text-sm font-semibold tracking-tight">
                KingLotto
              </span>
              <span className="block text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                Lottery Analytics
              </span>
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

        <nav className="scrollbar-thin flex-1 overflow-y-auto px-2 py-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="mb-4 last:mb-0">
              <p
                className={cn(
                  "mb-1 px-3 text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground",
                  collapsed && "lg:sr-only",
                )}
              >
                {group.label}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname.startsWith(item.href);
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        title={collapsed ? item.label : undefined}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          "group flex h-9 items-center gap-2.5 rounded-md px-3 text-[13px] font-medium transition-colors",
                          active
                            ? "bg-secondary text-foreground"
                            : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                          collapsed && "lg:justify-center lg:px-0",
                        )}
                      >
                        <Icon
                          className={cn(
                            "size-4 shrink-0",
                            active ? "opacity-100" : "opacity-70",
                          )}
                        />
                        <span className={cn("truncate", collapsed && "lg:hidden")}>
                          {item.label}
                        </span>
                        {active ? (
                          <span
                            className={cn(
                              "ml-auto size-1.5 rounded-full bg-foreground",
                              collapsed && "lg:hidden",
                            )}
                          />
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-border p-3">
          <a
            href="https://xn--t3cmiit.com"
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              "flex items-center gap-2 rounded-md px-2 py-1.5 text-[11px] text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground",
              collapsed && "lg:justify-center",
            )}
            title="ผลหวย.com"
          >
            <ExternalLink className="size-3.5 shrink-0" />
            <span className={cn(collapsed && "lg:hidden")}>
              ข้อมูลจาก ผลหวย.com
            </span>
          </a>
          <button
            type="button"
            onClick={toggleCollapsed}
            className={cn(
              "mt-1 hidden w-full items-center gap-2 rounded-md px-2 py-1.5 text-[11px] text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground lg:flex",
              collapsed && "justify-center",
            )}
          >
            {collapsed ? (
              <PanelLeftOpen className="size-3.5" />
            ) : (
              <PanelLeftClose className="size-3.5" />
            )}
            <span className={cn(collapsed && "hidden")}>ย่อเมนู</span>
          </button>
        </div>
      </aside>

      <div
        className={cn(
          "flex min-h-dvh flex-col transition-[padding] duration-200",
          collapsed ? "lg:pl-[72px]" : "lg:pl-[264px]",
        )}
      >
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-background/85 px-4 backdrop-blur-md sm:px-6">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="เปิดเมนู"
          >
            <Menu className="size-4" />
          </Button>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{title}</p>
            <p className="truncate text-[11px] text-muted-foreground">
              วิเคราะห์สถิติจากข้อมูลย้อนหลัง · เวลาไทย (Asia/Bangkok)
            </p>
          </div>
          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {children}
          <footer className="mt-10 border-t border-border pt-6">
            <DataDisclaimer />
          </footer>
        </main>
      </div>
    </div>
  );
}
