import { ChevronLeft, ChevronRight } from "lucide-react"

interface PaginationProps {
  page: number
  totalPages: number
  totalItems: number
  pageSize: number
  onPageChange: (page: number) => void
}

function pageNumbers(current: number, total: number): (number | "...")[] {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1)
  const pages: (number | "...")[] = []
  pages.push(1)
  if (current > 3) pages.push("...")
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  for (let page = start; page <= end; page += 1) pages.push(page)
  if (current < total - 2) pages.push("...")
  pages.push(total)
  return pages
}

export function Pagination({
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
}: PaginationProps) {
  if (totalPages <= 1) {
    return (
      <div className="border-t border-line px-4 py-3 text-sm text-muted">
        Hiển thị {totalItems} kết quả
      </div>
    )
  }

  const from = (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, totalItems)

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
      <span className="text-sm text-muted">
        Hiển thị {from}–{to} / {totalItems} kết quả
      </span>

      <nav aria-label="Phân trang" className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Trang trước"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-muted hover:text-foreground disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        {pageNumbers(page, totalPages).map((value, index) => {
          if (value === "...") {
            return (
              <span key={`ellipsis-${String(index)}`} className="px-1 text-sm text-faint">
                …
              </span>
            )
          }
          const isActive = value === page
          return (
            <button
              key={value}
              type="button"
              aria-label={`Đi đến trang ${String(value)}`}
              aria-current={isActive ? "page" : undefined}
              onClick={() => onPageChange(value)}
              className={`min-w-8 rounded-lg px-2.5 py-1 text-sm font-medium ${
                isActive
                  ? "bg-primary text-white shadow-card"
                  : "bg-surface text-muted hover:bg-line/60 hover:text-foreground border border-line"
              }`}
            >
              {value}
            </button>
          )
        })}

        <button
          type="button"
          aria-label="Trang sau"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-muted hover:text-foreground disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </nav>
    </div>
  )
}
