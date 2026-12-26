import { Columns3, RotateCcw } from "lucide-react"
import { Dropdown } from "../ui/Dropdown"

export interface ColumnVisibilityItem {
  key: string
  header: string
  hideable: boolean
  visible: boolean
}

interface ColumnVisibilityMenuProps {
  columns: ColumnVisibilityItem[]
  onToggle: (key: string) => void
  onReset: () => void
}

export function ColumnVisibilityMenu({
  columns,
  onToggle,
  onReset,
}: ColumnVisibilityMenuProps) {
  return (
    <Dropdown
      ariaLabel="Chọn cột hiển thị"
      trigger={
        <span className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm font-medium text-muted hover:border-primary/40 hover:text-primary">
          <Columns3 className="h-4 w-4" />
          Cột
        </span>
      }
    >
      <div className="px-3.5 pb-1 pt-1 text-[10px] font-semibold tracking-widest text-faint uppercase">
        Hiển thị cột
      </div>
      <div className="max-h-64 overflow-y-auto py-1">
        {columns.map((column) => (
          <label
            key={column.key}
            className={`flex cursor-pointer items-center gap-2.5 px-3.5 py-1.5 text-sm hover:bg-primary-soft ${
              column.hideable ? "" : "cursor-not-allowed opacity-60"
            }`}
          >
            <input
              type="checkbox"
              checked={column.visible}
              disabled={!column.hideable}
              onChange={() => onToggle(column.key)}
              className="h-4 w-4 shrink-0 rounded border-line accent-primary"
            />
            <span className="truncate text-foreground">{column.header}</span>
          </label>
        ))}
      </div>
      <div className="my-1 border-t border-line" />
      <button
        type="button"
        onClick={onReset}
        className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm text-muted hover:bg-primary-soft hover:text-primary"
      >
        <RotateCcw className="h-4 w-4" />
        Đặt lại
      </button>
    </Dropdown>
  )
}
