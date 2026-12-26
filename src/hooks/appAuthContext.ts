import { createContext, useContext } from "react"
import type { Session, User } from "@supabase/supabase-js"

export type AppAuthStatus = "loading" | "authenticated" | "unauthenticated"

export interface AppAuthState {
  status: AppAuthStatus
  session: Session | null
  user: User | null
}

export interface AppAuthContextValue extends AppAuthState {
  signIn: (username: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

export const AppAuthContext = createContext<AppAuthContextValue | null>(null)

export function useAppAuth(): AppAuthContextValue {
  const context = useContext(AppAuthContext)
  if (!context) {
    throw new Error("useAppAuth phải được dùng bên trong AppAuthProvider")
  }
  return context
}
