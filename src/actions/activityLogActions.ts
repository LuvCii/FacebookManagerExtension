import { Download, RotateCcw } from "lucide-react"
import type { NavigateFunction } from "react-router-dom"
import { showToast } from "../services/toastService"
import type { Activity, BulkAction } from "../types"
import {
  createSelectionActions,
  runMockFlow,
  type SelectionActionContext,
  type SelectionApi,
} from "./shared"

interface ActivityLogActionsInput {
  rowKey: (row: Activity) => string
  navigate?: NavigateFunction
  noun?: string
  selection: SelectionApi<Activity>
  removeSelected: () => Promise<void>
}

export interface ActivityLogActions {
  localActions: BulkAction<Activity>[]
  apiActions: BulkAction<Activity>[]
}

/**
 * Action nghiệp vụ của riêng bảng Activity Logs.
 * Mọi id/label/title/verb đều do file này quyết định — sửa ở đây chỉ ảnh hưởng Activity Logs.
 * `runMockFlow` chỉ là infrastructure dùng chung về cơ chế xử lý.
 */
export function createActivityLogActions(
  input: ActivityLogActionsInput,
): ActivityLogActions {
  const noun = input.noun ?? "nhật ký"
  const rowKey = input.rowKey
  const selectionCtx: SelectionActionContext<Activity> = {
    noun,
    selection: input.selection,
    removeSelected: input.removeSelected,
  }

  const apiActions: BulkAction<Activity>[] = [
    {
      id: "activity-log-export",
      label: "Xuất nhật ký",
      icon: Download,
      group: "api",
      onClick: (rows) => {
        const ids = rows.map(rowKey)
        if (ids.length === 0) return
        showToast(`Đã xuất ${ids.length} ${noun}`)
      },
    },
    {
      id: "activity-log-reload",
      label: "Nạp lại nhật ký",
      icon: RotateCcw,
      group: "api",
      requiresConfirmation: true,
      onClick: (rows) =>
        runMockFlow(rows.map(rowKey), {
          title: "Nạp lại nhật ký",
          loadingLabel: "Đang nạp lại nhật ký...",
          verb: "nạp lại",
          noun,
        }),
    },
  ]

  return {
    localActions: createSelectionActions(selectionCtx),
    apiActions,
  }
}
