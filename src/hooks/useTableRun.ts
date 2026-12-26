import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { showLoading, hideLoading } from "../services/loadingService"
import { runMultiThreadProcess } from "../services/multiRunner"
import { showToast } from "../services/toastService"
import {
  toDraft,
  validateRunConfig,
  type TableRunConfigDraft,
} from "../services/tableRunConfig"
import {
  DEFAULT_TABLE_RUN_CONFIG,
  type MultiRunItem,
  type TableRunConfig,
} from "../types"

interface UseTableRunOptions {
  /** Called with the sanitized config when the user presses Start. Return the
   *  items to process (from the current selection). */
  onRun: (config: TableRunConfig) => MultiRunItem[]
  /** Noun used in toasts, e.g. "luồng Facebook". */
  noun?: string
  /** Loading overlay label while running. */
  runningLabel?: string
}

export function useTableRun({
  onRun,
  noun = "mục",
  runningLabel = "Đang xử lý...",
}: UseTableRunOptions) {
  const [draft, setDraft] = useState<TableRunConfigDraft>(() =>
    toDraft(DEFAULT_TABLE_RUN_CONFIG),
  )
  const [errors, setErrors] = useState<
    Partial<Record<keyof TableRunConfigDraft, string>>
  >({})
  const [running, setRunning] = useState(false)

  const stopRef = useRef<(() => void) | null>(null)
  const onRunRef = useRef(onRun)
  onRunRef.current = onRun

  useEffect(() => {
    return () => {
      stopRef.current?.()
    }
  }, [])

  const start = useCallback(() => {
    const { config, errors: nextErrors } = validateRunConfig(draft)
    setErrors(nextErrors)
    if (!config) {
      showToast("Vui lòng kiểm tra lại Limit / Luồng / Delay")
      return
    }
    const items = onRunRef.current(config)
    if (items.length === 0) return

    const controller = new AbortController()
    stopRef.current = () => controller.abort()
    setRunning(true)
    showLoading(runningLabel)

    const { promise } = runMultiThreadProcess(items, config, controller.signal)
    void promise
      .then((result) => {
        showToast(
          result.aborted
            ? `Đã dừng: xử lý ${result.processed}/${result.total} ${noun}`
            : `Đã xử lý ${result.processed}/${result.total} ${noun}`,
        )
      })
      .catch(() => showToast("Có lỗi khi xử lý"))
      .finally(() => {
        hideLoading()
        setRunning(false)
        stopRef.current = null
      })
  }, [draft, noun, runningLabel])

  const stop = useCallback(() => {
    stopRef.current?.()
  }, [])

  const runConfig = useMemo<TableRunConfig | null>(() => {
    const { config } = validateRunConfig(draft)
    return config
  }, [draft])

  return {
    draft,
    setDraft,
    errors,
    running,
    start,
    stop,
    runConfig,
  }
}
