import { ArrowDownCircle, CheckCircle, Link2Icon, ListPlusIcon,  RefreshCcw, RotateCcwKey, Trash2, UserLock } from "lucide-react"
import type { NavigateFunction } from "react-router-dom"
import { reloadBusiness } from "../api/businesses/reloadBusiness"
import { makeTaskKey, updateTaskState } from "../services/taskStateService"
import { showToast } from "../services/toastService"
import type { BulkAction, Business } from "../types"
import {
  createCopyAction,
  createDeleteSelectedAction,
  createClearSelectionAction,
  createSelectAllAction,
  runMockFlow,
  type SelectionActionContext,
  type SelectionApi,
} from "./shared"

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError"
}

interface BusinessActionsInput {
  rowKey: (row: Business) => string
  navigate?: NavigateFunction
  noun?: string
  selection: SelectionApi<Business>
  removeSelected: () => Promise<void>
}

export interface BusinessActions {
  localActions: BulkAction<Business>[]
  apiActions: BulkAction<Business>[]
}

/**
 * Action nghiệp vụ của riêng bảng Businesses.
 * Mọi id/label/title/verb đều do file này quyết định — sửa ở đây chỉ ảnh hưởng Businesses.
 * `runMockFlow`/`runSyncDemo` chỉ là infrastructure dùng chung về cơ chế xử lý.
 */
export function createBusinessActions(input: BusinessActionsInput): BusinessActions {
  const noun = input.noun ?? "business"
  const rowKey = input.rowKey
  const selectionCtx: SelectionActionContext<Business> = {
    noun,
    selection: input.selection,
    removeSelected: input.removeSelected,
  }

  const apiActions: BulkAction<Business>[] = [
    {
      id: "bm-reload",
      label: "Reload BM",
      icon: RefreshCcw,
      group: "api",
      onClick: async (rows) => {
        if (rows.length === 0) return
        await Promise.all(
          rows.map(async (row) => {
            const key = makeTaskKey("business", rowKey(row))
            updateTaskState(key, {
              status: "running",
              message: "Đang reload lại Business Manager...",
            })
            try {
              const response = await reloadBusiness(row.businessId)
              if (!response.success) {
                updateTaskState(key, {
                  status: "error",
                  message: response.message,
                })
                return
              }
              updateTaskState(key, {
                status: response.warning ? "warning" : "success",
                message: response.message,
              })
            } catch (error) {
              if (isAbortError(error)) return
              updateTaskState(key, {
                status: "error",
                message:
                  error instanceof Error ? error.message : "Reload thất bại",
              })
            }
          }),
        )
      },
    },
    {
      id: "bm-check-role",
      label: "Check Role",
      icon: CheckCircle,
      group: "api",
      onClick: (rows) => {
        const ids = rows.map(rowKey)
        if (ids.length === 0) return
        showToast(`Đã xuất ${ids.length} ${noun}`)
      },
    },
    {
      id: "bm-check-limit",
      label: "Check Limit",
      icon: CheckCircle,
      group: "api",
      onClick: (rows) => {
        const ids = rows.map(rowKey)
        if (ids.length === 0) return
        showToast(`Đã xuất ${ids.length} ${noun}`)
      },
    },
    {
      id: "bm-check-tkbm",
      label: "Check TKBM",
      icon: CheckCircle,
      group: "api",
      onClick: (rows) => {
        const ids = rows.map(rowKey)
        if (ids.length === 0) return
        showToast(`Đã xuất ${ids.length} ${noun}`)
      },
    },
    {
      id: "bm-create-adaccount",
      label: "Tạo TKBM",
      icon: ListPlusIcon,
      group: "api",
      onClick: (rows) => {
        const ids = rows.map(rowKey)
        if (ids.length === 0) return
        showToast(`Đã xuất ${ids.length} ${noun}`)
      },
    },
    {
      id: "bm-change-name",
      label: "Đổi Tên BM",
      icon: RotateCcwKey,
      group: "api",
      onClick: (rows) => {
        const ids = rows.map(rowKey)
        if (ids.length === 0) return
        showToast(`Đã xuất ${ids.length} ${noun}`)
      },
    },
    {
      id: "bm-receiver",
      label: "Nhận BM",
      icon: ArrowDownCircle,
      group: "api",
      onClick: (rows) => {
        const ids = rows.map(rowKey)
        if (ids.length === 0) return
        showToast(`Đã xuất ${ids.length} ${noun}`)
      },
    },
    {
      id: "bm-generate-link",
      label: "Gen Link BM",
      icon: Link2Icon,
      group: "api",
      onClick: (rows) => {
        const ids = rows.map(rowKey)
        if (ids.length === 0) return
        showToast(`Đã xuất ${ids.length} ${noun}`)
      },
    },
    {
      id: "bm-out",
      label: "Out BM",
      icon: UserLock,
      group: "api",
      danger: true,
      requiresConfirmation: true,
      onClick: (rows) =>
        runMockFlow(rows.map(rowKey), {
          title: "Out khỏi BM",
          loadingLabel: "Đang out khỏi BM...",
          verb: "Out khỏi BM",
          noun,
        }),
    },
    {
      id: "bm-delete",
      label: "Xoá BM",
      icon: Trash2,
      group: "api",
      danger: true,
      requiresConfirmation: true,
      onClick: (rows) =>
        runMockFlow(rows.map(rowKey), {
          title: "Xoá BM",
          loadingLabel: "Đang xoá BM...",
          verb: "xoá BM",
          noun,
        }),
    },
  ]



  const localActions: BulkAction<Business>[] = [
      createSelectAllAction(selectionCtx),
      createClearSelectionAction(selectionCtx),
      createCopyAction<Business>({
        id: "copy-business-id",
        label: "Copy Business ID",
        noun: "Business ID",
        getValue: (row) => row.businessId,
      }),
      createCopyAction<Business>({
        id: "copy-business-name",
        label: "Copy Tên BM",
        noun: "Tên BM",
        getValue: (row) => row.name,
      }),
      createDeleteSelectedAction(selectionCtx),
    ]


  return {
    localActions,
    apiActions,
  }
}
