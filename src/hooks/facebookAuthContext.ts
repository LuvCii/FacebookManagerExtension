import { createContext, useContext } from "react"
import type { FacebookUserInfo } from "../api/loadFacebookUserInit/getInforFacebookUser"

export type FacebookAuthStatus =
  | "loading"
  | "authenticated"
  | "unauthenticated"
  | "error"

export interface FacebookAuthState {
  status: FacebookAuthStatus
  user: FacebookUserInfo | null
  error: string | null
}

export interface FacebookAuthContextValue extends FacebookAuthState {
  retry: () => void
}

export const FacebookAuthContext =
  createContext<FacebookAuthContextValue | null>(null)

export function useFacebookAuth(): FacebookAuthContextValue {
  const context = useContext(FacebookAuthContext)
  if (!context) {
    throw new Error(
      "useFacebookAuth phải được dùng bên trong FacebookAuthProvider",
    )
  }
  return context
}
