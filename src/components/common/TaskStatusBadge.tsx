import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  RefreshCw,
  XCircle,
  type LucideIcon,
} from "lucide-react"
import { cn } from "../../lib/cn"
import type { TaskState, TaskStatus } from "../../types"

const statusConfig: Record<
  TaskStatus,
  { icon: LucideIcon; className: string; spin?: boolean }
> = {
  waiting: { icon: CircleDashed, className: "text-faint" },
  running: { icon: RefreshCw, className: "text-primary", spin: true },
  success: { icon: CheckCircle2, className: "text-success" },
  warning: { icon: AlertTriangle, className: "text-warning" },
  error: { icon: XCircle, className: "text-danger" },
}

export function TaskStatusBadge({ task }: { task: TaskState }) {
  const config = statusConfig[task.status]
  const Icon = config.icon

  return (
    <span
      title={task.message}
      className={cn(
        "flex min-w-0 items-center gap-1.5 text-xs font-medium",
        config.className,
      )}
    >
      <Icon
        className={cn(
          "h-3.5 w-3.5 shrink-0",
          config.spin && "animate-spin",
        )}
      />
      <span className="min-w-0 truncate">{task.message}</span>
    </span>
  )
}
