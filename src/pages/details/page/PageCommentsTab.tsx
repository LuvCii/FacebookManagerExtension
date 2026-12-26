import { useMemo, useState } from "react"
import { Navigate, useParams } from "react-router-dom"
import { DataTable, type DataTableColumn } from "../../../components/common/DataTable"
import { Avatar } from "../../../components/ui/Avatar"
import { Badge } from "../../../components/ui/Badge"
import { usePage } from "../../../hooks/usePages"
import { mockComments } from "../../../data/comments"
import { mockPosts } from "../../../data/posts"
import { useTableRun } from "../../../hooks/useTableRun"
import type { Comment } from "../../../types"

export function PageCommentsTab() {
  const { pageId } = useParams<{ pageId: string }>()
  const page = usePage(pageId)
  const [query, setQuery] = useState("")
  const run = useTableRun({ onRun: () => [] })

  const pagePosts = useMemo(
    () =>
      new Set(
        page
          ? mockPosts
              .filter((post) => post.postId.startsWith(page.pageId))
              .map((post) => post.postId)
          : [],
      ),
    [page],
  )

  const rows = useMemo(
    () => mockComments.filter((comment) => pagePosts.has(comment.postId)),
    [pagePosts],
  )

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter(
      (comment) =>
        comment.message.toLowerCase().includes(needle) ||
        comment.author.toLowerCase().includes(needle),
    )
  }, [query, rows])

  const columns: DataTableColumn<Comment>[] = [
    {
      key: "author",
      header: "Người bình luận",
      hideable: false,
      render: (row) => (
        <div className="flex items-center gap-3">
          <Avatar initials={row.avatar} size="sm" />
          <span className="truncate text-sm font-medium text-foreground">
            {row.author}
          </span>
        </div>
      ),
    },
    {
      key: "message",
      header: "Nội dung",
      render: (row) => (
        <div className="max-w-96 truncate text-sm text-muted">{row.message}</div>
      ),
    },
    {
      key: "postId",
      header: "Bài viết",
      render: (row) => (
        <span className="font-mono text-xs text-muted">{row.postId}</span>
      ),
    },
    {
      key: "postedAt",
      header: "Thời gian",
      sortable: true,
      sortValue: (row) => row.postedAt,
      render: (row) => <span className="text-muted">{row.postedAt}</span>,
    },
    {
      key: "hidden",
      header: "Hiển thị",
      render: (row) =>
        row.hidden ? <Badge tone="neutral">Đã ẩn</Badge> : <Badge tone="success">Công khai</Badge>,
    },
  ]

  if (!page) return <Navigate to="/pages" replace />

  return (
    <DataTable
      columns={columns}
      rows={filtered}
      rowKey={(row) => row.id}
      ariaLabel={`Bảng bình luận của ${page.name}`}
      initialSort={{ key: "postedAt", direction: "desc" }}
      tableId={`page-${page.id}-comments`}
      emptyMessage="Page chưa có bình luận."
      runConfig={{ draft: run.draft, onChange: run.setDraft, errors: run.errors }}
      toolbar={{
        searchValue: query,
        onSearchChange: setQuery,
        searchPlaceholder: "Tìm theo người bình luận hoặc nội dung...",
        resultCount: filtered.length,
      }}
    />
  )
}
