import { ArrowDownRight, ArrowUpRight, Minus, type LucideIcon } from "lucide-react"
import type { Accent, StatItem } from "../../types"

const accentClasses: Record<Accent, { chip: string; glow: string }> = {
  primary: { chip: "bg-primary-soft text-primary", glow: "from-primary/12" },
  success: { chip: "bg-success-soft text-success", glow: "from-success/12" },
  warning: { chip: "bg-warning-soft text-warning", glow: "from-warning/12" },
  danger: { chip: "bg-danger-soft text-danger", glow: "from-danger/12" },
  violet: { chip: "bg-violet-soft text-violet", glow: "from-violet/12" },
}

const deltaClasses = {
  up: "bg-success-soft text-success",
  down: "bg-danger-soft text-danger",
  steady: "bg-line text-muted dark:bg-white/10 dark:text-faint",
} as const

const deltaIcons = {
  up: ArrowUpRight,
  down: ArrowDownRight,
  steady: Minus,
} as const

interface StatCardProps {
  stat: StatItem
  icon: LucideIcon
  accent: Accent
}

export function StatCard({ stat, icon: Icon, accent }: StatCardProps) {
  const DeltaIcon = deltaIcons[stat.deltaType]

  return (
    <div className="relative overflow-hidden rounded-card border border-line bg-surface p-5 shadow-card">
      <div
        className={`pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br to-transparent ${accentClasses[accent].glow}`}
      />

      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${accentClasses[accent].chip}`}
          >
            <Icon className="h-4 w-4" />
          </span>
          <span className="truncate text-sm font-medium text-muted">
            {stat.label}
          </span>
        </div>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${deltaClasses[stat.deltaType]}`}
        >
          {stat.delta}
        </span>
      </div>

      <div className="mt-4 text-3xl font-semibold tracking-tight text-foreground">
        {stat.value}
      </div>

      <div className="mt-4 flex items-center gap-1.5 border-t border-line pt-3 text-xs text-muted">
        <DeltaIcon className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{stat.comparison}</span>
      </div>
    </div>
  )
}
