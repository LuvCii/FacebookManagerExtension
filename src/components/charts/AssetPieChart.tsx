import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts"
import { assetDistribution } from "../../data/dashboard"

const total = assetDistribution.reduce((sum, item) => sum + item.value, 0)

export function AssetPieChart() {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div className="h-52 w-full sm:w-1/2">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={assetDistribution}
              dataKey="value"
              nameKey="name"
              innerRadius={52}
              outerRadius={78}
              paddingAngle={3}
              strokeWidth={0}
            >
              {assetDistribution.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                background: "var(--surface)",
                border: "1px solid var(--border)",
                borderRadius: 10,
                fontSize: 12,
                color: "var(--text)",
              }}
              formatter={(value, name) => [
                `${String(value)} tài sản`,
                String(name),
              ]}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <ul className="w-full space-y-2.5 sm:w-1/2">
        {assetDistribution.map((entry) => (
          <li key={entry.name} className="flex items-center gap-2.5 text-sm">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ background: entry.color }}
            />
            <span className="min-w-0 flex-1 truncate text-muted">
              {entry.name}
            </span>
            <span className="font-semibold text-foreground">
              {String(entry.value)}
            </span>
            <span className="w-10 text-right text-xs text-faint">
              {Math.round((entry.value / total) * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
