import { RefreshCw } from "lucide-react"
import type { ReactNode } from "react"
import { SearchInput } from "../ui/SearchInput"

export interface DataTableToolbarConfig {
  searchValue: string
  onSearchChange: (value: string) => void
  searchPlaceholder?: string
  filters?: ReactNode
  actions?: ReactNode
  resultCount?: number
  onRefresh?: () => void
}

interface DataTableToolbarProps extends DataTableToolbarConfig {
  columnMenu?: ReactNode
}

export function DataTableToolbar({
  searchValue,
  onSearchChange,
  searchPlaceholder,
  filters,
  actions,
  resultCount,
  onRefresh,
  columnMenu,
}: DataTableToolbarProps) {
  return (
    <div className="flex flex-col gap-3 border-b border-line bg-app/40 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        <SearchInput
          value={searchValue}
          onChange={onSearchChange}
          placeholder={searchPlaceholder}
          className="w-full sm:w-72"
        />
        {filters}
        {resultCount != null && (
          <span className="whitespace-nowrap text-sm text-muted">
            {resultCount} kết quả
          </span>
        )}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {columnMenu}
        {onRefresh && (
          <button
            type="button"
            aria-label="Làm mới dữ liệu"
            onClick={onRefresh}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-muted hover:border-primary/40 hover:text-primary"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        )}
        {actions}
      </div>
    </div>
  )
}
