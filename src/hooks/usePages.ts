import { useEffect, useState } from "react"
import {
  findPageById,
  getPagesError,
  getPagesSnapshot,
  isPagesLoading,
  subscribePages,
} from "../services/pageStore"
import type { FacebookPage } from "../types"

export interface PagesStoreState {
  pages: FacebookPage[]
  loading: boolean
  error: string | null
}

function readState(): PagesStoreState {
  return {
    pages: getPagesSnapshot(),
    loading: isPagesLoading(),
    error: getPagesError(),
  }
}

/**
 * Đăng ký theo dõi pageStore. Dữ liệu sống ở store dùng chung nên vẫn còn
 * khi chuyển route và dùng lại được ở Pages overview/detail.
 */
export function usePagesStore(): PagesStoreState {
  const [state, setState] = useState<PagesStoreState>(readState)

  useEffect(() => subscribePages(() => setState(readState())), [])

  return state
}

export function usePage(pageId?: string): FacebookPage | undefined {
  usePagesStore()
  return pageId ? findPageById(pageId) : undefined
}
