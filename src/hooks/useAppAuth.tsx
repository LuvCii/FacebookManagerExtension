import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import type { Session } from "@supabase/supabase-js"
import {
  AppAuthContext,
  type AppAuthState,
} from "./appAuthContext"
import * as authService from "../services/authService"

const INITIAL_STATE: AppAuthState = {
  status: "loading",
  session: null,
  user: null,
}

function fromSession(session: Session | null): AppAuthState {
  if (!session) {
    return { status: "unauthenticated", session: null, user: null }
  }
  return { status: "authenticated", session, user: session.user }
}

export function AppAuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppAuthState>(INITIAL_STATE)

  useEffect(() => {
    let active = true

    // Restore session thật từ storage khi mở/refresh Extension. Không dựa vào
    // một biến React state để suy ra "đã đăng nhập".
    void authService
      .getSession()
      .then((session) => {
        if (active) setState(fromSession(session))
      })
      .catch(() => {
        if (active) setState(fromSession(null))
      })

    // Cập nhật theo sự kiện auth thực tế: đăng nhập, đăng xuất, refresh token,
    // session hết hạn.
    const unsubscribe = authService.onAuthStateChange((session) => {
      setState(fromSession(session))
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  const signIn = useCallback(async (username: string, password: string) => {
    await authService.signIn(username, password)
  }, [])

  const signOut = useCallback(async () => {
    await authService.signOut()
  }, [])

  const value = useMemo(
    () => ({ ...state, signIn, signOut }),
    [state, signIn, signOut],
  )

  return (
    <AppAuthContext.Provider value={value}>
      {children}
    </AppAuthContext.Provider>
  )
}
