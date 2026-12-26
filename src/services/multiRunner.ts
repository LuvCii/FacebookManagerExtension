import type { MultiRunItem, TableRunConfig } from "../types"
import { abortableDelay } from "./loadingService"
import { sanitizeRunConfig } from "./tableRunConfig"

export interface RunMultiResult {
  processed: number
  total: number
  aborted: boolean
}

/**
 * Shared, cancellable runner for the multi-thread tables. Processes the given
 * items with a bounded number of parallel workers ("luồng"), waiting `delay` ms
 * between each worker's items. There is no real API yet: the per-item work is a
 * mock delay, so this stays the single seam where a real API call is wired later.
 *
 * Stop = abort the returned controller's signal. Aborting does not reject the
 * promise; it resolves with `aborted: true` and whatever was processed so far.
 */
export function runMultiThreadProcess(
  items: MultiRunItem[],
  config: Partial<TableRunConfig> | null | undefined,
  signal: AbortSignal,
): { promise: Promise<RunMultiResult>; controller: AbortController } {
  const controller = new AbortController()
  const onAbort = () => controller.abort()
  if (signal.aborted) controller.abort()
  else signal.addEventListener("abort", onAbort, { once: true })

  const { threads, delay } = sanitizeRunConfig(config)

  const promise = (async (): Promise<RunMultiResult> => {
    const queue = [...items]
    let processed = 0

    const worker = async (): Promise<void> => {
      while (queue.length > 0 && !controller.signal.aborted) {
        const item = queue.shift()
        if (!item) break
        try {
          // Mock per-item work. Replace with a real API call later; pass
          // controller.signal through so the request is cancelled on Stop.
          await abortableDelay(delay, controller.signal)
          processed += 1
        } catch (error) {
          if ((error as DOMException)?.name === "AbortError") break
          throw error
        }
      }
    }

    const workerCount = Math.max(1, Math.min(threads, items.length))
    await Promise.all(Array.from({ length: workerCount }, () => worker()))
    signal.removeEventListener("abort", onAbort)
    return { processed, total: items.length, aborted: controller.signal.aborted }
  })()

  return { promise, controller }
}
