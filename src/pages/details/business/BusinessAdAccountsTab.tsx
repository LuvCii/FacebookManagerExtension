import { Wallet } from "lucide-react"
import { useMemo, useState } from "react"
import { Navigate, useParams } from "react-router-dom"
import { createAdAccountActions } from "../../../actions"
import { DataTable, type DataTableColumn } from "../../../components/common/DataTable"
import { StatusBadge } from "../../../components/common/StatusBadge"
import { createTaskColumn } from "../../../components/common/taskColumn"
import { getAdAccountsByBusiness, getBusinessById } from "../../../data/lookup"
import { useTableBulk } from "../../../hooks/useTableBulk"
import { useTableRun } from "../../../hooks/useTableRun"
import { useTaskStates } from "../../../hooks/useTaskStates"
import { runSyncDemo } from "../../../services/taskDemo"
import type { AdAccount } from "../../../types"

function formatMoney(amount: number, currency: string): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency,
    currencyDisplay: "code",
    maximumFractionDigits: 0,
  }).format(amount)
}

export function BusinessAdAccountsTab() {
  const { businessId } = useParams<{ businessId: string }>()
  const business = businessId ? getBusinessById(businessId) : undefined
  const [query, setQuery] = useState("")
  const taskStates = useTaskStates()

  const rows = useMemo(
    () => (business ? getAdAccountsByBusiness(business.id) : []),
    [business],
  )

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter(
      (row) =>
        row.name.toLowerCase().includes(needle) ||
        row.accountId.toLowerCase().includes(needle),
    )
  }, [query, rows])

  const bulk = useTableBulk<AdAccount>({
    rows: filtered,
    rowKey: (row) => row.id,
    noun: "tài khoản quảng cáo",
  })

  const { localActions, apiActions } = useMemo(
    () =>
      createAdAccountActions({
        rowKey: (row) => row.id,
        selection: bulk.selection,
        removeSelected: bulk.removeSelected,
      }),
    [bulk.removeSelected, bulk.selection],
  )

  const run = useTableRun({ onRun: () => [] })

  const columns: DataTableColumn<AdAccount>[] = [
    {
      key: "name",
      header: "Tài khoản",
      hideable: false,
      sortable: true,
      sortValue: (row) => row.name,
      render: (row) => (
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-warning-soft text-warning">
            <Wallet className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="truncate text-sm font-medium text-foreground">{row.name}</div>
            <div className="truncate font-mono text-xs text-muted">{row.accountId}</div>
          </div>
        </div>
      ),
    },
    {
      key: "amountSpent",
      header: "Đã chi",
      align: "right",
      sortable: true,
      sortValue: (row) => row.amountSpent,
      render: (row) => <span className="font-medium">{formatMoney(row.amountSpent, row.currency)}</span>,
    },
    {
      key: "balance",
      header: "Số dư",
      align: "right",
      sortable: true,
      sortValue: (row) => row.balance,
      render: (row) => (
        <span className={`font-medium ${row.balance === 0 ? "text-danger" : ""}`}>
          {formatMoney(row.balance, row.currency)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (row) => <StatusBadge status={row.status} />,
    },
    createTaskColumn<AdAccount>(taskStates, "adAccount"),
  ]

  if (!business) return <Navigate to="/businesses" replace />

  return (
    <DataTable
      columns={columns}
      rows={bulk.visibleRows}
      rowKey={(row) => row.id}
      ariaLabel={`Bảng Ad Accounts thuộc ${business.name}`}
      initialSort={{ key: "amountSpent", direction: "desc" }}
      tableId={`business-${business.id}-ad-accounts`}
      selectable
      selection={bulk.selectionProps}
      localActions={localActions}
      apiActions={apiActions}
      runConfig={{ draft: run.draft, onChange: run.setDraft, errors: run.errors }}
      emptyMessage="Business chưa có Ad Account nào."
      toolbar={{
        searchValue: query,
        onSearchChange: setQuery,
        searchPlaceholder: "Tìm theo tên hoặc account ID...",
        resultCount: bulk.visibleRows.length,
        onRefresh: () =>
          runSyncDemo(
            "adAccount",
            filtered.slice(0, 4).map((row) => row.id),
          ),
      }}
    />
  )
}
