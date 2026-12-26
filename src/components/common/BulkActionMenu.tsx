import { BriefcaseBusiness, ChevronRight, Code2 } from "lucide-react"
import type { ComponentType } from "react"
import { cn } from "../../lib/cn"
import type { BulkAction, BulkActionContext } from "../../types"

interface BulkActionMenuProps<T> {
  actions: BulkAction<T>[]
  selectedRows: T[]
  label?: string
  disabled?: boolean
  open: boolean
  onToggle: () => void
  context?: BulkActionContext
}

function ActionIcon({
  icon: Icon,
  className,
}: {
  icon?: ComponentType<{ className?: string }>
  className?: string
}) {
  if (!Icon) return null
  return <Icon className={className} />
}

export function BulkActionMenu<T>({
  actions,
  selectedRows,
  label = "Hành động",
  disabled,
  open,
  onToggle,
  context,
}: BulkActionMenuProps<T>) {
  const visibleActions = actions.filter((action) => !action.disabled)
  if (visibleActions.length === 0) return null

  const menuDisabled = disabled ?? selectedRows.length === 0
  const MenuIcon = label === "API" ? Code2 : BriefcaseBusiness

  return (
    <section className="flex flex-col gap-2">
      <button
        type="button"
        disabled={menuDisabled}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={onToggle}
        className={cn(
          "group flex min-h-11 items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-sm font-semibold shadow-card transition duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:scale-[0.99]",
          menuDisabled
            ? "cursor-not-allowed border-line bg-surface text-foreground opacity-50"
            : open
              ? "border-primary/50 bg-primary-soft text-primary shadow-pop"
              : "border-line bg-surface text-foreground hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-pop",
        )}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span
            className={cn(
              "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors",
              open ? "bg-primary text-white" : "bg-app text-muted group-hover:bg-primary-soft group-hover:text-primary",
            )}
          >
            <MenuIcon className="h-4 w-4" />
          </span>
          <span className="truncate">{label}</span>
          {selectedRows.length > 0 && (
            <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-xs font-bold text-primary">
              {selectedRows.length}
            </span>
          )}
        </span>
        <ChevronRight
          className={cn(
            "h-4 w-4 shrink-0 text-muted transition-transform duration-300 ease-out",
            open && "rotate-90 text-primary",
          )}
        />
      </button>
      <div
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-300 ease-out",
          open ? "grid-rows-[1fr] opacity-100" : "pointer-events-none grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div
            role="menu"
            aria-label={`${label} chức năng`}
            className={cn(
              "origin-left rounded-xl border border-line bg-surface py-1.5 shadow-pop transition-[transform,opacity] duration-300 ease-out",
              open ? "scale-100 opacity-100" : "scale-75 opacity-0",
            )}
          >
            {visibleActions.map((action) => (
              <button
                key={action.id}
                type="button"
                role="menuitem"
                disabled={action.disabled}
                onClick={() => {
                  void action.onClick(selectedRows, context)
                }}
                className={cn(
                  "flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm disabled:opacity-50",
                  action.danger
                    ? "text-danger hover:bg-danger-soft"
                    : "text-foreground hover:bg-primary-soft hover:text-primary",
                )}
              >
                <ActionIcon icon={action.icon} className="h-4 w-4" />
                {action.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
