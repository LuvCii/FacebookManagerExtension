import { X } from "lucide-react"
import { useEffect, useState } from "react"
import {
  dismissToast,
  getToasts,
  subscribeToasts,
  type ToastItem,
} from "../../services/toastService"

export function ToastViewport() {
  const [toasts, setToasts] = useState<ToastItem[]>(getToasts)

  useEffect(() => subscribeToasts(setToasts), [])

  if (toasts.length === 0) return null

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-4 z-110 flex w-full max-w-sm flex-col gap-2"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-start justify-between gap-3 rounded-lg border border-line bg-surface px-4 py-3 text-sm text-foreground shadow-pop"
        >
          <span>{toast.message}</span>
          <button
            type="button"
            aria-label="Đóng thông báo"
            onClick={() => dismissToast(toast.id)}
            className="shrink-0 text-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  )
}
