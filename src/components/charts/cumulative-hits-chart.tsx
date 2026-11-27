"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  chartAxisStyle,
  chartGridStroke,
  chartTooltipStyle,
} from "./chart-config";

export interface CumulativeDatum {
  drawDate: string;
  cumulativeHits: number;
  baselineCumulativeHits: number;
}

export function CumulativeHitsChart({
  data,
  height = 300,
}: {
  data: CumulativeDatum[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={chartGridStroke} />
        <XAxis
          dataKey="drawDate"
          tick={chartAxisStyle}
          axisLine={false}
          tickLine={false}
          minTickGap={40}
        />
        <YAxis
          allowDecimals={false}
          tick={chartAxisStyle}
          axisLine={false}
          tickLine={false}
          width={40}
        />
        <Tooltip
          contentStyle={chartTooltipStyle}
          formatter={(value, name) => [
            `${Number(value ?? 0).toLocaleString("th-TH")} ครั้ง`,
            String(name),
          ]}
        />
        <Legend
          wrapperStyle={{ fontSize: 12, color: "var(--muted-foreground)" }}
          iconType="plainline"
        />
        <Line
          type="monotone"
          dataKey="cumulativeHits"
          name="กลยุทธ์"
          stroke="var(--chart-1)"
          strokeWidth={2}
          dot={false}
        />
        <Line
          type="monotone"
          dataKey="baselineCumulativeHits"
          name="ฐานสุ่ม"
          stroke="var(--chart-4)"
          strokeWidth={2}
          strokeDasharray="4 4"
          dot={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
