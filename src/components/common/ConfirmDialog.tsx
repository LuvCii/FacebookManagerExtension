import { AlertTriangle } from "lucide-react"
import { useEffect, useState } from "react"
import { cn } from "../../lib/cn"
import {
  getConfirmRequest,
  resolveConfirm,
  subscribeConfirm,
  type ConfirmRequest,
} from "../../services/confirmService"
import { Button } from "../ui/Button"

export function ConfirmDialog() {
  const [request, setRequest] = useState<ConfirmRequest | null>(getConfirmRequest)

  useEffect(() => subscribeConfirm(setRequest), [])

  useEffect(() => {
    if (!request) return
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") resolveConfirm(false)
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [request])

  if (!request) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={request.title}
      className="fixed inset-0 z-100 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) resolveConfirm(false)
      }}
    >
      <div className="w-full max-w-sm rounded-xl border border-line bg-surface p-5 shadow-pop">
        <div className="flex items-start gap-3">
          {request.danger && (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-danger-soft text-danger">
              <AlertTriangle className="h-4.5 w-4.5" />
            </span>
          )}
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-foreground">
              {request.title}
            </h2>
            <p className="mt-1 text-sm text-muted">{request.message}</p>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => resolveConfirm(false)}>
            {request.cancelText}
          </Button>
          <Button
            variant={request.danger ? "danger" : "primary"}
            autoFocus
            onClick={() => resolveConfirm(true)}
            className={cn(!request.danger && "bg-primary")}
          >
            {request.confirmText}
          </Button>
        </div>
      </div>
    </div>
  )
}
