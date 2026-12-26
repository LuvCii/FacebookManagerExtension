import { supabase } from "../lib/supabase"

/**
 * License service phía client (BƯỚC 4).
 *
 * CHỈ gọi Edge Function `verify-license`. KHÔNG đọc trực tiếp các bảng
 * licenses/devices/sessions (RLS đã chặn, và để không bao giờ lộ `licenses.key`).
 *
 * Identity do SERVER lấy từ JWT của phiên Supabase hiện tại: `functions.invoke`
 * tự gắn header Authorization (token thật) + apikey. Client KHÔNG gửi
 * username/license_id/user_id — không có gì để server "tin nhầm".
 */

export type SessionMode = "per_installation" | "per_license"

export type ProfileRole = "user" | "admin"

/** Phần thông tin license tối thiểu mà client được phép nhìn thấy.
 *  max_devices = Machine quota; max_browsers_per_device = Browser/Machine quota.
 *  Machine ≠ Browser Installation — KHÔNG trộn đơn vị. */
export interface LicenseInfo {
  username: string
  plan: string | null
  expires_at: string | null
  session_mode: SessionMode
  max_devices: number
  max_browsers_per_device: number
  active_machine_count: number
  active_browser_installation_count: number
  /**
   * CHỈ phục vụ UX (ẩn/hiện menu "Quản trị", chặn sớm trang /admin).
   * KHÔNG phải ranh giới bảo mật: mọi admin Edge Function tự verify role từ
   * JWT + profiles qua requireAdmin(). Optional vì `verify-license` bản cũ
   * (chưa deploy lại) không trả field này — khi đó coi như "user".
   */
  role?: ProfileRole
}

export type LicenseDecision =
  | ({ valid: true } & LicenseInfo)
  | { valid: false; code: string; message: string }

const FUNCTION_NAME = "verify-license"

/**
 * Mã "lỗi vận hành" (mạng / phiên hết hạn / server) — KHÁC với license thật sự
 * bị từ chối. Gate dùng để chọn thông điệp phù hợp và cho phép "Thử lại".
 */
export const OPERATIONAL_CODES = new Set<string>([
  "network_error",
  "unauthenticated",
  "verify_failed",
  "server_error",
  "server_misconfigured",
])

function isDecision(value: unknown): value is LicenseDecision {
  return (
    typeof value === "object" &&
    value !== null &&
    "valid" in value &&
    typeof (value as { valid: unknown }).valid === "boolean"
  )
}

/**
 * Xác minh license của user đang đăng nhập.
 *
 * Edge Function trả HTTP 200 cho mọi quyết định license (valid/invalid) nên body
 * luôn đọc được qua `functions.invoke`. Các phản hồi không phải 200 (401 token
 * hết hạn, 5xx, lỗi mạng/relay) được map thành quyết định "không hợp lệ" với mã
 * vận hành riêng.
 *
 * Hàm này KHÔNG throw: luôn trả về một LicenseDecision.
 */
export async function verifyLicense(): Promise<LicenseDecision> {
  const { data, error } = await supabase.functions.invoke(FUNCTION_NAME)

  if (isDecision(data)) {
    return data
  }

  // Không nhận được quyết định hợp lệ (function trả 401/5xx, lỗi mạng hoặc relay).
  // `FunctionsHttpError.context` là Response nên đọc được `.status` để phân biệt
  // 401 (phiên hết hạn) với 5xx (lỗi server).
  const err = error as { name?: string; context?: { status?: number } } | null
  const status = err?.context?.status

  if (err?.name === "FunctionsFetchError") {
    return {
      valid: false,
      code: "network_error",
      message: "Không thể kết nối tới máy chủ. Vui lòng kiểm tra kết nối mạng.",
    }
  }
  if (status === 401) {
    return {
      valid: false,
      code: "unauthenticated",
      message:
        "Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.",
    }
  }
  if (err?.name === "FunctionsRelayError" || (status ?? 0) >= 500) {
    return {
      valid: false,
      code: "server_error",
      message: "Máy chủ gặp sự cố khi xác minh license. Vui lòng thử lại sau.",
    }
  }
  return {
    valid: false,
    code: "verify_failed",
    message: "Không thể xác minh license. Vui lòng thử lại.",
  }
}
