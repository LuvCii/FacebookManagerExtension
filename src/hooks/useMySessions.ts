import { useCallback, useEffect, useRef, useState } from "react"
import {
  listMySessions,
  type MySession,
  type MySessionsSummary,
} from "../services/sessionService"

/**
 * useMySessions — tải danh sách PHIÊN ĐĂNG NHẬP của chính user (BƯỚC 7D).
 *
 * Dữ liệu đến TỪ Edge Function `list-my-sessions`, không phải query trực tiếp
 * bảng `sessions` (RLS không cho client quyền đó).
 *
 * Mirror pattern của AppLicenseProvider / FacebookAuthProvider: có `runIdRef`
 * để tránh race khi reload liên tiếp — chỉ kết quả của lần chạy mới nhất được
 * ghi vào state.
 */

export type MySessionsStatus = "loading" | "ready" | "error"

const EMPTY_SUMMARY: MySessionsSummary = {
  total_sessions: 0,
  active_sessions: 0,
  device_count: 0,
  active_device_count: 0,
}

export interface MySessionsState {
  status: MySessionsStatus
  sessions: MySession[]
  summary: MySessionsSummary
  /** Mã lỗi khi status = "error" (network_error / unauthenticated / ...). */
  code: string | null
  message: string | null
  reload: () => void
}

export function useMySessions(): MySessionsState {
  const [status, setStatus] = useState<MySessionsStatus>("loading")
  const [sessions, setSessions] = useState<MySession[]>([])
  const [summary, setSummary] = useState<MySessionsSummary>(EMPTY_SUMMARY)
  const [code, setCode] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const runIdRef = useRef(0)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    const runId = ++runIdRef.current
    let cancelled = false

    setStatus("loading")

    void listMySessions()
      .then((result) => {
        // Bỏ qua kết quả của lần chạy cũ nếu đã có lần mới hơn (reload).
        if (cancelled || runIdRef.current !== runId) return

        if (result.ok) {
          setStatus("ready")
          setSessions(result.sessions)
          setSummary(result.summary)
          setCode(null)
          setMessage(null)
          return
        }

        setStatus("error")
        setSessions([])
        setSummary(EMPTY_SUMMARY)
        setCode(result.code)
        setMessage(result.message)
      })
      .catch(() => {
        if (cancelled || runIdRef.current !== runId) return
        setStatus("error")
        setSessions([])
        setSummary(EMPTY_SUMMARY)
        setCode("unexpected_error")
        setMessage("Không thể tải danh sách phiên đăng nhập. Vui lòng thử lại.")
      })

    return () => {
      cancelled = true
    }
  }, [reloadToken])

  const reload = useCallback(() => setReloadToken((n) => n + 1), [])

  return { status, sessions, summary, code, message, reload }
}
