import { useMemo, useState } from "react"
import { Navigate, useNavigate, useParams } from "react-router-dom"
import { createPageActions } from "../../../actions"
import { DataTable, type DataTableColumn } from "../../../components/common/DataTable"
import { FileText } from "lucide-react"
import { SectionCard } from "../../../components/common/SectionCard"
import { StatusBadge } from "../../../components/common/StatusBadge"
import { createTaskColumn } from "../../../components/common/taskColumn"
import { getPagesByBusiness } from "../../../data/lookup"
import { useBusiness } from "../../../hooks/useBusiness"
import { useTableBulk } from "../../../hooks/useTableBulk"
import { useTableRun } from "../../../hooks/useTableRun"
import { useTaskStates } from "../../../hooks/useTaskStates"
import { runSyncDemo } from "../../../services/taskDemo"
import type { FacebookPage } from "../../../types"

function formatFollowers(value: number): string {
  return new Intl.NumberFormat("vi-VN").format(value)
}

export function BusinessOverviewTab() {
  const { businessId } = useParams<{ businessId: string }>()
  const business = useBusiness(businessId)
  const [query, setQuery] = useState("")
  const taskStates = useTaskStates()
  const navigate = useNavigate()

  const rows = useMemo(
    () => (business ? getPagesByBusiness(business.id) : []),
    [business],
  )

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter(
      (row) =>
        row.name.toLowerCase().includes(needle) ||
        row.pageId.includes(needle) ||
        row.category.toLowerCase().includes(needle),
    )
  }, [query, rows])

  const bulk = useTableBulk<FacebookPage>({
    rows: filtered,
    rowKey: (row) => row.id,
    noun: "page",
  })

  const run = useTableRun({ onRun: () => [] })

  const { localActions, apiActions } = useMemo(
    () =>
      createPageActions({
        rowKey: (row) => row.id,
        navigate,
        selection: bulk.selection,
        removeSelected: bulk.removeSelected,
        runConfig: run.draft,
      }),
    [bulk.removeSelected, bulk.selection, navigate, run.draft],
  )

  if (!business) return <Navigate to="/businesses" replace />

  const stats = [
    { label: "Tài sản", value: String(business.ownedAssets) },
    { label: "Thành viên", value: String(business.members) },
    { label: "Xác minh", value: business.verification === "verified" ? "Đã xác minh" : business.verification === "pending" ? "Chờ duyệt" : "Chưa xác minh" },
  ]

  const columns: DataTableColumn<FacebookPage>[] = [
    {
      key: "name",
      header: "Page",
      hideable: false,
      sortable: true,
      sortValue: (row) => row.name,
      render: (row) => (
        <div className="flex items-center gap-3">
          {row.avatar ? (
            <img
              src={row.avatar}
              alt={row.name}
              className="h-8 w-8 shrink-0 rounded-lg object-cover"
            />
          ) : (
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <FileText className="h-4 w-4" />
            </span>
          )}
          <div className="min-w-0">
            <div className="truncate text-sm font-medium text-foreground">{row.name}</div>
            <div className="truncate text-xs text-muted">{row.category}</div>
          </div>
        </div>
      ),
    },
    {
      key: "pageId",
      header: "Page ID",
      sortable: true,
      render: (row) => <span className="font-mono text-xs text-muted">{row.pageId}</span>,
    },
    {
      key: "followers",
      header: "Followers",
      align: "right",
      sortable: true,
      sortValue: (row) => row.followers,
      render: (row) => <span className="font-medium">{formatFollowers(row.followers)}</span>,
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (row) => <StatusBadge status={row.status} />,
    },
    createTaskColumn<FacebookPage>(taskStates, "page"),
  ]

  return (
    <div className="space-y-4">
      <SectionCard title="Tổng quan Business" description="Thông tin nhanh về Business Manager này.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-card border border-line bg-app px-4 py-3">
              <div className="text-xs text-muted">{stat.label}</div>
              <div className="mt-1 text-xl font-semibold tracking-tight text-foreground">{stat.value}</div>
            </div>
          ))}
        </div>
      </SectionCard>

      <DataTable
        columns={columns}
        rows={bulk.visibleRows}
        rowKey={(row) => row.id}
        ariaLabel={`Bảng Pages thuộc ${business.name}`}
        initialSort={{ key: "followers", direction: "desc" }}
        tableId={`business-${business.id}-overview`}
        selectable
        selection={bulk.selectionProps}
        localActions={localActions}
        apiActions={apiActions}
        runConfig={{ draft: run.draft, onChange: run.setDraft, errors: run.errors }}
        onRowClick={(row) => navigate(`/pages/${row.id}`)}
        emptyMessage="Business chưa có Page nào."
        toolbar={{
          searchValue: query,
          onSearchChange: setQuery,
          searchPlaceholder: "Tìm theo tên, Page ID, danh mục...",
          resultCount: bulk.visibleRows.length,
          onRefresh: () =>
            runSyncDemo(
              "page",
              filtered.slice(0, 4).map((row) => row.id),
            ),
        }}
      />
    </div>
  )
}
