import { useMemo, useState } from "react"
import { Navigate, useParams } from "react-router-dom"
import { DataTable, type DataTableColumn } from "../../../components/common/DataTable"
import { StatusBadge } from "../../../components/common/StatusBadge"
import { Avatar } from "../../../components/ui/Avatar"
import { Badge } from "../../../components/ui/Badge"
import { getBusinessById, getUsersByBusiness } from "../../../data/lookup"
import { useTableRun } from "../../../hooks/useTableRun"
import type { ManagedUser } from "../../../types"

const roleTones: Record<string, "primary" | "violet" | "warning" | "neutral"> = {
  "Quản trị viên": "primary",
  "Quản lý tài sản": "violet",
  "Quản lý quảng cáo": "warning",
  "Biên tập viên": "neutral",
  "Xem báo cáo": "neutral",
}

export function BusinessUsersTab() {
  const { businessId } = useParams<{ businessId: string }>()
  const business = businessId ? getBusinessById(businessId) : undefined
  const [query, setQuery] = useState("")
  const run = useTableRun({ onRun: () => [] })

  const rows = useMemo(
    () => (business ? getUsersByBusiness(business.id) : []),
    [business],
  )

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter(
      (row) =>
        row.name.toLowerCase().includes(needle) ||
        row.email.toLowerCase().includes(needle),
    )
  }, [query, rows])

  const columns: DataTableColumn<ManagedUser>[] = [
    {
      key: "name",
      header: "Người dùng",
      hideable: false,
      sortable: true,
      sortValue: (row) => row.name,
      render: (row) => (
        <div className="flex items-center gap-3">
          <Avatar initials={row.avatar} size="md" />
          <div className="min-w-0">
            <div className="truncate text-sm font-medium text-foreground">{row.name}</div>
            <div className="truncate text-xs text-muted">{row.email}</div>
          </div>
        </div>
      ),
    },
    {
      key: "role",
      header: "Vai trò",
      sortable: true,
      sortValue: (row) => row.role,
      render: (row) => <Badge tone={roleTones[row.role] ?? "neutral"}>{row.role}</Badge>,
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (row) => <StatusBadge status={row.status} />,
    },
  ]

  if (!business) return <Navigate to="/businesses" replace />

  return (
    <DataTable
      columns={columns}
      rows={filtered}
      rowKey={(row) => row.id}
      ariaLabel={`Bảng người dùng thuộc ${business.name}`}
      initialSort={{ key: "name", direction: "asc" }}
      tableId={`business-${business.id}-users`}
      emptyMessage="Business chưa có người dùng nào."
      runConfig={{ draft: run.draft, onChange: run.setDraft, errors: run.errors }}
      toolbar={{
        searchValue: query,
        onSearchChange: setQuery,
        searchPlaceholder: "Tìm theo tên hoặc email...",
        resultCount: filtered.length,
      }}
    />
  )
}
