import { Loader2 } from "lucide-react"
import { useEffect, useState } from "react"
import {
  getLoadingState,
  subscribeLoading,
  type LoadingState,
} from "../../services/loadingService"

export function GlobalLoadingOverlay() {
  const [loading, setLoading] = useState<LoadingState>(getLoadingState)

  useEffect(() => subscribeLoading(setLoading), [])

  if (!loading.visible) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-100 flex items-center justify-center bg-black/40 backdrop-blur-sm"
    >
      <div className="flex min-w-56 flex-col items-center gap-3 rounded-xl border border-line bg-surface px-6 py-5 shadow-pop">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
        {loading.message && (
          <span className="text-sm text-muted">{loading.message}</span>
        )}
      </div>
    </div>
  )
}
