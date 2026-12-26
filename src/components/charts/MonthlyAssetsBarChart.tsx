import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { monthlyStats } from "../../data/dashboard"
import { useChartPalette } from "./chartPalette"

export function MonthlyAssetsBarChart() {
  const palette = useChartPalette()

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={monthlyStats}
          margin={{ top: 4, right: 8, left: -18, bottom: 0 }}
          barGap={6}
        >
          <CartesianGrid
            stroke={palette.grid}
            strokeDasharray="3 3"
            vertical={false}
          />
          <XAxis
            dataKey="month"
            tick={{ fill: palette.tick, fontSize: 11 }}
            axisLine={{ stroke: palette.grid }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: palette.tick, fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: 10,
              fontSize: 12,
            }}
            cursor={{ fill: "color-mix(in srgb, var(--border) 40%, transparent)" }}
            formatter={(value, key) => [
              String(value),
              key === "assets" ? "Tổng tài sản" : "Pages",
            ]}
          />
          <Bar
            dataKey="assets"
            name="assets"
            fill={palette.assets}
            radius={[6, 6, 0, 0]}
            barSize={10}
          />
          <Bar
            dataKey="pages"
            name="pages"
            fill={palette.pages}
            radius={[6, 6, 0, 0]}
            barSize={10}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
