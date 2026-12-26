import { CloudUploadIcon, ImageUp, RefreshCcw, RotateCcw, Share2, Trash2 } from "lucide-react"
import type { NavigateFunction } from "react-router-dom"
import { reloadPage } from "../api/pages/reloadPage"
import { updatePage } from "../services/pageStore"
import type { TableRunConfigDraft } from "../services/tableRunConfig"
import { makeTaskKey, updateTaskState } from "../services/taskStateService"
import { showToast } from "../services/toastService"
import type { BulkAction, FacebookPage } from "../types"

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

interface PageActionsInput {
  rowKey: (row: FacebookPage) => string
  navigate?: NavigateFunction
  noun?: string
  selection: SelectionApi<FacebookPage>
  removeSelected: () => Promise<void>
  runConfig: TableRunConfigDraft
}

export interface PageActions {
  localActions: BulkAction<FacebookPage>[]
  apiActions: BulkAction<FacebookPage>[]
}

/**
 * Action nghiệp vụ của riêng bảng Pages.
 * Mọi id/label/title/verb đều do file này quyết định — sửa ở đây chỉ ảnh hưởng Pages.
 * `runMockFlow`/`runSyncDemo` chỉ là infrastructure dùng chung về cơ chế xử lý.
 */
export function createPageActions(input: PageActionsInput): PageActions {
  const noun = input.noun ?? "page"
  const rowKey = input.rowKey
  const selectionCtx: SelectionActionContext<FacebookPage> = {
    noun,
    selection: input.selection,
    removeSelected: input.removeSelected,
  }

  const apiActions: BulkAction<FacebookPage>[] = [
    {
  id: "page-reload",
  label: "Reload Page",
  icon: RotateCcw,
  group: "api",

  onClick: async (rows) => {
  if (rows.length === 0) return

  // Lấy config từ bảng
  const threadCount = Math.max(
    1,
    Number(input.runConfig?.threads) || 1,
  )

  const delay = Math.max(
    0,
    Number(input.runConfig?.delay) || 0,
  )

  // Chia danh sách thành các batch theo số luồng
  for (let i = 0; i < rows.length; i += threadCount) {
    const batch = rows.slice(i, i + threadCount)

    await Promise.all(
      batch.map(async (row) => {
        const key = makeTaskKey(
          "page",
          rowKey(row),
        )

        updateTaskState(key, {
          status: "running",
          message: "Đang reload lại page...",
        })

        try {
          const response = await reloadPage(row.pageId)

          if (!response.success) {
            updateTaskState(key, {
              status: "error",
              message: response.message,
            })
            return
          }

          if (response.page) {
            updatePage(response.page)
          }

          updateTaskState(key, {
            status: "success",
            message: response.message,
          })
        } catch (error) {
          if (isAbortError(error)) {
            return
          }

          updateTaskState(key, {
            status: "error",
            message:
              error instanceof Error
                ? error.message
                : "Reload Page thất bại.",
          })
        }
      }),
    )

    // Nếu vẫn còn batch tiếp theo thì delay
    if (i + threadCount < rows.length && delay > 0) {
      await new Promise((resolve) =>
        setTimeout(resolve, delay),
      )
    }
  }
},
},













    {
      id: "page-change-name",
      label: "Đổi Tên Page",
      icon: RefreshCcw,
      group: "api",
      onClick: (rows) => {
        const ids = rows.map(rowKey)
        if (ids.length === 0) return
        showToast(`Đã xuất ${ids.length} ${noun}`)
      },
    },
    {
      id: "page-share",
      label: "Share Page",
      icon: Share2,
      group: "api",
      onClick: (rows) => {
        const ids = rows.map(rowKey)
        if (ids.length === 0) return
        showToast(`Đã xuất ${ids.length} ${noun}`)
      },
    },
    {
      id: "page-upload-post",
      label: "Đăng bài viết",
      icon: CloudUploadIcon,
      group: "api",
      onClick: (rows) => {
        const ids = rows.map(rowKey)
        if (ids.length === 0) return
        showToast(`Đã xuất ${ids.length} ${noun}`)
      },
    },
    {
      id: "page-upload-avatar",
      label: "Upload Avatar",
      icon: ImageUp,
      group: "api",
      onClick: (rows) => {
        const ids = rows.map(rowKey)
        if (ids.length === 0) return
        showToast(`Đã xuất ${ids.length} ${noun}`)
      },
    },
    {
      id: "page-upload-cover",
      label: "Upload Ảnh Bìa",
      icon: ImageUp,
      group: "api",
      onClick: (rows) => {
        const ids = rows.map(rowKey)
        if (ids.length === 0) return
        showToast(`Đã xuất ${ids.length} ${noun}`)
      },
    },
    {
      id: "page-delete",
      label: "Gỡ Quyền Page",
      icon: Trash2,
      group: "api",
      danger: true,
      requiresConfirmation: true,
      onClick: (rows) =>
        runMockFlow(rows.map(rowKey), {
          title: "Gỡ quyền khỏi page",
          loadingLabel: "Đang gỡ quyền khỏi page...",
          verb: "gỡ quyền",
          noun,
        }),
    },
  ]

  const localActions: BulkAction<FacebookPage>[] = [
    createSelectAllAction(selectionCtx),
    createClearSelectionAction(selectionCtx),
    createCopyAction<FacebookPage>({
      id: "copy-page-id",
      label: "Copy Page ID",
      noun: "Page ID",
      getValue: (row) => row.pageId,
    }),
    createCopyAction<FacebookPage>({
      id: "copy-profile-id",
      label: "Copy Profile ID",
      noun: "Profile ID",
      getValue: (row) => row.profileId,
    }),
    createCopyAction<FacebookPage>({
      id: "copy-page-name",
      label: "Copy Tên Page",
      noun: "Page Name",
      getValue: (row) => row.name,
    }),
    createCopyAction<FacebookPage>({
      id: "copy-username",
      label: "Copy Username",
      noun: "Username",
      getValue: (row) => row.username,
    }),
    createCopyAction<FacebookPage>({
      id: "copy-token-page",
      label: "Copy Token Page",
      noun: "Token Page",
      getValue: (row) => row.accessToken,
    }),
    createCopyAction<FacebookPage>({
      id: "copy-id-business",
      label: "Copy ID Business",
      noun: "ID Business",
      getValue: (row) => row.business?.id ?? "",
    }),
    createDeleteSelectedAction(selectionCtx),
  ]

  return {
    localActions,
    apiActions,
  }
}
