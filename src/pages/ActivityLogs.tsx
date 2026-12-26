import { Download } from "lucide-react"
import { useMemo, useState } from "react"
import { createActivityLogActions, runTableExport } from "../actions"
import { ActivityResultIcon } from "../components/common/ActivityResultIcon"
import { activityResultLabel } from "../components/common/activityResult"
import { DataTable, type DataTableColumn } from "../components/common/DataTable"
import { PageHeader } from "../components/common/PageHeader"
import { TablePageLayout } from "../components/layout/TablePageLayout"
import { Badge } from "../components/ui/Badge"
import { Button } from "../components/ui/Button"
import { Select } from "../components/ui/Select"
import { mockActivityLogs } from "../data/activityLogs"
import { useTableBulk } from "../hooks/useTableBulk"
import { useTableRun } from "../hooks/useTableRun"
import type { Activity } from "../types"

const resultOptions = [
  { value: "all", label: "Tất cả kết quả" },
  { value: "success", label: "Thành công" },
  { value: "warning", label: "Cảnh báo" },
  { value: "error", label: "Lỗi" },
]

const resultBadgeTones: Record<Activity["result"], "success" | "warning" | "danger"> = {
  success: "success",
  warning: "warning",
  error: "danger",
}

export function ActivityLogsPage() {
  const [query, setQuery] = useState("")
  const [result, setResult] = useState<Activity["result"] | "all">("all")

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return mockActivityLogs.filter((row) => {
      if (result !== "all" && row.result !== result) return false
      if (!needle) return true
      return (
        row.user.toLowerCase().includes(needle) ||
        row.action.toLowerCase().includes(needle) ||
        row.target.toLowerCase().includes(needle)
      )
    })
  }, [query, result])

  const bulk = useTableBulk<Activity>({
    rows: filtered,
    rowKey: (row) => row.id,
    noun: "nhật ký",
  })

  const { localActions, apiActions } = useMemo(
    () =>
      createActivityLogActions({
        rowKey: (row) => row.id,
        selection: bulk.selection,
        removeSelected: bulk.removeSelected,
      }),
    [bulk.removeSelected, bulk.selection],
  )

  const run = useTableRun({ onRun: () => [] })

  const columns: DataTableColumn<Activity>[] = [
    {
      key: "result",
      header: "Kết quả",
      hideable: false,
      render: (row) => (
        <div className="flex items-center gap-2.5">
          <ActivityResultIcon result={row.result} size="sm" />
          <Badge tone={resultBadgeTones[row.result]}>
            {activityResultLabel(row.result)}
          </Badge>
        </div>
      ),
    },
    {
      key: "user",
      header: "Người dùng",
      sortable: true,
      sortValue: (row) => row.user,
      render: (row) => (
        <span className="font-medium text-foreground">{row.user}</span>
      ),
    },
    {
      key: "action",
      header: "Hành động",
      render: (row) => <span className="text-muted">{row.action}</span>,
    },
    {
      key: "target",
      header: "Đối tượng",
      render: (row) => <span className="text-foreground">{row.target}</span>,
    },
    {
      key: "time",
      header: "Thời gian",
      align: "right",
      sortable: true,
      sortValue: (row) => row.time,
      render: (row) => (
        <span className="whitespace-nowrap text-muted">{row.time}</span>
      ),
    },
  ]

  return (
    <TablePageLayout className="space-y-4">
      <PageHeader
        title="Activity Logs"
        description="Theo dõi lịch sử hoạt động của hệ thống."
      />

      <DataTable
        columns={columns}
        rows={bulk.visibleRows}
        rowKey={(row) => row.id}
        ariaLabel="Bảng nhật ký hoạt động"
        tableId="activity-logs"
        initialSort={{ key: "time", direction: "desc" }}
        stickyLayout
        selectable
        selection={bulk.selectionProps}
        localActions={localActions}
        apiActions={apiActions}
        runConfig={{ draft: run.draft, onChange: run.setDraft, errors: run.errors }}
        toolbar={{
          searchValue: query,
          onSearchChange: setQuery,
          searchPlaceholder: "Tìm theo người dùng, hành động, đối tượng...",
          resultCount: bulk.visibleRows.length,
          filters: (
            <Select
              ariaLabel="Lọc theo kết quả"
              value={result}
              onChange={(event) =>
                setResult(event.target.value as Activity["result"] | "all")
              }
              options={resultOptions}
              className="w-full sm:w-44"
            />
          ),
          actions: (
            <Button
              variant="secondary"
              icon={<Download className="h-4 w-4" />}
              onClick={() =>
                runTableExport(
                  filtered.map((row) => row.id),
                  "nhật ký",
                )
              }
            >
              Xuất nhật ký
            </Button>
          ),
        }}
      />
    </TablePageLayout>
  )
}
