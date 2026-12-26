import { supabase } from "../lib/supabase"

/**
 * Session service phía client (BƯỚC 7D).
 *
 * CHỈ gọi Edge Function `list-my-sessions`. KHÔNG đọc trực tiếp bảng
 * `sessions`/`devices` — RLS của project cố tình không cấp quyền đó cho client,
 * và việc đọc thẳng từ frontend sẽ là một workaround bị cấm.
 *
 * Identity do SERVER lấy từ JWT của phiên Supabase hiện tại: `functions.invoke`
 * tự gắn header Authorization (token thật) + apikey. Client KHÔNG gửi
 * user_id/license_id — server tự resolve profile → license.
 *
 * Response KHÔNG chứa: jti, access/refresh token, license key, ip, user_agent.
 * `is_current` là boolean do server tính bằng cách so JTI của JWT đã xác thực
 * với `sessions.jti` — JTI không bao giờ rời khỏi server.
 */

const FUNCTION_NAME = "list-my-sessions"

/**
 * Một phiên đăng nhập an toàn để hiển thị cho người dùng.
 *
 * `device_label` là label của `devices` (hiện tại client đặt "Chrome Extension").
 * Nó mô tả một browser profile / extension installation — KHÔNG phải machine
 * identity vật lý. UI phải dùng wording chính xác ("Chrome Extension"), không
 * được tuyên bố "máy tính của bạn".
 */
export interface MySession {
  id: string
  created_at: string
  last_active_at: string
  expires_at: string | null
  revoked: boolean
  device_id: string | null
  device_label: string | null
  /** `devices.installation_id` — DEVICE ID ổn định của extension installation.
   *  Khác `id` ở trên (SESSION ID, đổi theo mỗi phiên đăng nhập). */
  device_installation_id: string | null
  /** IP lúc TẠO session, do Edge Function đọc từ `X-Forwarded-For`.
   *  null với session tạo trước khi có metadata — UI hiển thị "—". */
  ip: string | null
  /** User-Agent thô lúc TẠO session. null như trên. Parse ở tầng UI. */
  user_agent: string | null
  is_current: boolean
}

export interface MySessionsSummary {
  total_sessions: number
  active_sessions: number
  device_count: number
  active_device_count: number
}

export type MySessionsResult =
  | { ok: true; sessions: MySession[]; summary: MySessionsSummary }
  | { ok: false; code: string; message: string }

interface RawSession {
  id?: unknown
  created_at?: unknown
  last_active_at?: unknown
  expires_at?: unknown
  revoked?: unknown
  device_id?: unknown
  device_label?: unknown
  device_installation_id?: unknown
  ip?: unknown
  user_agent?: unknown
  is_current?: unknown
}

function isString(value: unknown): value is string {
  return typeof value === "string"
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string"
}

/**
 * Server có thể thay đổi shape; parse thủ công để UI không bao giờ render
 * `undefined` và để một field lạ không lọt vào state.
 */
function toSession(raw: RawSession): MySession | null {
  if (
    !isString(raw.id) ||
    !isString(raw.created_at) ||
    !isString(raw.last_active_at) ||
    !isNullableString(raw.expires_at) ||
    typeof raw.revoked !== "boolean"
  ) {
    return null
  }
  return {
    id: raw.id,
    created_at: raw.created_at,
    last_active_at: raw.last_active_at,
    expires_at: raw.expires_at,
    revoked: raw.revoked,
    device_id: isNullableString(raw.device_id) ? raw.device_id : null,
    device_label: isNullableString(raw.device_label) ? raw.device_label : null,
    device_installation_id: isNullableString(raw.device_installation_id)
      ? raw.device_installation_id
      : null,
    ip: isNullableString(raw.ip) ? raw.ip : null,
    user_agent: isNullableString(raw.user_agent) ? raw.user_agent : null,
    is_current: raw.is_current === true,
  }
}

function toSummary(raw: unknown): MySessionsSummary {
  const value = (raw ?? {}) as Partial<Record<keyof MySessionsSummary, unknown>>
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0)
  return {
    total_sessions: num(value.total_sessions),
    active_sessions: num(value.active_sessions),
    device_count: num(value.device_count),
    active_device_count: num(value.active_device_count),
  }
}

/**
 * Lấy danh sách phiên đăng nhập của CHÍNH user đang đăng nhập.
 *
 * Hàm này KHÔNG throw: luôn trả về một MySessionsResult để UI phân biệt
 * "không có phiên nào" (ok + rỗng) với "chưa đọc được" (lỗi vận hành).
 *
 * KHÔNG log token/JTI/error thô.
 */
export async function listMySessions(): Promise<MySessionsResult> {
  const { data, error } = await supabase.functions.invoke(FUNCTION_NAME)

  if (error) {
    // `FunctionsHttpError.context` là Response nên đọc được `.status` để phân
    // biệt 401 (phiên Supabase hết hạn) với 5xx (lỗi server).
    const err = error as { name?: string; context?: { status?: number } } | null
    const status = err?.context?.status

    if (err?.name === "FunctionsFetchError") {
      return {
        ok: false,
        code: "network_error",
        message:
          "Không thể kết nối tới máy chủ. Vui lòng kiểm tra kết nối mạng.",
      }
    }
    if (status === 401) {
      return {
        ok: false,
        code: "unauthenticated",
        message:
          "Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.",
      }
    }
    return {
      ok: false,
      code: "server_error",
      message: "Không thể tải danh sách phiên đăng nhập. Vui lòng thử lại.",
    }
  }

  const body = data as
    | {
        success?: unknown
        code?: unknown
        message?: unknown
        sessions?: unknown
        summary?: unknown
      }
    | null

  // 200 nhưng success=false: quyết định nghiệp vụ (profile_disabled,
  // license_missing, ...). Chuyển thành thông điệp hiển thị được.
  if (!body || body.success !== true) {
    const code = isString(body?.code) ? body.code : "unexpected_response"
    return {
      ok: false,
      code,
      message: isString(body?.message)
        ? body.message
        : "Không thể tải danh sách phiên đăng nhập.",
    }
  }

  const rawSessions = Array.isArray(body.sessions)
    ? (body.sessions as RawSession[])
    : []
  const sessions = rawSessions
    .map(toSession)
    .filter((s): s is MySession => s !== null)

  return { ok: true, sessions, summary: toSummary(body.summary) }
}

// ---------------------------------------------------------------------------
// Revoke sessions (BƯỚC 7E)
// ---------------------------------------------------------------------------

const LOGOUT_FUNCTION_NAME = "logout-session"
const REVOKE_OTHERS_FUNCTION_NAME = "revoke-other-sessions"

export type SessionRevokeResult =
  | { ok: true; revoked: number }
  | { ok: false; code: string; message: string }

/**
 * Gọi một Edge Function dạng "revoke" và chuẩn hoá kết quả.
 *
 * KHÔNG throw — caller (kể cả `authService.signOut`) quyết định làm gì khi lỗi.
 * KHÔNG log token/error thô.
 */
async function invokeRevoke(
  functionName: string,
  body: Record<string, unknown>,
  fallbackMessage: string,
): Promise<SessionRevokeResult> {
  const { data, error } = await supabase.functions.invoke(functionName, { body })

  if (error) {
    const err = error as { name?: string; context?: { status?: number } } | null
    if (err?.name === "FunctionsFetchError") {
      return {
        ok: false,
        code: "network_error",
        message:
          "Không thể kết nối tới máy chủ. Vui lòng kiểm tra kết nối mạng.",
      }
    }
    if (err?.context?.status === 401) {
      return {
        ok: false,
        code: "unauthenticated",
        message:
          "Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.",
      }
    }
    return { ok: false, code: "server_error", message: fallbackMessage }
  }

  const payload = data as
    | { success?: unknown; code?: unknown; revoked?: unknown }
    | null

  if (!payload || payload.success !== true) {
    return {
      ok: false,
      code: isString(payload?.code) ? payload.code : "unexpected_response",
      message: fallbackMessage,
    }
  }

  return {
    ok: true,
    revoked: typeof payload.revoked === "number" ? payload.revoked : 0,
  }
}

/**
 * Thu hồi application session của CHÍNH thiết bị này — bước bắt buộc của logout.
 *
 * Phải gọi TRƯỚC `supabase.auth.signOut()`: sau khi signOut thì không còn JWT để
 * server xác định phiên nào là "current".
 *
 * `installationId` chỉ là fallback cho JWT không có claim `session_id`; server
 * vẫn xác minh nó thuộc license của user đang đăng nhập.
 */
export async function logoutCurrentSession(
  installationId: string,
): Promise<SessionRevokeResult> {
  return invokeRevoke(
    LOGOUT_FUNCTION_NAME,
    { installationId },
    "Không thể thu hồi phiên đăng nhập hiện tại.",
  )
}

/**
 * "Đăng xuất mọi thiết bị" — revoke toàn bộ session active của user NGOẠI TRỪ
 * thiết bị hiện tại. Thiết bị hiện tại KHÔNG bị đăng xuất.
 */
export async function revokeOtherSessions(
  installationId: string,
): Promise<SessionRevokeResult> {
  return invokeRevoke(
    REVOKE_OTHERS_FUNCTION_NAME,
    { installationId },
    "Không thể đăng xuất các thiết bị khác.",
  )
}

/**
 * Revoke MỘT session cụ thể (nút "Đăng xuất" trên từng dòng trong Settings).
 *
 * Server từ chối nếu session không thuộc license của user, hoặc nếu đó là
 * session của chính thiết bị hiện tại (`revoked: 0`).
 */
export async function revokeSession(
  sessionId: string,
  installationId: string,
): Promise<SessionRevokeResult> {
  return invokeRevoke(
    REVOKE_OTHERS_FUNCTION_NAME,
    { installationId, sessionId },
    "Không thể đăng xuất phiên này.",
  )
}
