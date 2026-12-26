import { Download, RefreshCw, RotateCcw } from "lucide-react"
import type { NavigateFunction } from "react-router-dom"
import { checkFacebookAccount } from "../api/facebookAccounts/checkFacebookAccount"
import { confirm } from "../services/confirmService"
import { makeTaskKey, updateTaskState } from "../services/taskStateService"
import { showToast } from "../services/toastService"
import { runSyncDemo } from "../services/taskDemo"
import type { BulkAction, FacebookAccount } from "../types"
import {
  createSelectionActions,
  type SelectionActionContext,
  type SelectionApi,
} from "./shared"

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError"
}

interface FacebookAccountActionsInput {
  rowKey: (row: FacebookAccount) => string
  navigate?: NavigateFunction
  noun?: string
  selection: SelectionApi<FacebookAccount>
  removeSelected: () => Promise<void>
}

export interface FacebookAccountActions {
  localActions: BulkAction<FacebookAccount>[]
  apiActions: BulkAction<FacebookAccount>[]
}

/**
 * Action nghiệp vụ của riêng bảng Facebook Accounts.
 * Mọi id/label/title/verb đều do file này quyết định — sửa ở đây chỉ ảnh hưởng Facebook Accounts.
 * `runMockFlow`/`runSyncDemo` chỉ là infrastructure dùng chung về cơ chế xử lý.
 */
export function createFacebookAccountActions(
  input: FacebookAccountActionsInput,
): FacebookAccountActions {
  const noun = input.noun ?? "tài khoản Facebook"
  const rowKey = input.rowKey
  const selectionCtx: SelectionActionContext<FacebookAccount> = {
    noun,
    selection: input.selection,
    removeSelected: input.removeSelected,
  }

  const apiActions: BulkAction<FacebookAccount>[] = [
    {
      id: "facebook-account-sync",
      label: "Đồng bộ tài khoản Facebook",
      icon: RefreshCw,
      group: "api",
      requiresConfirmation: true,
      onClick: async (rows) => {
        const ids = rows.map(rowKey)
        if (ids.length === 0) return
        const ok = await confirm({
          title: "Đồng bộ tài khoản Facebook",
          message: `Đồng bộ ${ids.length} ${noun} đã chọn?`,
          confirmText: "Đồng bộ",
        })
        if (!ok) return
        runSyncDemo("facebookAccount", ids)
        showToast(`Đang đồng bộ ${ids.length} ${noun}...`)
      },
    },
    {
      id: "facebook-account-reload",
      label: "Nạp lại tài khoản Facebook",
      icon: RotateCcw,
      group: "api",
      requiresConfirmation: true,
      onClick: async (rows) => {
        if (rows.length === 0) return
        await Promise.all(
          rows.map(async (row) => {
            const key = makeTaskKey("facebookAccount", rowKey(row))
            updateTaskState(key, {
              status: "running",
              message: "Đang kiểm tra Facebook Account...",
            })
            try {
              const response = await checkFacebookAccount(row.id)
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
      id: "facebook-account-export",
      label: "Xuất tài khoản Facebook",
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
