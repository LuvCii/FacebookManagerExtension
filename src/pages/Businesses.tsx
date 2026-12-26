import { Building2, Loader } from "lucide-react"
import {useCallback, useMemo, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { createBusinessActions} from "../actions"
import { DataTable, type DataTableColumn } from "../components/common/DataTable"
import { PageHeader } from "../components/common/PageHeader"
import { StatusBadge, VerificationBadge } from "../components/common/StatusBadge"
import { createTaskColumn } from "../components/common/taskColumn"
import { TablePageLayout } from "../components/layout/TablePageLayout"
import { Button } from "../components/ui/Button"
import { Select } from "../components/ui/Select"
import { useTableBulk } from "../hooks/useTableBulk"
import { useTableRun } from "../hooks/useTableRun"
import { useTaskStates } from "../hooks/useTaskStates"
import { runSyncDemo } from "../services/taskDemo"
import { showToast } from "../services/toastService"
import { useBusinessesStore } from "../hooks/useBusiness"
import { getBusinessesError, getBusinessesSnapshot, loadBusinesses} from "../services/businessStore"
import type { AssetStatus, Business } from "../types"

const statusOptions = [
  { value: "all", label: "Tất cả trạng thái" },
  { value: "active", label: "Live" },
  { value: "die", label: "Die" },
]

const verificationOptions = [
  { value: "all", label: "Tất cả xác minh" },
  { value: "verified", label: "Đã xác minh doanh nghiệp" },
  { value: "unverified", label: "Chưa xác minh doanh nghiệp" },
  { value: "pending", label: "Chờ xác minh doanh nghiệp" },
]

export function BusinessesPage() {
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState<AssetStatus | "all">("all")
  const [verification, setVerification] = useState<
    Business["verification"] | "all"
  >("all")

  const taskStates = useTaskStates()
  const navigate = useNavigate()
  const { businesses, loading } = useBusinessesStore()
  const abortRef = useRef<AbortController | null>(null)
  const filtered = useMemo(() => {
  const needle = query.trim().toLowerCase()

    return businesses.filter((row) => {
      if (status !== "all" && row.status !== status) {
        return false
      }

      if (verification !== "all" && row.verification !== verification) {
        return false
      }

      if (!needle) {
        return true
      }

      return (
        row.name.toLowerCase().includes(needle) ||
        row.businessId.toLowerCase().includes(needle)
      )
    })
  }, [businesses, query, status, verification])

  const bulk = useTableBulk<Business>({
    rows: filtered,
    rowKey: (row) => row.id,
    noun: "business",
  })

  const { localActions, apiActions } = useMemo(
    () =>
      createBusinessActions({
        rowKey: (row) => row.id,
        navigate,
        selection: bulk.selection,
        removeSelected: bulk.removeSelected,
      }),
    [bulk.removeSelected, bulk.selection, navigate],
  )

  const run = useTableRun({ onRun: () => [] })

  const handleLoadBusiness = useCallback(async () => {
  if (loading) {
    return
  }

  abortRef.current?.abort()

  const controller = new AbortController()
  abortRef.current = controller

  await loadBusinesses( Number(run.draft.limit), controller.signal,)

  const failure = getBusinessesError()

  if (failure) { showToast(`Không tải được Business: ${failure}`)}
  const loadedBusinesses = getBusinessesSnapshot().length
  showToast(`Đã load được ${loadedBusinesses} business`)

}, [loading, run.draft.limit])

  const columns: DataTableColumn<Business>[] = [
    {
      key: "name",
      header: "Business",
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
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-success-soft text-success">
              <Building2 className="h-4 w-4" />
            </span>
          )}
          <div className="min-w-0">
            <div className="truncate text-sm font-medium text-foreground">
              {row.name}
            </div>
            <div className="truncate font-mono text-xs text-muted">
              {row.businessId}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: "typeBussiness",
      header: "Loại BM",
      sortable: true,
      sortValue: (row) => row.typeBussiness,
      render: (row) => <span className="font-medium">{String(row.typeBussiness)}</span>,
    },
    {
      key: "verification",
      header: "Xác minh",
      sortable: true,
      defaultVisible: false,
      render: (row) => (
        <VerificationBadge verification={row.verification} />
      ),
    },
    {
      key: "ownedAssets",
      header: "Tài sản",
      align: "right",
      sortable: true,
      sortValue: (row) => row.ownedAssets,
      render: (row) => (
        <span className="font-medium">{String(row.ownedAssets)}</span>
      ),
    },
    {
      key: "members",
      header: "Thành viên",
      align: "right",
      sortable: true,
      sortValue: (row) => row.members,
      render: (row) => <span className="font-medium">{String(row.members)}</span>,
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (row) => <StatusBadge status={row.status} />,
    },
    createTaskColumn<Business>(taskStates, "business"),
    {
      key: "createdAt",
      header: "Ngày tạo",
      sortable: true,
      sortValue: (row) => row.createdAt,
      render: (row) => <span className="text-muted">{row.createdAt}</span>,
    },
  ]

  return (
    <TablePageLayout className="space-y-4">
      <PageHeader
        title="Business Managers"
        description="Quản lý các Business Manager / Business Portfolio."
      />

      <DataTable
        columns={columns}
        rows={bulk.visibleRows}
        rowKey={(row) => row.id}
        ariaLabel="Bảng Business Managers"
        initialSort={{ key: "ownedAssets", direction: "desc" }}
        tableId="businesses"
        stickyLayout
        skeletonRows={loading ? 6 : 0}
        selectable
        selection={bulk.selectionProps}
        localActions={localActions}
        apiActions={apiActions}
        runConfig={{ draft: run.draft, onChange: run.setDraft, errors: run.errors }}
        onRowClick={(row) => navigate(`/businesses/${row.id}`)}
        toolbar={{
          searchValue: query,
          onSearchChange: setQuery,
          searchPlaceholder: "Tìm theo tên business hoặc Business ID...",
          resultCount: bulk.visibleRows.length,
          onRefresh: () =>
            runSyncDemo(
              "business",
              filtered.slice(0, 4).map((row) => row.id),
            ),
          filters: (
            <>
              <Select
                ariaLabel="Lọc theo trạng thái"
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as AssetStatus | "all")
                }
                options={statusOptions}
                className="w-full sm:w-44"
              />
              <Select
                ariaLabel="Lọc theo trạng thái xác minh"
                value={verification}
                onChange={(event) =>
                  setVerification(
                    event.target.value as Business["verification"] | "all",
                  )
                }
                options={verificationOptions}
                className="w-full sm:w-44"
              />
            </>
          ),
          actions: (
            <Button
              icon={
                <Loader
                  className={`h-4 w-4 ${
                    loading ? "animate-spin" : ""
                  }`}
                />
              }
              onClick={handleLoadBusiness}
              disabled={loading}
            >
              {loading ? "Đang tải..." : "Load Business"}
            </Button>
          ),
        }}
      />
    </TablePageLayout>
  )
}
