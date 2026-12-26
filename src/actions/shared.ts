import { CheckSquare, Copy, Square, Trash2 } from "lucide-react"
import { confirm } from "../services/confirmService"
import { hideLoading, showLoading } from "../services/loadingService"
import { runMockApiAction, summarizeMockResult } from "../services/mockApi"
import { showToast } from "../services/toastService"
import { runSyncDemo } from "../services/taskDemo"
import type { AssetType, BulkAction } from "../types"

/**
 * Trạng thái chọn dòng của riêng một table (từ `useTableBulk`).
 * Chỉ dùng để build action khi table đó chủ động muốn có action chọn/xóa,
 * không tự động inject vào bất kỳ table nào.
 */
export interface SelectionApi<T> {
  selectedRows: T[]
  selectedKeys: string[]
  allSelected: boolean
  clear: () => void
  selectAll: () => void
}

export interface SelectionActionContext<T> {
  noun: string
  selection: SelectionApi<T>
  removeSelected: () => Promise<void>
}

export interface MockFlowOptions {
  title: string
  loadingLabel: string
  verb: string
  noun: string
  confirmText?: string
}

/**
 * Infrastructure: confirm → loading → mock API → toast kết quả.
 * Chỉ cung cấp cơ chế xử lý chung — title/label/verb/noun do từng table
 * tự quyết định khi khai báo action của riêng nó, không mặc định gì ở đây.
 */
export async function runMockFlow(
  ids: string[],
  { title, loadingLabel, verb, noun, confirmText = "Thực hiện" }: MockFlowOptions,
): Promise<void> {
  if (ids.length === 0) return
  const ok = await confirm({
    title,
    message: `Thực hiện "${title.toLowerCase()}" trên ${ids.length} ${noun} đã chọn?`,
    confirmText,
  })
  if (!ok) return
  showLoading(loadingLabel)
  try {
    const result = await runMockApiAction(ids)
    showToast(summarizeMockResult(result, verb))
  } finally {
    hideLoading()
  }
}

/**
 * Infrastructure cho nút đồng bộ trên toolbar (toàn bộ danh sách, không cần chọn row).
 * `assetType`, `ids`, `noun` đều do caller truyền vào — helper không quyết định nghiệp vụ.
 */
export function runTableSync(
  assetType: AssetType,
  ids: string[],
  noun: string,
): void {
  if (ids.length === 0) {
    showToast(`Không có ${noun} nào để đồng bộ`)
    return
  }
  runSyncDemo(assetType, ids)
  showToast(`Đang đồng bộ ${ids.length} ${noun}...`)
}

/** Infrastructure cho nút nạp lại trên toolbar (toàn bộ danh sách, không confirm). */
export async function runTableReload(
  ids: string[],
  noun: string,
): Promise<void> {
  if (ids.length === 0) {
    showToast(`Không có ${noun} nào để nạp lại`)
    return
  }
  showLoading("Đang nạp lại thông tin...")
  try {
    const result = await runMockApiAction(ids)
    showToast(summarizeMockResult(result, "nạp lại"))
  } finally {
    hideLoading()
  }
}

/** Infrastructure cho nút xuất trên toolbar (demo: chỉ báo toast). */
export function runTableExport(ids: string[], noun: string): void {
  if (ids.length === 0) {
    showToast(`Không có ${noun} nào để xuất`)
    return
  }
  showToast(`Đã xuất ${ids.length} ${noun}`)
}

/**
 * Helper opt-in cho các action chọn/xóa chung (Chọn tất cả, Bỏ chọn, Xóa mục đã chọn).
 * KHÔNG tự động áp dụng cho mọi table — table nào muốn có thì phải chủ động gọi.
 */
export function createSelectAllAction<T>(
  ctx: SelectionActionContext<T>,
): BulkAction<T> {
  return {
    id: "select-all",
    label: "Chọn tất cả",
    icon: CheckSquare,
    group: "ui",
    disabled: ctx.selection.allSelected,
    onClick: () => ctx.selection.selectAll(),
  }
}

export function createClearSelectionAction<T>(
  ctx: SelectionActionContext<T>,
): BulkAction<T> {
  return {
    id: "clear-selection",
    label: "Bỏ chọn",
    icon: Square,
    group: "ui",
    disabled: !ctx.selection.selectedRows.length,
    onClick: () => ctx.selection.clear(),
  }
}

export function createDeleteSelectedAction<T>(
  ctx: SelectionActionContext<T>,
): BulkAction<T> {
  return {
    id: "delete-selected",
    label: "Xóa mục đã chọn",
    icon: Trash2,
    group: "ui",
    danger: true,
    disabled: !ctx.selection.selectedRows.length,
    onClick: () => ctx.removeSelected(),
  }
}

/** Gộp cả 3 action chọn/xóa chung — table nào cần thì gọi, không tự inject. */
export function createSelectionActions<T>(
  ctx: SelectionActionContext<T>,
): BulkAction<T>[] {
  return [
    createSelectAllAction(ctx),
    createClearSelectionAction(ctx),
    createDeleteSelectedAction(ctx),
  ]
}

export interface CopyActionOptions<T> {
  /** Id duy nhất của action trong table (vd "copy-page-id"). */
  id: string
  /** Label hiển thị trên menu (vd "Copy Page ID"). */
  label: string
  /** Danh từ số ít dùng trong toast (vd "Page ID"). */
  noun: string
  /** Lấy giá trị cần copy từ row; trả về chuỗi rỗng/undefined sẽ bị loại bỏ. */
  getValue: (row: T) => string | undefined | null
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    /* rơi xuống fallback textarea */
  }
  try {
    const area = document.createElement("textarea")
    area.value = text
    area.setAttribute("readonly", "")
    area.style.position = "fixed"
    area.style.opacity = "0"
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand("copy")
    document.body.removeChild(area)
    return ok
  } catch {
    return false
  }
}

/**
 * Action "Copy" thuộc nhóm Thao tác (group "ui") của riêng một table.
 * Copy giá trị của các row đang chọn, mỗi giá trị một dòng, rồi báo bằng
 * toastService hiện có. Table nào có field tương ứng mới khai báo action này.
 */
export function createCopyAction<T>(
  options: CopyActionOptions<T>,
): BulkAction<T> {
  return {
    id: options.id,
    label: options.label,
    icon: Copy,
    group: "ui",
    onClick: async (rows) => {
      const values = rows
        .map(options.getValue)
        .filter((v): v is string => Boolean(v && v.trim()))
      if (values.length === 0) {
        showToast(`Không có ${options.noun} nào để copy`)
        return
      }
      const ok = await copyText(values.join("\n"))
      showToast(
        ok
          ? `Đã copy ${values.length} ${options.noun}`
          : `Không copy được ${options.noun}`,
      )
    },
  }
}
