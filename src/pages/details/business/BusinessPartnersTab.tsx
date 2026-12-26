import { useMemo, useState } from "react"
import { Navigate, useParams } from "react-router-dom"
import { DataTable, type DataTableColumn } from "../../../components/common/DataTable"
import { Badge } from "../../../components/ui/Badge"
import { getBusinessById, getPartnersByBusiness } from "../../../data/lookup"
import { useTableRun } from "../../../hooks/useTableRun"
import type { Partner } from "../../../types"

const statusLabels: Record<Partner["status"], { label: string; tone: "success" | "warning" | "neutral" }> = {
  accepted: { label: "Đã chấp nhận", tone: "success" },
  pending: { label: "Chờ xác nhận", tone: "warning" },
  revoked: { label: "Đã thu hồi", tone: "neutral" },
}

export function BusinessPartnersTab() {
  const { businessId } = useParams<{ businessId: string }>()
  const business = businessId ? getBusinessById(businessId) : undefined
  const [query, setQuery] = useState("")
  const run = useTableRun({ onRun: () => [] })

  const rows = useMemo(
    () => (business ? getPartnersByBusiness(business.id) : []),
    [business],
  )

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter((row) => row.name.toLowerCase().includes(needle))
  }, [query, rows])

  const columns: DataTableColumn<Partner>[] = [
    {
      key: "name",
      header: "Đối tác",
      hideable: false,
      sortable: true,
      sortValue: (row) => row.name,
      render: (row) => <span className="text-sm font-medium text-foreground">{row.name}</span>,
    },
    {
      key: "type",
      header: "Loại",
      sortable: true,
      sortValue: (row) => row.type,
      render: (row) => <span className="text-muted">{row.type}</span>,
    },
    {
      key: "access",
      header: "Quyền truy cập",
      render: (row) => <span className="text-muted">{row.access}</span>,
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (row) => {
        const entry = statusLabels[row.status]
        return <Badge tone={entry.tone}>{entry.label}</Badge>
      },
    },
    {
      key: "addedAt",
      header: "Ngày thêm",
      defaultVisible: false,
      sortable: true,
      sortValue: (row) => row.addedAt,
      render: (row) => <span className="text-muted">{row.addedAt}</span>,
    },
  ]

  if (!business) return <Navigate to="/businesses" replace />

  return (
    <DataTable
      columns={columns}
      rows={filtered}
      rowKey={(row) => row.id}
      ariaLabel={`Bảng đối tác thuộc ${business.name}`}
      initialSort={{ key: "name", direction: "asc" }}
      tableId={`business-${business.id}-partners`}
      emptyMessage="Business chưa có đối tác nào."
      runConfig={{ draft: run.draft, onChange: run.setDraft, errors: run.errors }}
      toolbar={{
        searchValue: query,
        onSearchChange: setQuery,
        searchPlaceholder: "Tìm theo tên đối tác...",
        resultCount: filtered.length,
      }}
    />
  )
}
