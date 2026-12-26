import { useCallback, useEffect, useState } from "react"
import {
  getLoadingState,
  hideLoading,
  showLoading,
  subscribeLoading,
  type LoadingState,
} from "../services/loadingService"

export function useLoading() {
  const [state, setState] = useState<LoadingState>(getLoadingState)

  useEffect(() => subscribeLoading(setState), [])

  const show = useCallback((message?: string) => showLoading(message), [])
  const hide = useCallback(() => hideLoading(), [])

  const run = useCallback(
    async <T,>(message: string | undefined, task: () => Promise<T>): Promise<T> => {
      showLoading(message)
      try {
        return await task()
      } finally {
        hideLoading()
      }
    },
    [],
  )

  return { loading: state.visible, message: state.message, show, hide, run }
}
