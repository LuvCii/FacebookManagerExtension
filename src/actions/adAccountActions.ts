import { Download, RefreshCw, RotateCcw } from "lucide-react"
import type { NavigateFunction } from "react-router-dom"
import { reloadAdAccount } from "../api/adAccounts/reloadAdAccount"
import { confirm } from "../services/confirmService"
import { makeTaskKey, updateTaskState } from "../services/taskStateService"
import { showToast } from "../services/toastService"
import { runSyncDemo } from "../services/taskDemo"
import type { AdAccount, BulkAction } from "../types"
import {
  createSelectionActions,
  type SelectionActionContext,
  type SelectionApi,
} from "./shared"

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError"
}

interface AdAccountActionsInput {
  rowKey: (row: AdAccount) => string
  navigate?: NavigateFunction
  noun?: string
  selection: SelectionApi<AdAccount>
  removeSelected: () => Promise<void>
}

export interface AdAccountActions {
  localActions: BulkAction<AdAccount>[]
  apiActions: BulkAction<AdAccount>[]
}

/**
 * Action nghiệp vụ của riêng bảng Ad Accounts.
 * Mọi id/label/title/verb đều do file này quyết định — sửa ở đây chỉ ảnh hưởng Ad Accounts.
 * `runMockFlow`/`runSyncDemo` chỉ là infrastructure dùng chung về cơ chế xử lý.
 */
export function createAdAccountActions(
  input: AdAccountActionsInput,
): AdAccountActions {
  const noun = input.noun ?? "tài khoản quảng cáo"
  const rowKey = input.rowKey
  const selectionCtx: SelectionActionContext<AdAccount> = {
    noun,
    selection: input.selection,
    removeSelected: input.removeSelected,
  }

  const apiActions: BulkAction<AdAccount>[] = [
    {
      id: "ad-account-sync",
      label: "Đồng bộ Ad Account",
      icon: RefreshCw,
      group: "api",
      requiresConfirmation: true,
      onClick: async (rows) => {
        const ids = rows.map(rowKey)
        if (ids.length === 0) return
        const ok = await confirm({
          title: "Đồng bộ Ad Account",
          message: `Đồng bộ ${ids.length} ${noun} đã chọn?`,
          confirmText: "Đồng bộ",
        })
        if (!ok) return
        runSyncDemo("adAccount", ids)
        showToast(`Đang đồng bộ ${ids.length} ${noun}...`)
      },
    },
    {
      id: "ad-account-reload",
      label: "Nạp lại Ad Account",
      icon: RotateCcw,
      group: "api",
      requiresConfirmation: true,
      onClick: async (rows) => {
        if (rows.length === 0) return
        await Promise.all(
          rows.map(async (row) => {
            const key = makeTaskKey("adAccount", rowKey(row))
            updateTaskState(key, {
              status: "running",
              message: "Đang kiểm tra Ad Account...",
            })
            try {
              const response = await reloadAdAccount(row.id)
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
      id: "ad-account-export",
      label: "Xuất Ad Account",
      icon: Download,
      group: "api",
      onClick: (rows) => {
        const ids = rows.map(rowKey)
        if (ids.length === 0) return
        showToast(`Đã xuất ${ids.length} ${noun}`)
      },
    },
  ]

  return {
    localActions: createSelectionActions(selectionCtx),
    apiActions,
  }
}
