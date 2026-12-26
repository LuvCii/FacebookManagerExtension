import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import {
  checkFacebookLogin,
} from "../api/loadFacebookUserInit/facebookSession"
import {
  getInforFacebookUser,
  type FacebookUserInfo,
} from "../api/loadFacebookUserInit/getInforFacebookUser"
import {
  FacebookAuthContext,
  type FacebookAuthState,
} from "./facebookAuthContext"

const INITIAL_STATE: FacebookAuthState = {
  status: "loading",
  user: null,
  error: null,
}

export function FacebookAuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<FacebookAuthState>(INITIAL_STATE)
  const runIdRef = useRef(0)

  const bootstrap = useCallback(async () => {
    const runId = ++runIdRef.current
    setState({ status: "loading", user: null, error: null })

    let user: FacebookUserInfo
    try {
      const session = await checkFacebookLogin()

      if (!session.loggedIn) {
        if (runIdRef.current !== runId) return
        setState({
          status: "unauthenticated",
          user: null,
          error: null,
        })
        return
      }

      user = await getInforFacebookUser()
    } catch (error) {
      if (runIdRef.current !== runId) return
      setState({
        status: "error",
        user: null,
        error:
          error instanceof Error
            ? error.message
            : "Đã xảy ra lỗi khi kiểm tra phiên Facebook.",
      })
      return
    }

    if (runIdRef.current !== runId) return
    if (!user.id || !user.name) {
      setState({
        status: "error",
        user: null,
        error: "Dữ liệu Facebook User không hợp lệ.",
      })
      return
    }

    setState({ status: "authenticated", user, error: null })
  }, [])

  useEffect(() => {
    void bootstrap()
  }, [bootstrap])

  const retry = useCallback(() => {
    void bootstrap()
  }, [bootstrap])

  const value = useMemo(
    () => ({ ...state, retry }),
    [state, retry],
  )

  return (
    <FacebookAuthContext.Provider value={value}>
      {children}
    </FacebookAuthContext.Provider>
  )
}
