import { useCallback, useMemo, useState } from "react"
import { Play, RefreshCw, RotateCcw, Square } from "lucide-react"
import {
  createSelectionActions,
  runMockFlow,
  type SelectionActionContext,
} from "../../actions"
import { DataTable, type DataTableColumn } from "../../components/common/DataTable"
import { StatusBadge } from "../../components/common/StatusBadge"
import { Badge } from "../../components/ui/Badge"
import { Button } from "../../components/ui/Button"
import { Select } from "../../components/ui/Select"
import { mockInstagramMultiRows } from "../../data/instagramMulti"
import { useTableBulk } from "../../hooks/useTableBulk"
import { useTableRun } from "../../hooks/useTableRun"
import type {
  AssetStatus,
  BulkAction,
  InstagramMultiRow,
  InstagramMultiType,
  MultiRunItem,
  TableRunConfig,
} from "../../types"

const statusOptions = [
  { value: "all", label: "Tất cả trạng thái" },
  { value: "active", label: "Hoạt động" },
  { value: "restricted", label: "Hạn chế" },
  { value: "inactive", label: "Không hoạt động" },
  { value: "pending", label: "Chờ duyệt" },
]

const typeLabels: Record<InstagramMultiType, string> = {
  post: "Bài viết",
  story: "Story",
  comment: "Bình luận",
  dm: "Tin nhắn",
}

export function InstagramOverviewTab() {
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState<AssetStatus | "all">("all")

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return mockInstagramMultiRows.filter((row) => {
      if (status !== "all" && row.status !== status) return false
      if (!needle) return true
      return (
        row.name.toLowerCase().includes(needle) ||
        row.accountName.toLowerCase().includes(needle)
      )
    })
  }, [query, status])

  const bulk = useTableBulk<InstagramMultiRow>({
    rows: filtered,
    rowKey: (row) => row.id,
    noun: "luồng Instagram",
  })

  // Action nghiệp vụ của riêng tab luồng Instagram — id/label/logic do tab này quyết định,
  // `runMockFlow` chỉ là infrastructure dùng chung về cơ chế xử lý.
  const { localActions, apiActions } = useMemo(() => {
    const noun = "luồng Instagram"
    const selectionCtx: SelectionActionContext<InstagramMultiRow> = {
      noun,
      selection: bulk.selection,
      removeSelected: bulk.removeSelected,
    }
    const api: BulkAction<InstagramMultiRow>[] = [
      {
        id: "instagram-multi-sync",
        label: "Đồng bộ luồng Instagram",
        icon: RefreshCw,
        group: "api",
        requiresConfirmation: true,
        onClick: (rows) =>
          runMockFlow(rows.map((row) => row.id), {
            title: "Đồng bộ luồng Instagram",
            loadingLabel: "Đang đồng bộ luồng Instagram...",
            verb: "đồng bộ",
            noun,
            confirmText: "Đồng bộ",
          }),
      },
      {
        id: "instagram-multi-reload",
        label: "Nạp lại luồng Instagram",
        icon: RotateCcw,
        group: "api",
        requiresConfirmation: true,
        onClick: (rows) =>
          runMockFlow(rows.map((row) => row.id), {
            title: "Nạp lại luồng Instagram",
            loadingLabel: "Đang nạp lại luồng Instagram...",
            verb: "nạp lại",
            noun,
          }),
      },
    ]
    return {
      localActions: createSelectionActions(selectionCtx),
      apiActions: api,
    }
  }, [bulk.removeSelected, bulk.selection])

  const selection = bulk.selectionProps
  const visibleRows = bulk.visibleRows

  const run = useTableRun({
    noun: "luồng Instagram",
    runningLabel: "Đang xử lý luồng Instagram...",
    onRun: useCallback(
      (_config: TableRunConfig): MultiRunItem[] => {
        const keys = new Set(selection.selectedKeys)
        return visibleRows
          .filter((row) => keys.has(row.id))
          .map((row) => ({ id: row.id, label: row.name }))
      },
      [selection.selectedKeys, visibleRows],
    ),
  })

  const columns: DataTableColumn<InstagramMultiRow>[] = [
    {
      key: "name",
      header: "Luồng xử lý",
      sortable: true,
      sortValue: (row) => row.name,
      render: (row) => (
        <span className="text-sm font-medium text-foreground">{row.name}</span>
      ),
    },
    {
      key: "accountName",
      header: "Tài khoản",
      sortable: true,
      sortValue: (row) => row.accountName,
      render: (row) => <span className="text-muted">{row.accountName}</span>,
    },
    {
      key: "type",
      header: "Loại",
      render: (row) => <Badge tone="neutral">{typeLabels[row.type]}</Badge>,
    },
    {
      key: "queue",
      header: "Chờ xử lý",
      align: "right",
      sortable: true,
      sortValue: (row) => row.queue,
      render: (row) => <span className="font-medium">{row.queue}</span>,
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "lastRun",
      header: "Lần chạy cuối",
      sortable: true,
      sortValue: (row) => row.lastRun,
      render: (row) => (
        <span className="text-muted">{row.lastRun || "—"}</span>
      ),
    },
  ]

  return (
    <DataTable
      columns={columns}
      rows={bulk.visibleRows}
      rowKey={(row) => row.id}
      tableId="instagram-multi"
      ariaLabel="Bảng luồng xử lý Instagram"
      selectable
      selection={bulk.selectionProps}
      localActions={localActions}
      apiActions={apiActions}
      runConfig={{ draft: run.draft, onChange: run.setDraft, errors: run.errors }}
      toolbar={{
        searchValue: query,
        onSearchChange: setQuery,
        searchPlaceholder: "Tìm theo tên luồng, tài khoản...",
        resultCount: bulk.visibleRows.length,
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
          <div className="flex items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              icon={<Play className="h-4 w-4" />}
              disabled={run.running || selection.selectedKeys.length === 0}
              onClick={run.start}
            >
              Start
            </Button>
            <Button
              variant="danger"
              size="sm"
              icon={<Square className="h-4 w-4" />}
              disabled={!run.running}
              onClick={run.stop}
            >
              Stop
            </Button>
          </div>
        ),
      }}
    />
  )
}
