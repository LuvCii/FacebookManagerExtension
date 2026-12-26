import { Loader, RefreshCw, Wallet } from "lucide-react"
import { useMemo, useState } from "react"
import {
  createAdAccountActions,
  runTableReload,
  runTableSync,
} from "../actions"
import { DataTable, type DataTableColumn } from "../components/common/DataTable"
import { PageHeader } from "../components/common/PageHeader"
import { StatusBadge } from "../components/common/StatusBadge"
import { createTaskColumn } from "../components/common/taskColumn"
import { TablePageLayout } from "../components/layout/TablePageLayout"
import { Button } from "../components/ui/Button"
import { Select } from "../components/ui/Select"
import { mockAdAccounts } from "../data/adAccounts"
import { getBusinessNameById } from "../data/lookup"
import { useTableBulk } from "../hooks/useTableBulk"
import { useTableRun } from "../hooks/useTableRun"
import { useTaskStates } from "../hooks/useTaskStates"
import { runSyncDemo } from "../services/taskDemo"
import type { AdAccount, AssetStatus } from "../types"

const statusOptions = [
  { value: "all", label: "Tất cả trạng thái" },
  { value: "active", label: "Hoạt động" },
  { value: "pending", label: "Chờ duyệt" },
  { value: "disabled", label: "Vô hiệu hóa" },
]

function formatMoney(amount: number, currency: string): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency,
    currencyDisplay: "code",
    maximumFractionDigits: 0,
  }).format(amount)
}

export function AdAccountsPage() {
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState<AssetStatus | "all">("all")
  const taskStates = useTaskStates()

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return mockAdAccounts.filter((row) => {
      if (status !== "all" && row.status !== status) return false
      if (!needle) return true
      return (
        row.name.toLowerCase().includes(needle) ||
        row.accountId.toLowerCase().includes(needle) ||
        getBusinessNameById(row.businessId).toLowerCase().includes(needle)
      )
    })
  }, [query, status])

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
            <div className="truncate text-sm font-medium text-foreground">
              {row.name}
            </div>
            <div className="truncate font-mono text-xs text-muted">
              {row.accountId}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: "business",
      header: "Business",
      sortable: true,
      sortValue: (row) => getBusinessNameById(row.businessId),
      render: (row) => <span className="text-muted">{getBusinessNameById(row.businessId)}</span>,
    },
    {
      key: "amountSpent",
      header: "Đã chi",
      align: "right",
      sortable: true,
      sortValue: (row) => row.amountSpent,
      render: (row) => (
        <span className="font-medium">
          {formatMoney(row.amountSpent, row.currency)}
        </span>
      ),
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
    {
      key: "createdAt",
      header: "Ngày tạo",
      defaultVisible: false,
      sortable: true,
      sortValue: (row) => row.createdAt,
      render: (row) => <span className="text-muted">{row.createdAt}</span>,
    },
  ]

  return (
    <TablePageLayout className="space-y-4">
      <PageHeader
        title="Ad Accounts"
        description="Quản lý các tài khoản quảng cáo và ngân sách."
      />

      <DataTable
        columns={columns}
        rows={bulk.visibleRows}
        rowKey={(row) => row.id}
        ariaLabel="Bảng Ad Accounts"
        initialSort={{ key: "amountSpent", direction: "desc" }}
        tableId="ad-accounts"
        stickyLayout
        selectable
        selection={bulk.selectionProps}
        localActions={localActions}
        apiActions={apiActions}
        runConfig={{ draft: run.draft, onChange: run.setDraft, errors: run.errors }}
        toolbar={{
          searchValue: query,
          onSearchChange: setQuery,
          searchPlaceholder: "Tìm theo tên, account ID hoặc business...",
          resultCount: bulk.visibleRows.length,
          onRefresh: () =>
            runSyncDemo(
              "adAccount",
              filtered.slice(0, 4).map((row) => row.id),
            ),
          filters: (
            <Select
              ariaLabel="Lọc theo trạng thái"
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as AssetStatus | "all")
              }
              options={statusOptions}
              className="w-full sm:w-48"
            />
          ),
          actions: (
            <>
              <Button
                variant="secondary"
                icon={<RefreshCw className="h-4 w-4" />}
                onClick={() =>
                  runTableSync(
                    "adAccount",
                    filtered.map((row) => row.id),
                    "tài khoản quảng cáo",
                  )
                }
              >
                Đồng bộ
              </Button>
              <Button
                icon={<Loader className="h-4 w-4" />}
                onClick={() =>
                  runTableReload(
                    filtered.map((row) => row.id),
                    "tài khoản quảng cáo",
                  )
                }
              >
                Load tài khoản
              </Button>
            </>
          ),
        }}
      />
    </TablePageLayout>
  )
}
