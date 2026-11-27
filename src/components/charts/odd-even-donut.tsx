"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { chartTooltipStyle } from "./chart-config";

export function OddEvenDonut({
  even,
  odd,
  height = 220,
  labels = ["คู่", "คี่"],
}: {
  even: number;
  odd: number;
  height?: number;
  labels?: [string, string];
}) {
  const data = [
    { name: labels[0], value: even },
    { name: labels[1], value: odd },
  ];
  const total = even + odd;

  return (
    <div className="relative" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius="62%"
            outerRadius="86%"
            paddingAngle={2}
            strokeWidth={0}
          >
            <Cell fill="var(--chart-1)" />
            <Cell fill="var(--chart-4)" />
          </Pie>
          <Tooltip
            contentStyle={chartTooltipStyle}
            formatter={(value, name) => [
              `${Number(value ?? 0).toLocaleString("th-TH")} (${total > 0 ? ((Number(value ?? 0) / total) * 100).toFixed(1) : "0.0"}%)`,
              String(name),
            ]}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="tnum text-xl font-semibold">
          {total.toLocaleString("th-TH")}
        </span>
        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
          หลักทั้งหมด
        </span>
      </div>
    </div>
  );
}
