import { AlertTriangle, CheckCircle2, XCircle, type LucideIcon } from "lucide-react"
import type { Activity } from "../../types"

const resultStyles: Record<
  Activity["result"],
  { icon: LucideIcon; className: string }
> = {
  success: {
    icon: CheckCircle2,
    className: "bg-success-soft text-success",
  },
  warning: {
    icon: AlertTriangle,
    className: "bg-warning-soft text-warning",
  },
  error: {
    icon: XCircle,
    className: "bg-danger-soft text-danger",
  },
}

export function ActivityResultIcon({
  result,
  size = "md",
}: {
  result: Activity["result"]
  size?: "sm" | "md"
}) {
  const style = resultStyles[result]
  const Icon = style.icon
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full ${style.className} ${size === "md" ? "h-8 w-8" : "h-6 w-6"}`}
    >
      <Icon className={size === "md" ? "h-4 w-4" : "h-3.5 w-3.5"} />
    </span>
  )
}
