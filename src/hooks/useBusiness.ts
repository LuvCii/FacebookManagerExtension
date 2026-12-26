import { useEffect, useState } from "react"
import {
  findBusinessById,
  getBusinessesError,
  getBusinessesSnapshot,
  isBusinessesLoading,
  subscribeBusinesses,
} from "../services/businessStore"
import type { Business } from "../types"

export interface BusinessesStoreState {
  businesses: Business[]
  loading: boolean
  error: string | null
}

function readState(): BusinessesStoreState {
  return {
    businesses: getBusinessesSnapshot(),
    loading: isBusinessesLoading(),
    error: getBusinessesError(),
  }
}

/**
 * Đăng ký theo dõi businessStore.
 * Dữ liệu sống ở store dùng chung nên vẫn còn khi chuyển route
 * và dùng lại được ở Businesses overview/detail.
 */
export function useBusinessesStore(): BusinessesStoreState {
  const [state, setState] = useState<BusinessesStoreState>(readState)

  useEffect(
    () => subscribeBusinesses(() => setState(readState())),
    [],
  )

  return state
}

export function useBusiness(
  businessId?: string,
): Business | undefined {
  useBusinessesStore()

  return businessId
    ? findBusinessById(businessId)
    : undefined
}