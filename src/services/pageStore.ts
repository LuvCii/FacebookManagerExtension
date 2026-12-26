import { getPageUser } from "../api/pages/getPageUser"
import type { FacebookPage, TaskState } from "../types"

type PageStoreListener = () => void

let pages: FacebookPage[] = []
let loading = false
let error: string | null = null
let generation = 0

const listeners = new Set<PageStoreListener>()

function emit(): void {
  for (const listener of listeners) {
    listener()
  }
}

function isAbortError(value: unknown): boolean {
  return value instanceof DOMException && value.name === "AbortError"
}

export function getPagesSnapshot(): FacebookPage[] {
  return pages
}

export function isPagesLoading(): boolean {
  return loading
}

export function getPagesError(): string | null {
  return error
}

export function findPageById(
  pageId: string,
): FacebookPage | undefined {
  return pages.find((page) => page.id === pageId)
}

/**
 * Thêm một batch Page vào store.
 *
 * Không giới hạn tổng số Page.
 * Mỗi batch có bao nhiêu phần tử phụ thuộc vào `limit`
 * của request Facebook.
 */
function appendPages(
  batch: FacebookPage[],
): void {
  if (batch.length === 0) {
    return
  }

  const merged = new Map(
    pages.map((page) => [
      page.id,
      page,
    ]),
  )

  for (const page of batch) {
    merged.set(page.id, page)
  }

  pages = Array.from(merged.values())

  emit()
}

/**
 * Tải TOÀN BỘ Page từ Facebook Graph API.
 *
 * `limit` chỉ là số lượng Page trong MỖI REQUEST.
 *
 * Ví dụ:
 *
 * limit = 10
 *
 * Request 1 → 10 Page
 *       ↓
 * paging.next
 *       ↓
 * Request 2 → 10 Page
 *       ↓
 * paging.next
 *       ↓
 * Request 3 → 10 Page
 *       ↓
 * ...
 *       ↓
 * hết paging.next
 *
 * Store sẽ giữ toàn bộ Page đã nhận được.
 *
 * Vì vậy:
 *
 * 122 Page + limit 10 → table có 122 Page
 * 122 Page + limit 25 → table có 122 Page
 * 122 Page + limit 100 → table có 122 Page
 *
 * `limit` KHÔNG phải tổng số Page cần lấy.
 */
export async function loadPages(
  limit = 100,
  signal?: AbortSignal,
): Promise<void> {
  const current = ++generation

  loading = true
  error = null

  // Khi bắt đầu một lần Load mới thì xóa dữ liệu cũ.
  pages = []

  emit()

  try {
    await getPageUser(
      limit,
      signal,
      (batch: FacebookPage[]) => {
        // Nếu đã có một lần load mới hơn,
        // bỏ qua dữ liệu của request cũ.
        if (current !== generation) {
          return
        }

        appendPages(batch)
      },
    )
  } catch (cause) {
    if (current !== generation) {
      return
    }

    if (!isAbortError(cause)) {
      error =
        cause instanceof Error
          ? cause.message
          : "Không tải được danh sách Page."
    }
  } finally {
    if (current === generation) {
      loading = false
      emit()
    }
  }
}


export function updatePage(
  page: FacebookPage,
): void {
  pages = pages.map((item) =>
    item.id === page.id
      ? {
          ...item,
          ...page,
          task: item.task,
        }
      : item,
  )

  emit()
}


/**
 * Cập nhật trạng thái task cho các Page được chọn.
 */
export function patchPages(
  keys: string[],
  task: TaskState,
): void {
  if (keys.length === 0) {
    return
  }

  const targets = new Set(keys)

  pages = pages.map((page) =>
    targets.has(page.id)
      ? {
          ...page,
          task,
        }
      : page,
  )

  emit()
}

/**
 * Xóa các Page được chọn khỏi store.
 */
export function removePages(
  keys: string[],
): void {
  if (keys.length === 0) {
    return
  }

  const targets = new Set(keys)

  const next = pages.filter(
    (page) => !targets.has(page.id),
  )

  if (next.length !== pages.length) {
    pages = next
    emit()
  }
}

/**
 * Đăng ký listener để React cập nhật khi store thay đổi.
 */
export function subscribePages(
  listener: PageStoreListener,
): () => void {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}