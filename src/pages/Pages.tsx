import { FileText, Loader } from "lucide-react"
import { useCallback, useMemo, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { createPageActions} from "../actions"
import { DataTable, type DataTableColumn } from "../components/common/DataTable"
import { PageHeader } from "../components/common/PageHeader"
import { StatusBadge } from "../components/common/StatusBadge"
import { createTaskColumn } from "../components/common/taskColumn"
import { TablePageLayout } from "../components/layout/TablePageLayout"
import { Button } from "../components/ui/Button"
import { Select } from "../components/ui/Select"
import { useTableBulk } from "../hooks/useTableBulk"
import { useTableRun } from "../hooks/useTableRun"
import { usePagesStore } from "../hooks/usePages"
import { useTaskStates } from "../hooks/useTaskStates"
import { runSyncDemo } from "../services/taskDemo"
import { showToast } from "../services/toastService"
import { getPagesError, getPagesSnapshot, loadPages} from "../services/pageStore"
import type { AssetStatus, FacebookPage } from "../types"

const statusOptions = [
  { value: "all", label: "Tất cả trạng thái" },
  { value: "active", label: "Hoạt động" },
  { value: "restricted", label: "Hạn chế" },
  { value: "inactive", label: "Không hoạt động" },
]

function formatFollowers(value: number): string {
  return new Intl.NumberFormat("vi-VN").format(value)
}

export function PagesPage() {
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState<AssetStatus | "all">("all")
  const taskStates = useTaskStates()
  const navigate = useNavigate()

  // Dữ liệu Page sống ở pageStore dùng chung nên vẫn còn khi chuyển route
  // và đọc lại được ở trang detail. Chỉ tải lại khi người dùng bấm Load Page.
  const { pages, loading } = usePagesStore()
  const abortRef = useRef<AbortController | null>(null)

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()

    return pages.filter((row) => {
      if (status !== "all" && row.status !== status) {
        return false
      }

      if (!needle) {
        return true
      }

      return (
        row.name.toLowerCase().includes(needle) ||
        row.pageId.includes(needle) ||
        row.category.toLowerCase().includes(needle)
      )
    })
  }, [pages, query, status])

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

  const handleLoadPage = useCallback(async () => {
  if (loading) {
    return
  }

  abortRef.current?.abort()

  const controller = new AbortController()
  abortRef.current = controller

  await loadPages(
    Number(run.draft.limit) || 100,
    controller.signal,
  )

  const failure = getPagesError()

  if (failure) { showToast(`Không tải được Page: ${failure}`)}
  const loadedPages = getPagesSnapshot().length

  showToast(`Đã load được ${loadedPages} page`)
}, [loading, run.draft.limit])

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
            <div className="truncate text-sm font-medium text-foreground">
              {row.name}
            </div>
            <div className="truncate text-xs text-muted">{row.category}</div>
          </div>
        </div>
      ),
    },
    {
      key: "coverId",
      header: "Ảnh bìa",
      defaultVisible: false,
      render: (row) => (
        row.cover ? (
          <img
            src={row.cover}
            alt={`Ảnh bìa ${row.name}`}
            className="h-8 w-16 rounded-md object-cover border border-border"
          />
        ) : (
          <span className="text-xs text-muted">Không có</span>
        )
      ),
    },
    {
      key: "pageId",
      header: "Page ID",
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs text-muted">{row.pageId}</span>
      ),
    },
    {
      key: "profileId",
      header: "Profile ID",
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs text-muted">{row.profileId}</span>
      ),
    },
    {
      key: "followers",
      header: "Followers",
      align: "right",
      sortable: true,
      sortValue: (row) => row.followers,
      render: (row) => (
        <span className="font-medium">{formatFollowers(row.followers)}</span>
      ),
    },
    {
      key: "username",
      header: "Username",
      sortable: true,
      defaultVisible: false,
      sortValue: (row) => row.username ?? "",
      render: (row) => <span className="block max-w-[240px] truncate font-medium text-xs text-muted" title={row.username}>{row.username}</span>,
    },
    {
      key: "accessToken",
      header: "Token Page",
      defaultVisible: false,
      sortable: true,
      sortValue: (row) => row.accessToken,
      render: (row) => (
        <span className="block max-w-[240px] truncate font-mono text-xs text-muted" title={row.accessToken}>{row.accessToken}</span>
      ),
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "createdAt",
      header: "Ngày tạo",
      sortable: true,
      sortValue: (row) => row.createdAt,
      render: (row) => <span className="text-muted">{row.createdAt}</span>,
    },
    {
      key: "businessId",
      header: "Thuộc BM",
      defaultVisible: false,
      sortable: true,
      sortValue: (row) => row.business?.id ?? "",
      render: (row) => <span className="block whitespace-nowrap text-muted">{row.business?.id}</span>,
    },
    {
      key: "businessName",
      header: "Tên BM",
      defaultVisible: false,
      sortable: true,
      sortValue: (row) => row.business?.name ?? "",
      render: (row) => <span className="block whitespace-nowrap text-muted">{row.business?.name}</span>,
    },
    createTaskColumn<FacebookPage>(taskStates, "page"),
  ]

  return (
    <TablePageLayout className="space-y-4">
      <PageHeader
        title="Pages"
        description="Quản lý các Facebook Pages đang kết nối."
      />

      <DataTable
        columns={columns}
        rows={bulk.visibleRows}
        rowKey={(row) => row.id}
        ariaLabel="Bảng Pages"
        initialSort={{ key: "followers", direction: "desc" }}
        tableId="pages"
        stickyLayout
        skeletonRows={loading ? 6 : 0}
        selectable
        selection={bulk.selectionProps}
        localActions={localActions}
        apiActions={apiActions}
        runConfig={{ draft: run.draft, onChange: run.setDraft, errors: run.errors }}
        onRowClick={(row) => navigate(`/pages/${row.id}`)}
        toolbar={{
          searchValue: query,
          onSearchChange: setQuery,
          searchPlaceholder: "Tìm theo tên, Page ID, danh mục, chủ sở hữu...",
          resultCount: bulk.visibleRows.length,
          onRefresh: () =>
            runSyncDemo(
              "page",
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
                icon={
                  <Loader
                    className={`h-4 w-4 ${
                      loading ? "animate-spin" : ""
                    }`}
                  />
                }
                onClick={handleLoadPage}
                disabled={loading}
              >
                {loading ? "Đang tải..." : "Load Page"}
              </Button>
            </>
          ),
        }}
      />
    </TablePageLayout>
  )
}
