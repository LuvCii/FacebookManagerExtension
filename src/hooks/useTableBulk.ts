import { useCallback, useMemo, useState } from "react"
import { confirm } from "../services/confirmService"
import { useRowSelection } from "./useRowSelection"

interface UseTableBulkOptions<T> {
  rows: T[]
  rowKey: (row: T) => string
  noun?: string
}

/**
 * Chỉ quản lý trạng thái chọn/xóa row của riêng table này.
 * KHÔNG tự build/inject bất kỳ action list nào (Thao tác/API) —
 * việc khai báo action thuộc về factory riêng của từng table trong `src/actions`.
 */
export function useTableBulk<T>({
  rows,
  rowKey,
  noun = "mục",
}: UseTableBulkOptions<T>) {
  const [sourceRows, setSourceRows] = useState(rows)
  const [removedKeys, setRemovedKeys] = useState<ReadonlySet<string>>(
    () => new Set<string>(),
  )

  // "Xóa" chỉ là ẩn khỏi danh sách đang hiển thị: khi bảng nhận danh sách
  // nguồn mới (fetch/reload), mọi key ẩn tạm thời được bỏ để row hiển thị lại.
  if (sourceRows !== rows) {
    setSourceRows(rows)
    setRemovedKeys(new Set<string>())
  }
  const visibleRows = useMemo(
    () =>
      removedKeys.size === 0
        ? rows
        : rows.filter((row) => !removedKeys.has(rowKey(row))),
    [rows, rowKey, removedKeys],
  )

  const selection = useRowSelection({ rows: visibleRows, rowKey })

  const removeSelected = useCallback(async () => {
    const selected = selection.selectedRows
    if (selected.length === 0) return
    const ok = await confirm({
      title: "Xóa mục đã chọn",
      message: `Bạn có chắc muốn xóa ${selected.length} ${noun} đã chọn khỏi danh sách?`,
      confirmText: "Xóa",
      danger: true,
    })
    if (!ok) return
    const next = new Set(removedKeys)
    for (const row of selected) next.add(rowKey(row))
    setRemovedKeys(next)
    selection.clear()
  }, [noun, removedKeys, rowKey, selection])

  const selectionProps = useMemo(
    () => ({
      selectedKeys: selection.selectedKeys,
      onToggleKey: selection.toggleKey,
      onSelectAll: selection.selectAll,
      onClear: selection.clear,
    }),
    [selection],
  )

  return { visibleRows, selection, selectionProps, removeSelected }
}
