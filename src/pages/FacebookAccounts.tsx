import { Plus, RefreshCw } from "lucide-react"
import { useMemo, useState } from "react"
import { createFacebookAccountActions, runTableSync } from "../actions"
import { DataTable, type DataTableColumn } from "../components/common/DataTable"
import { PageHeader } from "../components/common/PageHeader"
import { StatusBadge } from "../components/common/StatusBadge"
import { createTaskColumn } from "../components/common/taskColumn"
import { TablePageLayout } from "../components/layout/TablePageLayout"
import { Avatar } from "../components/ui/Avatar"
import { Button } from "../components/ui/Button"
import { Select } from "../components/ui/Select"
import { mockFacebookAccounts } from "../data/facebookAccounts"
import { useTableBulk } from "../hooks/useTableBulk"
import { useTableRun } from "../hooks/useTableRun"
import { useTaskStates } from "../hooks/useTaskStates"
import { runSyncDemo } from "../services/taskDemo"
import { showToast } from "../services/toastService"
import type { AssetStatus, FacebookAccount } from "../types"

const statusOptions = [
  { value: "all", label: "Tất cả trạng thái" },
  { value: "active", label: "Hoạt động" },
  { value: "restricted", label: "Hạn chế" },
  { value: "inactive", label: "Không hoạt động" },
]

export function FacebookAccountsPage() {
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState<AssetStatus | "all">("all")
  const taskStates = useTaskStates()

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return mockFacebookAccounts.filter((row) => {
      if (status !== "all" && row.status !== status) return false
      if (!needle) return true
      return (
        row.name.toLowerCase().includes(needle) ||
        row.uid.includes(needle) ||
        row.email.toLowerCase().includes(needle)
      )
    })
  }, [query, status])

  const bulk = useTableBulk<FacebookAccount>({
    rows: filtered,
    rowKey: (row) => row.id,
    noun: "tài khoản Facebook",
  })

  const { localActions, apiActions } = useMemo(
    () =>
      createFacebookAccountActions({
        rowKey: (row) => row.id,
        selection: bulk.selection,
        removeSelected: bulk.removeSelected,
      }),
    [bulk.removeSelected, bulk.selection],
  )

  const run = useTableRun({ onRun: () => [] })

  const columns: DataTableColumn<FacebookAccount>[] = [
    {
      key: "name",
      header: "Tài khoản",
      hideable: false,
      sortable: true,
      sortValue: (row) => row.name,
      render: (row) => (
        <div className="flex items-center gap-3">
          <Avatar initials={row.avatar} size="md" />
          <div className="min-w-0">
            <div className="truncate text-sm font-medium text-foreground">
              {row.name}
            </div>
            <div className="truncate text-xs text-muted">{row.email}</div>
          </div>
        </div>
      ),
    },
    {
      key: "uid",
      header: "UID",
      defaultVisible: false,
      render: (row) => (
        <span className="font-mono text-xs text-muted">{row.uid}</span>
      ),
    },
    {
      key: "pages",
      header: "Pages",
      align: "right",
      sortable: true,
      sortValue: (row) => row.pages,
      render: (row) => <span className="font-medium">{String(row.pages)}</span>,
    },
    {
      key: "businesses",
      header: "Businesses",
      align: "right",
      sortable: true,
      sortValue: (row) => row.businesses,
      render: (row) => (
        <span className="font-medium">{String(row.businesses)}</span>
      ),
    },
    {
      key: "adAccounts",
      header: "Ad Accounts",
      align: "right",
      sortable: true,
      sortValue: (row) => row.adAccounts,
      render: (row) => (
        <span className="font-medium">{String(row.adAccounts)}</span>
      ),
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (row) => <StatusBadge status={row.status} />,
    },
    createTaskColumn<FacebookAccount>(taskStates, "facebookAccount"),
    {
      key: "lastSync",
      header: "Đồng bộ gần nhất",
      sortable: true,
      sortValue: (row) => row.lastSync,
      render: (row) => (
        <span className="whitespace-nowrap text-muted">{row.lastSync}</span>
      ),
    },
  ]

  return (
    <TablePageLayout className="space-y-4">
      <PageHeader
        title="Facebook Accounts"
        description="Quản lý các tài khoản Facebook đang kết nối."
      />

      <DataTable
        columns={columns}
        rows={bulk.visibleRows}
        rowKey={(row) => row.id}
        ariaLabel="Bảng Facebook Accounts"
        initialSort={{ key: "pages", direction: "desc" }}
        tableId="facebook-accounts"
        stickyLayout
        selectable
        selection={bulk.selectionProps}
        localActions={localActions}
        apiActions={apiActions}
        runConfig={{ draft: run.draft, onChange: run.setDraft, errors: run.errors }}
        toolbar={{
          searchValue: query,
          onSearchChange: setQuery,
          searchPlaceholder: "Tìm theo tên, UID hoặc email...",
          resultCount: bulk.visibleRows.length,
          onRefresh: () =>
            runSyncDemo(
              "facebookAccount",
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
                    "facebookAccount",
                    filtered.map((row) => row.id),
                    "tài khoản Facebook",
                  )
                }
              >
                Đồng bộ
              </Button>
              <Button
                icon={<Plus className="h-4 w-4" />}
                onClick={() =>
                  showToast("Tính năng chưa khả dụng trong bản demo")
                }
              >
                Kết nối tài khoản
              </Button>
            </>
          ),
        }}
      />
    </TablePageLayout>
  )
}
