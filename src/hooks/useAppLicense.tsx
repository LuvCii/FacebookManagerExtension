import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import {
  AppLicenseContext,
  type AppLicenseState,
} from "./appLicenseContext"
import { OPERATIONAL_CODES, verifyLicense } from "../services/licenseService"

/**
 * AppLicenseProvider — chạy verify-license (Edge Function) khi user đã đăng nhập.
 *
 * Provider này được mount BÊN TRONG AppAuthGate, nên chỉ chạy khi đã có session
 * Supabase. Nó KHÔNG đọc database; chỉ nhận kết quả đã được server kiểm tra.
 *
 * Mirror pattern của FacebookAuthProvider: có runIdRef để tránh race khi retry
 * liên tiếp (chỉ lần chạy mới nhất được ghi state).
 */

const INITIAL_STATE: AppLicenseState = {
  status: "loading",
  license: null,
  code: null,
  message: null,
}

export function AppLicenseProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppLicenseState>(INITIAL_STATE)
  const runIdRef = useRef(0)

  const run = useCallback(async () => {
    const runId = ++runIdRef.current
    setState(INITIAL_STATE)

    // verifyLicense() không throw; .catch chỉ để phòng hờ sự cố ngoài ý muốn.
    const decision = await verifyLicense().catch(() => null)

    // Bỏ qua kết quả của lần chạy cũ nếu đã có lần mới hơn (retry).
    if (runIdRef.current !== runId) return

    if (!decision) {
      setState({
        status: "error",
        license: null,
        code: "verify_failed",
        message: "Không thể xác minh license. Vui lòng thử lại.",
      })
      return
    }

    if (decision.valid) {
      setState({
        status: "valid",
        license: {
          username: decision.username,
          plan: decision.plan,
          expires_at: decision.expires_at,
          session_mode: decision.session_mode,
          max_devices: decision.max_devices,
          max_browsers_per_device: decision.max_browsers_per_device,
          active_machine_count: decision.active_machine_count,
          active_browser_installation_count: decision.active_browser_installation_count,
          // `role` chỉ phục vụ UX (badge "Admin" ở Header/Settings, ẩn/hiện menu).
          // KHÔNG phải ranh giới bảo mật — quyền admin thật do requireAdmin()
          // server-side quyết định. Optional: verify-license bản cũ không trả
          // field này, khi đó undefined và useCurrentUser suy ra "user".
          role: decision.role,
        },
        code: null,
        message: null,
      })
      return
    }

    setState({
      status: OPERATIONAL_CODES.has(decision.code) ? "error" : "invalid",
      license: null,
      code: decision.code,
      message: decision.message,
    })
  }, [])

  useEffect(() => {
    void run()
  }, [run])

  const retry = useCallback(() => {
    void run()
  }, [run])

  const value = useMemo(() => ({ ...state, retry }), [state, retry])

  return (
    <AppLicenseContext.Provider value={value}>
      {children}
    </AppLicenseContext.Provider>
  )
}
