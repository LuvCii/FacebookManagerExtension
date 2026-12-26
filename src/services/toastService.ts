export interface ToastItem {
  id: number
  message: string
}

type ToastListener = (toasts: ToastItem[]) => void

let toasts: ToastItem[] = []
const listeners = new Set<ToastListener>()
let nextId = 1

function notify() {
  for (const listener of listeners) listener(toasts)
}

export function getToasts(): ToastItem[] {
  return toasts
}

export function dismissToast(id: number): void {
  toasts = toasts.filter((toast) => toast.id !== id)
  notify()
}

export function showToast(message: string, duration = 3500): void {
  const item: ToastItem = { id: nextId, message }
  nextId += 1
  toasts = [...toasts, item]
  notify()
  window.setTimeout(() => dismissToast(item.id), duration)
}

export function subscribeToasts(listener: ToastListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
