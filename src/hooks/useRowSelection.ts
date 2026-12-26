import { useCallback, useMemo, useRef, useState } from "react"

interface UseRowSelectionOptions<T> {
  rows: T[]
  rowKey: (row: T) => string
  selectedKeys?: string[]
  onSelectionChange?: (selectedRows: T[], selectedKeys: string[]) => void
}

export function useRowSelection<T>({
  rows,
  rowKey,
  selectedKeys,
  onSelectionChange,
}: UseRowSelectionOptions<T>) {
  const [internalKeys, setInternalKeys] = useState<string[]>([])
  const controlled = selectedKeys !== undefined
  const keys = controlled ? selectedKeys : internalKeys
  const keySet = useMemo(() => new Set(keys), [keys])

  const rowsRef = useRef(rows)
  rowsRef.current = rows
  const keyOfRef = useRef(rowKey)
  keyOfRef.current = rowKey

  const emit = useCallback(
    (nextKeys: string[]) => {
      if (!controlled) setInternalKeys(nextKeys)
      if (onSelectionChange) {
        const byKey = new Map(rowsRef.current.map((row) => [keyOfRef.current(row), row]))
        onSelectionChange(
          nextKeys
            .map((key) => byKey.get(key))
            .filter((row): row is T => row !== undefined),
          nextKeys,
        )
      }
    },
    [controlled, onSelectionChange],
  )

  // Không tự động loại bỏ key khi `rows` thay đổi (ví dụ do search/filter):
  // selection phải được giữ nguyên khi lọc/tìm kiếm/sắp xếp, chỉ bị xóa khi
  // người dùng bỏ chọn thủ công hoặc code gọi clear() một cách tường minh.

  const toggleKey = useCallback(
    (key: string) => {
      emit(keySet.has(key) ? keys.filter((k) => k !== key) : [...keys, key])
    },
    [emit, keySet, keys],
  )

  const selectAll = useCallback(() => {
    emit(rowsRef.current.map((row) => keyOfRef.current(row)))
  }, [emit])

  const clear = useCallback(() => emit([]), [emit])

  const selectedRows = useMemo(() => {
    const byKey = new Map(rows.map((row) => [rowKey(row), row]))
    return keys
      .map((key) => byKey.get(key))
      .filter((row): row is T => row !== undefined)
  }, [rows, rowKey, keys])

  return {
    selectedKeys: keys,
    selectedRows,
    isSelected: (key: string) => keySet.has(key),
    toggleKey,
    selectAll,
    clear,
    allSelected: rows.length > 0 && keys.length === rows.length,
    someSelected: keys.length > 0 && keys.length < rows.length,
  }
}
