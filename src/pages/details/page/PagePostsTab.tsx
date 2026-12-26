import { useMemo, useState } from "react"
import { Navigate, useParams } from "react-router-dom"
import { DataTable, type DataTableColumn } from "../../../components/common/DataTable"
import { Badge } from "../../../components/ui/Badge"
import { usePage } from "../../../hooks/usePages"
import { mockPosts } from "../../../data/posts"
import { useTableRun } from "../../../hooks/useTableRun"
import type { Post } from "../../../types"

const statusLabels: Record<Post["status"], { label: string; tone: "success" | "violet" | "danger" }> = {
  published: { label: "Đã đăng", tone: "success" },
  scheduled: { label: "Đã lên lịch", tone: "violet" },
  failed: { label: "Thất bại", tone: "danger" },
}

export function PagePostsTab() {
  const { pageId } = useParams<{ pageId: string }>()
  const page = usePage(pageId)
  const [query, setQuery] = useState("")
  const run = useTableRun({ onRun: () => [] })

  const rows = useMemo(
    () =>
      page
        ? mockPosts.filter((post) => post.postId.startsWith(page.pageId))
        : [],
    [page],
  )

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter((post) => post.message.toLowerCase().includes(needle))
  }, [query, rows])

  const columns: DataTableColumn<Post>[] = [
    {
      key: "message",
      header: "Nội dung",
      hideable: false,
      render: (row) => (
        <div className="max-w-96">
          <div className="truncate text-sm text-foreground">{row.message}</div>
          <div className="truncate font-mono text-xs text-muted">{row.postId}</div>
        </div>
      ),
    },
    {
      key: "publishedAt",
      header: "Ngày đăng",
      sortable: true,
      sortValue: (row) => row.publishedAt,
      render: (row) => <span className="text-muted">{row.publishedAt}</span>,
    },
    {
      key: "reactions",
      header: "Cảm xúc",
      align: "right",
      sortable: true,
      sortValue: (row) => row.reactions,
      render: (row) => <span className="font-medium">{String(row.reactions)}</span>,
    },
    {
      key: "comments",
      header: "Bình luận",
      align: "right",
      sortable: true,
      sortValue: (row) => row.comments,
      render: (row) => <span className="font-medium">{String(row.comments)}</span>,
    },
    {
      key: "shares",
      header: "Chia sẻ",
      align: "right",
      sortable: true,
      sortValue: (row) => row.shares,
      render: (row) => <span className="font-medium">{String(row.shares)}</span>,
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (row) => {
        const entry = statusLabels[row.status]
        return <Badge tone={entry.tone}>{entry.label}</Badge>
      },
    },
  ]

  if (!page) return <Navigate to="/pages" replace />

  return (
    <DataTable
      columns={columns}
      rows={filtered}
      rowKey={(row) => row.id}
      ariaLabel={`Bảng bài viết của ${page.name}`}
      initialSort={{ key: "publishedAt", direction: "desc" }}
      tableId={`page-${page.id}-posts`}
      emptyMessage="Page chưa có bài viết."
      runConfig={{ draft: run.draft, onChange: run.setDraft, errors: run.errors }}
      toolbar={{
        searchValue: query,
        onSearchChange: setQuery,
        searchPlaceholder: "Tìm theo nội dung bài viết...",
        resultCount: filtered.length,
      }}
    />
  )
}
