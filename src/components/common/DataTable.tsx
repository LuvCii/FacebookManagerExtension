import {
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  Loader2,
  PanelRight,
} from "lucide-react"
import {
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react"
import { cn } from "../../lib/cn"
import type { BulkAction, BulkActionContext } from "../../types"
import { BulkActionMenu } from "./BulkActionMenu"
import { ColumnVisibilityMenu } from "./ColumnVisibilityMenu"
import {
  DataTableToolbar,
  type DataTableToolbarConfig,
} from "./DataTableToolbar"
import { Pagination } from "./Pagination"
import { SelectedCounter } from "./SelectedCounter"
import {
  TableRunConfigFields,
  type TableRunConfigFieldsProps,
} from "./TableRunConfigFields"

export type SortDirection = "asc" | "desc"

export interface DataTableColumn<T> {
  key: string
  header: string
  align?: "left" | "right" | "center"
  sortable?: boolean
  sortValue?: (row: T) => string | number
  render?: (row: T) => ReactNode
  className?: string
  width?: number
  minWidth?: number
  hideable?: boolean
  defaultVisible?: boolean
}

export interface DataTableSelectionApi {
  clear: () => void
  selectAll: () => void
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[]
  rows: T[]
  rowKey: (row: T) => string
  tableId?: string
  toolbar?: DataTableToolbarConfig
  initialSort?: { key: string; direction: SortDirection }
  showPagination?: boolean
  pageSize?: number
  onRowClick?: (row: T) => void
  emptyMessage?: string
  ariaLabel?: string
  selectable?: boolean
  selection?: {
    selectedKeys: string[]
    onToggleKey: (key: string) => void
    onSelectAll: () => void
    onClear: () => void
  }
  selectionApiRef?: RefObject<DataTableSelectionApi | null>
  /** Action nhóm "Thao tác" — do factory riêng của từng table khai báo. */
  localActions?: BulkAction<T>[]
  /** Action nhóm "API" — do factory riêng của từng table khai báo. */
  apiActions?: BulkAction<T>[]
  /** Context riêng của table này, truyền xuống onClick của từng BulkAction. */
  bulkContext?: BulkActionContext
  loading?: boolean
  /**
   * Số row skeleton hiển thị ở cuối bảng trong lúc đang tải dữ liệu.
   * Các row đã load vẫn hiển thị bình thường phía trên.
   */
  skeletonRows?: number
  stickyLayout?: boolean
  runConfig?: TableRunConfigFieldsProps
}

const MIN_COLUMN_WIDTH = 120
const DEFAULT_COLUMN_WIDTH = 180
const SELECTION_COLUMN_WIDTH = 64
/** Cột "Trạng thái xử lý" (key của createTaskColumn): luôn hiện, không hide, dính phải. */
const PROCESS_STATUS_KEY = "task"

/** Key giả trong bảng width để định phần cột checkbox chọn dòng. */
const SELECTION_COL_KEY = "__select"

const alignClasses = {
  left: "text-left",
  right: "text-right",
  center: "text-center",
} as const

function isHideable<T>(column: DataTableColumn<T>): boolean {
  return column.key !== PROCESS_STATUS_KEY && column.hideable !== false
}

/** Đẩy cột "Trạng thái xử lý" ra cuối để nó luôn nằm ngoài cùng bên phải. */
function orderColumns<T>(columns: DataTableColumn<T>[]): DataTableColumn<T>[] {
  const processColumn = columns.find((column) => column.key === PROCESS_STATUS_KEY)
  if (!processColumn) return columns
  return [
    ...columns.filter((column) => column.key !== PROCESS_STATUS_KEY),
    processColumn,
  ]
}

/**
 * Lựa chọn hiển thị cột của NGƯỜI DÙNG, lưu tường minh theo từng cột:
 *   overrides[key] === true  -> người dùng chủ động BẬT cột đó
 *   overrides[key] === false -> người dùng chủ động TẮT cột đó
 *   key không có trong overrides -> chưa từng đụng tới -> theo `defaultVisible`
 *
 * Định dạng trong localStorage: `{ v: 2, overrides: Record<string, boolean> }`.
 *
 * Lý do bỏ mô hình cũ (suy diễn "chủ ý" từ delta giữa `hidden` và `base`):
 * cách cũ khiến `defaultVisible: false` bị BỎ QUA mỗi khi `base` trong
 * localStorage lệch với default hiện tại (dữ liệu cũ / phiên bản trước), vì một
 * cột nằm trong `base` mà không nằm trong `hidden` bị hiểu nhầm là "người dùng
 * đã bật" và được hiện trở lại. Mô hình tường minh này không phụ thuộc dữ liệu
 * cũ nên `defaultVisible` luôn đúng với MỌI table.
 */
const VISIBILITY_VERSION = 2

type ColumnOverrides = Record<string, boolean>

function normalizeKeys(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((key): key is string => typeof key === "string")
    : []
}

function sanitizeOverrides(value: unknown): ColumnOverrides {
  const overrides: ColumnOverrides = {}
  if (!value || typeof value !== "object" || Array.isArray(value)) return overrides
  for (const [key, visible] of Object.entries(value as Record<string, unknown>)) {
    if (typeof visible === "boolean") overrides[key] = visible
  }
  return overrides
}

/** Dữ liệu cũ chỉ là danh sách cột bị ẩn -> coi như người dùng đã TẮT các cột đó. */
function hiddenListToOverrides(hidden: string[]): ColumnOverrides {
  const overrides: ColumnOverrides = {}
  for (const key of hidden) overrides[key] = false
  return overrides
}

/**
 * Đọc lựa chọn hiển thị đã lưu cho một table, kèm migration dữ liệu cũ:
 * - `{ v: 2, overrides }`: dùng trực tiếp (định dạng hiện tại).
 * - Định dạng cũ (mảng `string[]`, hoặc `{ hidden, base }`): CHỈ bảo toàn các
 *   cột đã ẩn (`hidden`), KHÔNG suy ra cột "đã bật" từ `base`. Nhờ vậy dữ liệu
 *   cũ không bao giờ lật ngược một cột `defaultVisible: false` thành hiển thị,
 *   trong khi lựa chọn ẩn trước đây của người dùng vẫn được giữ.
 * - Không đọc được / chưa có -> `{}` (mọi cột theo `defaultVisible`).
 */
function readOverrides(tableId: string | undefined): ColumnOverrides {
  if (!tableId) return {}
  let raw: string | null
  try {
    raw = localStorage.getItem(`${tableId}-columns`)
  } catch {
    return {}
  }
  if (!raw) return {}

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return {}
  }

  if (Array.isArray(parsed)) return hiddenListToOverrides(normalizeKeys(parsed))
  if (parsed && typeof parsed === "object") {
    const obj = parsed as { v?: unknown; overrides?: unknown; hidden?: unknown }
    if (obj.v === VISIBILITY_VERSION) return sanitizeOverrides(obj.overrides)
    if (Array.isArray(obj.hidden)) return hiddenListToOverrides(normalizeKeys(obj.hidden))
  }
  return {}
}

function writeOverrides(tableId: string | undefined, overrides: ColumnOverrides): void {
  if (!tableId) return
  try {
    localStorage.setItem(
      `${tableId}-columns`,
      JSON.stringify({ v: VISIBILITY_VERSION, overrides }),
    )
  } catch {
    /* ignore quota / privacy mode errors */
  }
}

/**
 * Trạng thái ẩn dẫn xuất từ định nghĩa cột + lựa chọn người dùng:
 * - Cột không hideable (`hideable: false`, cột task) -> không bao giờ ẩn.
 * - Cột có override -> theo override (lựa chọn người dùng luôn thắng).
 * - Cột còn lại -> theo `defaultVisible`: chỉ ẩn khi `defaultVisible === false`.
 */
function computeHiddenKeys<T>(
  columns: DataTableColumn<T>[],
  overrides: ColumnOverrides,
): string[] {
  const hidden: string[] = []
  for (const column of columns) {
    if (!isHideable(column)) continue
    const choice = overrides[column.key]
    const visible = typeof choice === "boolean" ? choice : column.defaultVisible !== false
    if (!visible) hidden.push(column.key)
  }
  return hidden
}

type ColumnWidths = Record<string, number>

function readWidths(tableId: string | undefined): ColumnWidths | null {
  if (!tableId) return null
  try {
    const raw = localStorage.getItem(`${tableId}-widths`)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null
    }
    const widths: ColumnWidths = {}
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value === "number" && Number.isFinite(value) && value >= MIN_COLUMN_WIDTH) {
        widths[key] = value
      }
    }
    return Object.keys(widths).length > 0 ? widths : null
  } catch {
    return null
  }
}

function writeWidths(tableId: string | undefined, widths: ColumnWidths | null): void {
  if (!tableId || !widths) return
  try {
    localStorage.setItem(`${tableId}-widths`, JSON.stringify(widths))
  } catch {
    /* ignore quota / privacy mode errors */
  }
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  tableId,
  toolbar,
  initialSort,
  showPagination = false,
  pageSize = 10,
  onRowClick,
  emptyMessage = "Không có dữ liệu",
  ariaLabel,
  selectable = false,
  selection,
  selectionApiRef,
  localActions,
  apiActions,
  bulkContext,
  loading = false,
  skeletonRows = 0,
  stickyLayout = false,
  runConfig,
}: DataTableProps<T>) {
  const [sort, setSort] = useState<{ key: string; direction: SortDirection } | null>(
    initialSort ?? null,
  )
  const [page, setPage] = useState(1)

  const orderedColumns = useMemo(() => orderColumns(columns), [columns])

  // Lựa chọn bật/tắt cột do NGƯỜI DÙNG chủ động thay đổi, persist theo tableId.
  const [columnOverrides, setColumnOverrides] = useState<ColumnOverrides>(() =>
    readOverrides(tableId),
  )

  // Trạng thái ẩn DẪN XUẤT từ `defaultVisible` hiện tại + override người dùng.
  // Không lưu hiddenKeys thành state riêng: khi dev thêm/đổi `defaultVisible`,
  // mọi table lập tức tuân theo, trừ cột người dùng đã chủ động bật/tắt.
  const hiddenKeys = useMemo(
    () => computeHiddenKeys(orderedColumns, columnOverrides),
    [orderedColumns, columnOverrides],
  )

  // null = bảng đang dùng layout auto (chưa từng resize trong phiên này).
  const [widths, setWidths] = useState<ColumnWidths | null>(() => readWidths(tableId))

  const hasSelection = selectable && selection !== undefined
  const hasBulkActions = Boolean(localActions?.length || apiActions?.length)
  const showFooter = hasSelection || Boolean(runConfig)
  const [localActionsOpen, setLocalActionsOpen] = useState(false)
  const [apiActionsOpen, setApiActionsOpen] = useState(false)
  const [bulkSidebarOpen, setBulkSidebarOpen] = useState(false)

  const toggleKey = (key: string) => {
    const column = orderedColumns.find((c) => c.key === key)
    if (!column || !isHideable(column)) return
    setColumnOverrides((prev) => {
      const currentVisible =
        typeof prev[key] === "boolean" ? prev[key] : column.defaultVisible !== false
      const next = { ...prev, [key]: !currentVisible }
      writeOverrides(tableId, next)
      return next
    })
  }

  const resetHidden = () => {
    // Xoá mọi lựa chọn chủ động -> tất cả cột quay về `defaultVisible` hiện tại.
    setColumnOverrides({})
    writeOverrides(tableId, {})
  }

  const visibleColumns = orderedColumns.filter(
    (column) =>
      !hiddenKeys.includes(column.key) || column.key === PROCESS_STATUS_KEY,
  )

  const headerCellKeys = [
    ...(hasSelection ? [SELECTION_COL_KEY] : []),
    ...visibleColumns.map((column) => column.key),
  ]

  const columnWidths = useMemo(() => {
    const widthsByKey: ColumnWidths = {}
    if (hasSelection) widthsByKey[SELECTION_COL_KEY] = SELECTION_COLUMN_WIDTH
    for (const column of visibleColumns) {
      const configuredMin = column.minWidth ?? MIN_COLUMN_WIDTH
      const minWidth = Math.max(MIN_COLUMN_WIDTH, configuredMin)
      const configuredWidth = column.width ?? DEFAULT_COLUMN_WIDTH
      widthsByKey[column.key] = Math.max(
        minWidth,
        widths?.[column.key] ?? configuredWidth,
      )
    }
    return widthsByKey
  }, [hasSelection, visibleColumns, widths])

  const tableMinWidth = useMemo(
    () => Object.values(columnWidths).reduce((total, width) => total + width, 0),
    [columnWidths],
  )

  const sortedRows = useMemo(() => {
    if (!sort) return rows
    const column = orderedColumns.find((c) => c.key === sort.key)
    if (!column) return rows
    const direction = sort.direction === "asc" ? 1 : -1
    return [...rows].sort((a, b) => {
      const valueA = column.sortValue ? column.sortValue(a) : ""
      const valueB = column.sortValue ? column.sortValue(b) : ""
      if (valueA === valueB) return 0
      if (typeof valueA === "number" && typeof valueB === "number") {
        return (valueA - valueB) * direction
      }
      return String(valueA).localeCompare(String(valueB), "vi") * direction
    })
  }, [rows, sort, orderedColumns])

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize))
  const currentPage = Math.min(page, totalPages)

  useEffect(() => {
    if (currentPage !== page) setPage(currentPage)
  }, [currentPage, page])

  const pageRows = showPagination
    ? sortedRows.slice((currentPage - 1) * pageSize, currentPage * pageSize)
    : sortedRows

  const selectedKeySet = useMemo(
    () => new Set(selection?.selectedKeys ?? []),
    [selection?.selectedKeys],
  )
  const allPageSelected =
    hasSelection && pageRows.length > 0 && pageRows.every((row) => selectedKeySet.has(rowKey(row)))
  const somePageSelected =
    hasSelection && pageRows.some((row) => selectedKeySet.has(rowKey(row)))

  const headerCheckboxRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (headerCheckboxRef.current) {
      headerCheckboxRef.current.indeterminate =
        somePageSelected && !allPageSelected
    }
  }, [somePageSelected, allPageSelected])

  // Kéo chuột dọc cột checkbox để chọn/bỏ chọn hàng loạt (kiểu Gmail/Excel).
  const pageKeys = useMemo(
    () => pageRows.map((row) => rowKey(row)),
    [pageRows, rowKey],
  )

  const selectionRef = useRef(selection)
  selectionRef.current = selection
  const pageKeysRef = useRef(pageKeys)
  pageKeysRef.current = pageKeys
  const selectedKeySetRef = useRef(selectedKeySet)
  selectedKeySetRef.current = selectedKeySet

  const dragRef = useRef<{ index: number; mode: "select" | "deselect" } | null>(null)
  const lastDragIndexRef = useRef<number | null>(null)

  const applyRange = useCallback((index: number) => {
    const sel = selectionRef.current
    const drag = dragRef.current
    if (!sel || !drag) return
    if (lastDragIndexRef.current === index) return
    lastDragIndexRef.current = index

    const pageKeysNow = pageKeysRef.current
    const lo = Math.min(drag.index, index)
    const hi = Math.max(drag.index, index)
    const current = new Set(selectedKeySetRef.current)
    if (drag.mode === "select") {
      for (let i = lo; i <= hi; i += 1) {
        const k = pageKeysNow[i]
        if (k !== undefined) current.add(k)
      }
    } else {
      for (let i = lo; i <= hi; i += 1) current.delete(pageKeysNow[i])
    }

    const before = selectedKeySetRef.current
    for (const k of pageKeysNow) {
      const was = before.has(k)
      const now = current.has(k)
      if (was !== now) sel.onToggleKey(k)
    }
    // Phản chiếu ngay để các lần applyRange tiếp trong lượt kéo dùng trạng thái mới.
    selectedKeySetRef.current = current
  }, [])

  const handleCheckboxMouseDown = useCallback(
    (event: ReactMouseEvent, key: string) => {
      const sel = selectionRef.current
      if (!sel || event.button !== 0) return
      const index = pageKeysRef.current.indexOf(key)
      if (index < 0) return
      event.preventDefault()
      event.stopPropagation()
      dragRef.current = {
        index,
        mode: selectedKeySetRef.current.has(key) ? "deselect" : "select",
      }
      lastDragIndexRef.current = null
      // Không toggle ngay tại đây. Với click đơn giản (không kéo chuột),
      // nếu toggle ở mousedown thì onChange native của checkbox sẽ toggle
      // thêm lần nữa -> row bị chọn rồi bỏ chọn liên tiếp, trông như không có
      // tác dụng. Việc kéo chọn nhiều dòng xử lý riêng ở mousemove bên dưới.
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur()
      }
    },
    [],
  )

  useEffect(() => {
    if (!hasSelection) return

    const onMouseMove = (event: MouseEvent) => {
      if (!dragRef.current) return
      event.preventDefault()
      const target = document.elementFromPoint(event.clientX, event.clientY)
      const tr = target?.closest("tr[data-row-key]")
      if (!(tr instanceof HTMLElement)) return
      const key = tr.dataset.rowKey
      if (key === undefined) return
      const index = pageKeysRef.current.indexOf(key)
      // Chỉ xử lý kéo chọn khi con trỏ thực sự di chuyển sang dòng KHÁC dòng
      // neo (drag.index). Nếu vẫn nằm trong cùng dòng neo thì bỏ qua, để
      // onChange native của checkbox tự xử lý click đơn giản đúng một lần.
      if (index >= 0 && index !== dragRef.current.index) applyRange(index)
    }
    const onMouseUp = () => {
      dragRef.current = null
      lastDragIndexRef.current = null
    }

    window.addEventListener("mousemove", onMouseMove)
    window.addEventListener("mouseup", onMouseUp)
    return () => {
      window.removeEventListener("mousemove", onMouseMove)
      window.removeEventListener("mouseup", onMouseUp)
    }
  }, [hasSelection, applyRange])

  useEffect(() => {
    if (!selectionApiRef) return
    selectionApiRef.current = hasSelection
      ? { clear: selection.onClear, selectAll: selection.onSelectAll }
      : null
    return () => {
      selectionApiRef.current = null
    }
  }, [selectionApiRef, hasSelection, selection])

  /*
   * ================= RESIZE CỘT =================
   * Lần đầu bấm kéo: đo width hiện tại của mọi ô header để chuyển bảng
   * sang table-layout fixed rồi mới thay đổi. Nhờ vậy table chưa resize
   * vẫn giữ nguyên layout auto cũ.
   */
  const tableRef = useRef<HTMLTableElement>(null)
  const resizeRef = useRef<{
    key: string
    startX: number
    startWidth: number
    base: ColumnWidths
    /**
     * Hướng tính delta khi kéo. "right" = mép phải (kéo phải mở rộng).
     * Cột task sticky right-0 đặt handle ở mép TRÁI để không bị scrollbar
     * của vùng scroll che -> sign = -1 (kéo trái mới mở rộng).
     */
    sign: number
  } | null>(null)
  const widthsRef = useRef(widths)
  widthsRef.current = widths
  const headerCellKeysRef = useRef(headerCellKeys)
  headerCellKeysRef.current = headerCellKeys

  // Vùng scroll nhìn thấy được của bảng. Dùng để căn giữa empty state theo
  // chiều rộng THỰC SỰ đang hiển thị, thay vì theo table width có thể tràn.
  const scrollRef = useRef<HTMLDivElement>(null)
  const isEmptyState = pageRows.length === 0 && skeletonRows === 0
  const [emptyStateWidth, setEmptyStateWidth] = useState<number | undefined>(
    undefined,
  )
  useLayoutEffect(() => {
    if (!isEmptyState) {
      setEmptyStateWidth(undefined)
      return
    }
    const element = scrollRef.current
    if (!element) return
    const measure = () => setEmptyStateWidth(element.clientWidth)
    measure()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [isEmptyState])

  const handleResizeMouseDown = useCallback(
    (event: ReactMouseEvent, key: string, sign: 1 | -1) => {
      if (event.button !== 0) return
      event.preventDefault()
      event.stopPropagation()

      const table = tableRef.current
      if (!table) return
      const ths = Array.from(
        table.querySelectorAll<HTMLElement>("thead > tr > th"),
      )
      const keys = headerCellKeysRef.current
      const base: ColumnWidths = {}
      ths.forEach((th, index) => {
        const cellKey = keys[index]
        if (cellKey) base[cellKey] = Math.max(MIN_COLUMN_WIDTH, th.offsetWidth)
      })

      resizeRef.current = {
        key,
        startX: event.clientX,
        startWidth: base[key] ?? MIN_COLUMN_WIDTH,
        base,
        sign,
      }
      setWidths(base)
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur()
      }
    },
    [],
  )

  useEffect(() => {
    const onMouseMove = (event: MouseEvent) => {
      const resize = resizeRef.current
      if (!resize) return
      event.preventDefault()
      const next = Math.max(
        MIN_COLUMN_WIDTH,
        resize.startWidth + (event.clientX - resize.startX) * resize.sign,
      )
      setWidths((prev) => ({ ...(prev ?? resize.base), [resize.key]: next }))
    }
    const onMouseUp = () => {
      if (!resizeRef.current) return
      resizeRef.current = null
      writeWidths(tableId, widthsRef.current)
    }

    window.addEventListener("mousemove", onMouseMove)
    window.addEventListener("mouseup", onMouseUp)
    return () => {
      window.removeEventListener("mousemove", onMouseMove)
      window.removeEventListener("mouseup", onMouseUp)
    }
  }, [tableId])

  // Luôn giữ layout fixed và tổng min-width để cột không bị trình duyệt bóp
  // khi số cột vượt chiều rộng container; vùng scroll sẽ cuộn ngang khi cần.
  const tableStyle = {
    tableLayout: "fixed" as const,
    minWidth: tableMinWidth,
  }

  const tableCardClass = stickyLayout
    ? "flex min-h-0 flex-1 flex-col"
    : ""
  const scrollWrapperClass = stickyLayout
    ? "min-h-0 flex-1 overflow-auto"
    : "overflow-auto"
  const theadThClass = stickyLayout
    ? "sticky top-0 z-10 bg-surface"
    : ""

  const columnCount = visibleColumns.length + (hasSelection ? 1 : 0)

  return (
    <div className={cn("relative rounded-xl border border-line bg-surface shadow-card", tableCardClass)}>
      {toolbar && (
        <DataTableToolbar
          {...toolbar}
          columnMenu={
            <ColumnVisibilityMenu
              columns={orderedColumns.map((column) => ({
                key: column.key,
                header: column.header,
                hideable: isHideable(column),
                visible: !hiddenKeys.includes(column.key),
              }))}
              onToggle={toggleKey}
              onReset={resetHidden}
            />
          }
        />
      )}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div
          className="grid h-full min-w-0 transition-[grid-template-columns] duration-300 ease-out"
          style={{
            gridTemplateColumns: bulkSidebarOpen
              ? "minmax(0, 1fr) minmax(0, min(19rem, 100%))"
              : "minmax(0, 1fr) 0fr",
          }}
        >
          <div ref={scrollRef} className={cn(scrollWrapperClass, "min-w-0")}>
            <table
              ref={tableRef}
              aria-label={ariaLabel}
              style={tableStyle}
              className="w-full border-collapse text-left text-sm"
            >
          <colgroup>
            {headerCellKeys.map((key) => (
              <col key={key} style={{ width: columnWidths[key] }} />
            ))}
          </colgroup>
          <thead>
            <tr className="border-b border-line">
              {hasSelection && (
                <th className={cn("w-10 px-4 py-3", theadThClass)}>
                  <input
                    ref={headerCheckboxRef}
                    type="checkbox"
                    aria-label="Chọn tất cả"
                    checked={allPageSelected}
                    onChange={() =>
                      allPageSelected ? selection.onClear() : selection.onSelectAll()
                    }
                    className="h-4 w-4 rounded border-line accent-primary"
                  />
                </th>
              )}
              {visibleColumns.map((column) => {
                const isSorted = sort?.key === column.key
                const isProcessColumn = column.key === PROCESS_STATUS_KEY
                return (
                  <th
                    key={column.key}
                    className={cn(
                      "relative px-4 py-3 text-[11px] font-semibold tracking-wider text-faint uppercase",
                      alignClasses[column.align ?? "left"],
                      column.className,
                      theadThClass,
                      isProcessColumn &&
                        "sticky right-0 z-20 border-l border-line bg-surface",
                    )}
                  >
                    {column.sortable ? (
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 hover:text-foreground"
                        onClick={() =>
                          setSort((prev) => {
                            if (prev?.key !== column.key) {
                              return { key: column.key, direction: "asc" }
                            }
                            if (prev.direction === "asc") {
                              return { key: column.key, direction: "desc" }
                            }
                            return null
                          })
                        }
                      >
                        {column.header}
                        {isSorted ? (
                          sort.direction === "asc" ? (
                            <ArrowUp className="h-3.5 w-3.5 text-primary" />
                          ) : (
                            <ArrowDown className="h-3.5 w-3.5 text-primary" />
                          )
                        ) : (
                          <ChevronsUpDown className="h-3.5 w-3.5 text-faint" />
                        )}
                      </button>
                    ) : (
                      column.header
                    )}
                    {/*
                      Cột task dính phải (sticky right-0) nên mép phải của nó
                      nằm sát scrollbar dọc -> handle bên phải bị che và không
                      kéo được. Đặt handle ở mép TRÁI cho cột task.
                    */}
                    <span
                      role="separator"
                      aria-orientation="vertical"
                      onMouseDown={(event) =>
                        handleResizeMouseDown(
                          event,
                          column.key,
                          isProcessColumn ? -1 : 1,
                        )
                      }
                      onDoubleClick={() =>
                        setWidths((prev) => {
                          if (!prev) return prev
                          const next = { ...prev }
                          delete next[column.key]
                          writeWidths(tableId, next)
                          return next
                        })
                      }
                      title="Kéo để đổi độ rộng cột (nháy đúp để trả lại mặc định)"
                      className={cn(
                        "absolute inset-y-0 z-30 w-1.5 cursor-col-resize select-none hover:bg-primary/30",
                        isProcessColumn
                          ? "left-0 -ml-px"
                          : "right-0 -mr-px",
                      )}
                    />
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {isEmptyState && (
              <tr>
                <td colSpan={columnCount} className="p-0">
                  <div
                    className="sticky left-0 flex items-center justify-center px-4 py-16 text-sm text-muted"
                    style={
                      emptyStateWidth ? { width: emptyStateWidth } : undefined
                    }
                  >
                    {emptyMessage}
                  </div>
                </td>
              </tr>
            )}
            {pageRows.map((row) => {
              const key = rowKey(row)
              const checked = selectedKeySet.has(key)
              return (
                <tr
                  key={key}
                  data-row-key={key}
                  aria-selected={checked}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn(
                    "group border-b border-line/70 transition-colors last:border-0",
                    onRowClick && "cursor-pointer",
                    checked ? "bg-primary-soft" : "hover:bg-app",
                  )}
                >
                  {hasSelection && (
                    <td className="w-10 px-4 py-3">
                      <input
                        type="checkbox"
                        aria-label={`Chọn dòng ${key}`}
                        checked={checked}
                        onMouseDown={(event) =>
                          handleCheckboxMouseDown(event, key)
                        }
                        onClick={(event) => event.stopPropagation()}
                        onChange={() => selection.onToggleKey(key)}
                        className="h-4 w-4 rounded border-line accent-primary"
                      />
                    </td>
                  )}
                  {visibleColumns.map((column) => {
                    const isProcessColumn = column.key === PROCESS_STATUS_KEY
                    return (
                      <td
                        key={column.key}
                        className={cn(
                          "px-4 py-3 align-middle",
                          alignClasses[column.align ?? "left"],
                          column.className,
                          isProcessColumn &&
                            cn(
                              "sticky right-0 z-[1] border-l border-line",
                              checked
                                ? "bg-primary-soft"
                                : "bg-surface group-hover:bg-app",
                            ),
                        )}
                      >
                        {column.render ? column.render(row) : key}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
            {skeletonRows > 0 &&
              Array.from({ length: skeletonRows }).map((_, index) => (
                <tr
                  key={`skeleton-${index}`}
                  aria-hidden="true"
                  className="border-b border-line/70 last:border-0"
                >
                  {hasSelection && (
                    <td className="w-10 px-4 py-3">
                      <div className="h-4 w-4 animate-pulse rounded bg-line/70" />
                    </td>
                  )}
                  {visibleColumns.map((column, columnIndex) => (
                    <td
                      key={column.key}
                      className={cn(
                        "px-4 py-3 align-middle",
                        column.key === PROCESS_STATUS_KEY &&
                          "sticky right-0 z-[1] border-l border-line bg-surface",
                      )}
                    >
                      <div
                        className={cn(
                          "h-3 animate-pulse rounded bg-line/70",
                          columnIndex === 0 ? "w-2/3" : "w-1/2",
                        )}
                      />
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
        </div>

        {hasBulkActions && (
          <>
            <button
              type="button"
              aria-expanded={bulkSidebarOpen}
              aria-controls={`${tableId ?? "data-table"}-bulk-sidebar`}
              aria-label={bulkSidebarOpen ? "Ẩn thanh bên thao tác" : "Hiện thanh bên thao tác"}
              onClick={() => setBulkSidebarOpen((value) => !value)}
              style={{
                right: bulkSidebarOpen ? "min(19rem, 100%)" : "0.75rem",
              }}
              className={cn(
                "absolute top-3 z-30 flex h-9 w-9 items-center justify-center rounded-xl border bg-surface shadow-card transition-[right,colors,transform,box-shadow] duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                bulkSidebarOpen
                  ? "border-primary bg-primary-soft text-primary shadow-pop"
                  : "border-line text-muted hover:-translate-x-0.5 hover:border-primary/50 hover:text-primary active:translate-x-0",
              )}
            >
              <PanelRight className="h-4 w-4" />
            </button>
            <aside
              id={`${tableId ?? "data-table"}-bulk-sidebar`}
              aria-label="Thanh bên thao tác"
              className={cn(
                "col-start-2 row-start-1 min-w-0 flex min-h-0 w-full flex-col gap-3 overflow-y-auto overflow-x-hidden border-l border-line bg-app/95 p-4 shadow-pop backdrop-blur-sm transition-[transform,opacity] duration-300 ease-out",
                bulkSidebarOpen
                  ? "translate-x-0 opacity-100"
                  : "pointer-events-none translate-x-full opacity-0",
              )}
            >
              {localActions && localActions.length > 0 && (
                <BulkActionMenu
                  actions={localActions}
                  selectedRows={selection?.selectedKeys
                    ? pageRows.filter((row) => selectedKeySet.has(rowKey(row)))
                    : []}
                  label="Thao tác"
                  disabled={false}
                  open={localActionsOpen}
                  onToggle={() => setLocalActionsOpen((value) => !value)}
                  context={bulkContext}
                />
              )}
              {apiActions && apiActions.length > 0 && (
                <BulkActionMenu
                  actions={apiActions}
                  selectedRows={selection?.selectedKeys
                    ? pageRows.filter((row) => selectedKeySet.has(rowKey(row)))
                    : []}
                  label="API"
                  open={apiActionsOpen}
                  onToggle={() => setApiActionsOpen((value) => !value)}
                  context={bulkContext}
                />
              )}
            </aside>
          </>
        )}
      </div>
      </div>

      {showFooter && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            {hasSelection && (
              <SelectedCounter
                selected={selection.selectedKeys.length}
                total={rows.length}
              />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {runConfig && <TableRunConfigFields {...runConfig} />}
          </div>
        </div>
      )}

      {showPagination && sortedRows.length > 0 && (
        <Pagination
          page={currentPage}
          totalPages={totalPages}
          totalItems={sortedRows.length}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      )}

      {loading && (
        <div
          role="status"
          aria-live="polite"
          className="absolute inset-0 flex items-center justify-center rounded-xl bg-surface/70 backdrop-blur-[1px]"
        >
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      )}
    </div>
  )
}
