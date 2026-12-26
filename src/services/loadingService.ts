type LoadingListener = (state: LoadingState) => void

export interface LoadingState {
  visible: boolean
  message?: string
}

let state: LoadingState = { visible: false }
const listeners = new Set<LoadingListener>()

function setState(next: LoadingState) {
  state = next
  for (const listener of listeners) listener(next)
}

export function showLoading(message?: string): void {
  setState({ visible: true, message })
}

export function hideLoading(): void {
  setState({ visible: false })
}

export function getLoadingState(): LoadingState {
  return state
}

export function subscribeLoading(listener: LoadingListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

export function abortableDelay(
  ms: number,
  signal?: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"))
      return
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener("abort", onAbort)
      resolve()
    }, ms)
    function onAbort() {
      window.clearTimeout(timer)
      reject(new DOMException("Aborted", "AbortError"))
    }
    signal?.addEventListener("abort", onAbort, { once: true })
  })
}
