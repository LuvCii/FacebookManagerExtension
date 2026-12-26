import { Download, RotateCcw, UserPlus } from "lucide-react"
import type { NavigateFunction } from "react-router-dom"
import { showToast } from "../services/toastService"
import type { BulkAction, ManagedUser } from "../types"
import {
  createSelectionActions,
  runMockFlow,
  type SelectionActionContext,
  type SelectionApi,
} from "./shared"

interface UserActionsInput {
  rowKey: (row: ManagedUser) => string
  navigate?: NavigateFunction
  noun?: string
  selection: SelectionApi<ManagedUser>
  removeSelected: () => Promise<void>
}

export interface UserActions {
  localActions: BulkAction<ManagedUser>[]
  apiActions: BulkAction<ManagedUser>[]
}

/**
 * Action nghiệp vụ của riêng bảng Users.
 * Mọi id/label/title/verb đều do file này quyết định — sửa ở đây chỉ ảnh hưởng Users.
 * `runMockFlow` chỉ là infrastructure dùng chung về cơ chế xử lý.
 */
export function createUserActions(input: UserActionsInput): UserActions {
  const noun = input.noun ?? "người dùng"
  const rowKey = input.rowKey
  const selectionCtx: SelectionActionContext<ManagedUser> = {
    noun,
    selection: input.selection,
    removeSelected: input.removeSelected,
  }

  const apiActions: BulkAction<ManagedUser>[] = [
    {
      id: "user-reload",
      label: "Nạp lại người dùng",
      icon: RotateCcw,
      group: "api",
      requiresConfirmation: true,
      onClick: (rows) =>
        runMockFlow(rows.map(rowKey), {
          title: "Nạp lại người dùng",
          loadingLabel: "Đang nạp lại thông tin người dùng...",
          verb: "nạp lại",
          noun,
        }),
    },
    {
      id: "user-export",
      label: "Xuất người dùng",
      icon: Download,
      group: "api",
      onClick: (rows) => {
        const ids = rows.map(rowKey)
        if (ids.length === 0) return
        showToast(`Đã xuất ${ids.length} ${noun}`)
      },
    },
    {
      id: "user-invite",
      label: "Mời người dùng",
      icon: UserPlus,
      group: "api",
      onClick: () =>
        showToast("Tính năng mời người dùng chưa khả dụng trong bản demo"),
    },
  ]

  return {
    localActions: createSelectionActions(selectionCtx),
    apiActions,
  }
}
