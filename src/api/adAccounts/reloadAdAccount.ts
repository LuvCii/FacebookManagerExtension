import type { ApiResponse } from "../types"

export interface ReloadAdAccountData {
  adAccountId: string
}

function abortableDelay(ms: number, signal?: AbortSignal): Promise<void> {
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

export async function reloadAdAccount(
  adAccountId: string,
  signal?: AbortSignal,
): Promise<ApiResponse<ReloadAdAccountData>> {
  await abortableDelay(500, signal)
  return {
    success: true,
    message: "Đã hoàn thành",
    data: { adAccountId },
  }
}
