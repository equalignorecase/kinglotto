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
import type { CalendarGroup } from "@/lib/analytics/calendar";
import {
  chartAxisStyle,
  chartGridStroke,
  chartTooltipStyle,
} from "./chart-config";

export function CalendarBarChart({
  data,
  height = 260,
}: {
  data: CalendarGroup[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={chartGridStroke} vertical={false} />
        <XAxis
          dataKey="label"
          tick={chartAxisStyle}
          axisLine={false}
          tickLine={false}
          interval={0}
        />
        <YAxis
          allowDecimals={false}
          tick={chartAxisStyle}
          axisLine={false}
          tickLine={false}
          width={36}
        />
        <Tooltip
          cursor={{ fill: "var(--muted)", opacity: 0.4 }}
          contentStyle={chartTooltipStyle}
          formatter={(value) => [
            `${Number(value ?? 0).toLocaleString("th-TH")} งวด`,
            "จำนวนงวด",
          ]}
        />
        <Bar
          dataKey="drawCount"
          fill="var(--chart-2)"
          radius={[3, 3, 0, 0]}
          maxBarSize={44}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
