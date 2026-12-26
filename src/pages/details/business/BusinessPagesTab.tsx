import { FileText } from "lucide-react"
import { useMemo, useState } from "react"
import { Navigate, useNavigate, useParams } from "react-router-dom"
import { createPageActions } from "../../../actions"
import { DataTable, type DataTableColumn } from "../../../components/common/DataTable"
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

export function BusinessPagesTab() {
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
  [
    bulk.removeSelected,
    bulk.selection,
    navigate,
    run.draft,
  ],
)

  const columns: DataTableColumn<FacebookPage>[] = [
    {
      key: "name",
      header: "Page",
      hideable: false,
      sortable: true,
      sortValue: (row) => row.name,
      render: (row) => (
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <FileText className="h-4 w-4" />
          </span>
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
    {
      key: "owner",
      header: "Chủ sở hữu",
      sortable: true,
      sortValue: (row) => row.owner,
      render: (row) => <span className="text-muted">{row.owner}</span>,
    },
  ]

  if (!business) return <Navigate to="/businesses" replace />

  return (
    <DataTable
      columns={columns}
      rows={bulk.visibleRows}
      rowKey={(row) => row.id}
      ariaLabel={`Bảng Pages thuộc ${business.name}`}
      initialSort={{ key: "followers", direction: "desc" }}
      tableId={`business-${business.id}-pages`}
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
  )
}
