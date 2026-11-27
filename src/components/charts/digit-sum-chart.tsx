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

export function DigitSumChart({
  data,
  height = 240,
}: {
  data: CountEntry[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={chartGridStroke} vertical={false} />
        <XAxis dataKey="value" tick={chartAxisStyle} axisLine={false} tickLine={false} />
        <YAxis tick={chartAxisStyle} axisLine={false} tickLine={false} width={40} />
        <Tooltip
          cursor={{ fill: "var(--muted)", opacity: 0.4 }}
          contentStyle={chartTooltipStyle}
          formatter={(value) => [
            Number(value ?? 0).toLocaleString("th-TH"),
            "จำนวนครั้ง",
          ]}
          labelFormatter={(label) => `ผลรวมหลัก ${label}`}
        />
        <Bar
          dataKey="count"
          fill="var(--chart-3)"
          radius={[3, 3, 0, 0]}
          maxBarSize={36}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
