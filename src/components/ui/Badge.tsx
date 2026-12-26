import type { ReactNode } from "react"

export type BadgeTone =
  | "primary"
  | "success"
  | "warning"
  | "danger"
  | "neutral"
  | "violet"

interface BadgeProps {
  tone?: BadgeTone
  className?: string
  children: ReactNode
}

const toneClasses: Record<BadgeTone, string> = {
  primary: "bg-primary-soft/80 text-primary",
  success: "bg-success-soft/80 text-success",
  warning: "bg-warning-soft/80 text-warning",
  danger: "bg-danger-soft/80 text-danger",
  neutral: "bg-line text-muted dark:bg-white/10 dark:text-faint",
  violet: "bg-violet-soft/80 text-violet",
}

export function Badge({
  tone = "neutral",
  className = "",
  children,
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-lg px-2.5 py-0.5 text-xs font-medium leading-none ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  )
}