"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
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

export interface ComparisonDatum {
  value: string;
  [key: string]: string | number;
}

export function ComparisonBarChart({
  data,
  keys,
  height = 320,
}: {
  data: ComparisonDatum[];
  keys: Array<{ key: string; label: string }>;
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={chartGridStroke} vertical={false} />
        <XAxis dataKey="value" tick={chartAxisStyle} axisLine={false} tickLine={false} />
        <YAxis
          tick={chartAxisStyle}
          axisLine={false}
          tickLine={false}
          width={48}
          tickFormatter={(value) => `${Number(value).toFixed(1)}%`}
        />
        <Tooltip
          cursor={{ fill: "var(--muted)", opacity: 0.4 }}
          contentStyle={chartTooltipStyle}
          formatter={(value, name) => [
            `${Number(value ?? 0).toFixed(2)}%`,
            String(name),
          ]}
          labelFormatter={(label) => `เลข ${label}`}
        />
        <Legend
          wrapperStyle={{ fontSize: 12, color: "var(--muted-foreground)" }}
          iconType="square"
          iconSize={8}
        />
        {keys.map((entry, index) => (
          <Bar
            key={entry.key}
            dataKey={entry.key}
            name={entry.label}
            fill={index === 0 ? "var(--chart-1)" : "var(--chart-4)"}
            radius={[3, 3, 0, 0]}
            maxBarSize={26}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
