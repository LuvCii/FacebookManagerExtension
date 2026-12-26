import type { HealthMetric } from "../../types"

const ringColors: Record<HealthMetric["accent"], string> = {
  primary: "#2563eb",
  success: "#16a34a",
  warning: "#d97706",
  danger: "#dc2626",
  violet: "#7c3aed",
}

export function RingMetric({ metric }: { metric: HealthMetric }) {
  const radius = 22
  const circumference = 2 * Math.PI * radius
  const offset =
    circumference * (1 - Math.min(100, Math.max(0, metric.percent)) / 100)

  return (
    <div className="flex items-center gap-4">
      <svg width={54} height={54} viewBox="0 0 54 54" className="shrink-0">
        <circle
          cx={27}
          cy={27}
          r={radius}
          fill="none"
          stroke="var(--border)"
          strokeWidth={5}
        />
        <circle
          cx={27}
          cy={27}
          r={radius}
          fill="none"
          stroke={ringColors[metric.accent]}
          strokeWidth={5}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 27 27)"
        />
        <text
          x={27}
          y={28}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={11}
          fontWeight={700}
          fill="var(--text)"
        >
          {metric.percent}%
        </text>
      </svg>
      <div className="min-w-0">
        <div className="truncate text-sm font-semibold text-foreground">
          {metric.label}
        </div>
        <div className="truncate text-xs text-muted">
          {metric.value} {metric.sub}
        </div>
      </div>
    </div>
  )
}
