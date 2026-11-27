"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { CountEntry } from "@/lib/analytics/types";
import {
  chartAxisStyle,
  chartGridStroke,
  chartTooltipStyle,
} from "./chart-config";

export function DigitBarChart({
  data,
  height = 260,
  showRelative = false,
}: {
  data: CountEntry[];
  height?: number;
  showRelative?: boolean;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={chartGridStroke} vertical={false} />
        <XAxis dataKey="value" tick={chartAxisStyle} axisLine={false} tickLine={false} />
        <YAxis tick={chartAxisStyle} axisLine={false} tickLine={false} width={44} />
        <Tooltip
          cursor={{ fill: "var(--muted)", opacity: 0.4 }}
          contentStyle={chartTooltipStyle}
          formatter={(value) => [
            showRelative
              ? `${(Number(value ?? 0) * 100).toFixed(2)}%`
              : Number(value ?? 0).toLocaleString("th-TH"),
            showRelative ? "สัดส่วน" : "จำนวนครั้ง",
          ]}
          labelFormatter={(label) => `เลข ${label}`}
        />
        <Bar
          dataKey={showRelative ? "relative" : "count"}
          fill="var(--chart-2)"
          radius={[3, 3, 0, 0]}
          maxBarSize={44}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
