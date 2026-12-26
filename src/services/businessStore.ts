import { getBusinessUser } from "../api/businesses/getBusinessUser"
import type { Business, TaskState } from "../types"

type BusinessStoreListener = () => void

let businesses: Business[] = []
let loading = false
let error: string | null = null
let generation = 0

const listeners = new Set<BusinessStoreListener>()

function emit(): void {
  for (const listener of listeners) {
    listener()
  }
}

function isAbortError(value: unknown): boolean {
  return value instanceof DOMException && value.name === "AbortError"
}

export function getBusinessesSnapshot(): Business[] {
  return businesses
}

export function isBusinessesLoading(): boolean {
  return loading
}

export function getBusinessesError(): string | null {
  return error
}

export function findBusinessById(
  businessId: string,
): Business | undefined {
  return businesses.find(
    (business) => business.id === businessId,
  )
}

function appendBusinesses(
  batch: Business[],
): void {
  if (batch.length === 0) {
    return
  }

  const merged = new Map(
    businesses.map((business) => [
      business.id,
      business,
    ]),
  )

  for (const business of batch) {
    merged.set(business.id, business)
  }

  businesses = Array.from(merged.values())

  emit()
}

/**
 * Load toàn bộ Business từ Facebook.
 *
 * `limit` KHÔNG phải tổng số Business.
 * Nó là số Business Facebook trả về trong MỖI request.
 *
 * Ví dụ:
 * limit = 25
 *
 * Request 1 -> 25
 * Request 2 -> 25
 * Request 3 -> 25
 * ...
 * Request cuối -> phần dữ liệu còn lại
 *
 * Store sẽ giữ toàn bộ dữ liệu nhận được.
 */
export async function loadBusinesses(
  limit = 100,
  signal?: AbortSignal,
): Promise<void> {
  const current = ++generation

  loading = true
  error = null
  businesses = []

  emit()

  try {
    await getBusinessUser(
      limit,
      signal,
      (batch: Business[]) => {
        if (current !== generation) {
          return
        }

        appendBusinesses(batch)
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
          : "Không tải được danh sách Business."
    }
  } finally {
    if (current === generation) {
      loading = false
      emit()
    }
  }
}

export function patchBusinesses(
  keys: string[],
  task: TaskState,
): void {
  if (keys.length === 0) {
    return
  }

  const targets = new Set(keys)

  businesses = businesses.map((business) =>
    targets.has(business.id)
      ? {
          ...business,
          task,
        }
      : business,
  )

  emit()
}

export function removeBusinesses(
  keys: string[],
): void {
  if (keys.length === 0) {
    return
  }

  const targets = new Set(keys)

  const next = businesses.filter(
    (business) => !targets.has(business.id),
  )

  if (next.length !== businesses.length) {
    businesses = next
    emit()
  }
}

export function subscribeBusinesses(
  listener: BusinessStoreListener,
): () => void {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}