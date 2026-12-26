import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { monthlyStats } from "../../data/dashboard"
import { useChartPalette } from "../charts/chartPalette"

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: { name?: string; value?: number | string; color?: string }[]
  label?: string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-pop">
      <div className="mb-1 font-semibold text-foreground">Tháng {label}</div>
      {payload.map((entry) => (
        <div key={entry.name} className="flex items-center gap-2 text-muted">
          <span
            className="h-2 w-2 rounded-full"
            style={{ background: entry.color }}
          />
          {entry.name === "assets" ? "Tổng tài sản" : "Pages"}:{" "}
          <span className="font-semibold text-foreground">{entry.value}</span>
        </div>
      ))}
    </div>
  )
}

export function MonthlyStatsChart() {
  const palette = useChartPalette()

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={monthlyStats}
          margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
        >
          <defs>
            <linearGradient id="gradAssets" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={palette.assets} stopOpacity={0.28} />
              <stop
                offset="100%"
                stopColor={palette.assets}
                stopOpacity={0.02}
              />
            </linearGradient>
            <linearGradient id="gradPages" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={palette.pages} stopOpacity={0.22} />
              <stop offset="100%" stopColor={palette.pages} stopOpacity={0.02} />
            </linearGradient>
          </defs>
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
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: palette.grid }} />
          <Area
            type="monotone"
            dataKey="assets"
            name="assets"
            stroke={palette.assets}
            strokeWidth={2}
            fill="url(#gradAssets)"
          />
          <Area
            type="monotone"
            dataKey="pages"
            name="pages"
            stroke={palette.pages}
            strokeWidth={2}
            fill="url(#gradPages)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
