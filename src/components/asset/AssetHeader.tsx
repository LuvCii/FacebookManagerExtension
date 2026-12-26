import type { ReactNode } from "react"

export interface AssetHeaderStat {
  label: string
  value: string
}

interface AssetHeaderProps {
  icon: ReactNode
  name: string
  subtitle?: string
  badges?: ReactNode
  actions?: ReactNode
  stats?: AssetHeaderStat[]
}

export function AssetHeader({
  icon,
  name,
  subtitle,
  badges,
  actions,
  stats,
}: AssetHeaderProps) {
  return (
    <div className="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          {icon}
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold tracking-tight text-foreground">
              {name}
            </h1>
            {subtitle && (
              <p className="mt-0.5 truncate font-mono text-xs text-muted">
                {subtitle}
              </p>
            )}
            {badges && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {badges}
              </div>
            )}
          </div>
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        )}
      </div>

      {stats && stats.length > 0 && (
        <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-4 sm:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="min-w-0">
              <dt className="truncate text-xs text-muted">{stat.label}</dt>
              <dd className="mt-1 truncate text-lg font-semibold tracking-tight text-foreground">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}
