import { findBusinessById } from "../services/businessStore"
import { findPageById, getPagesSnapshot } from "../services/pageStore"
import type { AdAccount, Business, FacebookPage, ManagedUser, Partner } from "../types"

export function getPageById(pageId: string): FacebookPage | undefined {
  return findPageById(pageId)
}

export function getBusinessById(businessId: string): Business | undefined {
  return findBusinessById(businessId)
}

export function getPagesByBusiness(businessId: string): FacebookPage[] {
  return getPagesSnapshot().filter((page) => page.business?.id === businessId)
}

export function getAdAccountsByBusiness(_businessId: string): AdAccount[] {
  return []
}

export function getBusinessNameById(businessId: string): string {
  return findBusinessById(businessId)?.name ?? businessId
}

export function getUsersByBusiness(_businessId: string): ManagedUser[] {
  return []
}

export function getPartnersByBusiness(_businessId: string): Partner[] {
  return []
}
