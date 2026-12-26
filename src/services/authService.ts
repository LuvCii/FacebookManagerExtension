import type { Session } from "@supabase/supabase-js"
import { supabase } from "../lib/supabase"
import { getInstallationId } from "./deviceService"
import { logoutCurrentSession } from "./sessionService"

/**
 * Tầng Application Login (Supabase Auth).
 *
 * Đây là tầng KHÁC với Facebook session/StartupGate. Flow đầy đủ:
 *   Application Login -> Supabase Auth -> (License: bước sau)
 *   -> Facebook StartupGate -> Dashboard
 *
 * Password do Supabase Auth xử lý. KHÔNG lưu password, KHÔNG tự hash, KHÔNG tự
 * xây hệ thống password riêng.
 */

/**
 * Supabase Auth mặc định chỉ hỗ trợ email/password, nhưng UI chỉ yêu cầu
 * Username. Ta map username tất định sang một email kỹ thuật:
 *   `<username>@<domain>`
 * Domain này là nội bộ, KHÔNG bao giờ hiển thị cho người dùng. Bảng
 * `profiles.username` (Bước 2, lowercase + unique) lưu username gốc và trỏ tới
 * auth.users qua `id`.
 */
const AUTH_EMAIL_DOMAIN = "auth.facebook-manager.local"

export function usernameToEmail(username: string): string {
  return `${username.trim().toLowerCase()}@${AUTH_EMAIL_DOMAIN}`
}

/**
 * Chuyển lỗi kỹ thuật của Supabase thành thông điệp thân thiện, không rò rỉ
 * chi tiết nội bộ cho người dùng. KHÔNG log password/token/error thô.
 */
function toFriendlyMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : ""
  const lower = message.toLowerCase()

  if (lower.includes("invalid login credentials")) {
    return "Tên đăng nhập hoặc mật khẩu không đúng."
  }
  if (lower.includes("email not confirmed")) {
    return "Tài khoản chưa được kích hoạt. Vui lòng liên hệ quản trị viên."
  }
  if (
    lower.includes("fetch") ||
    lower.includes("network") ||
    lower.includes("failed to fetch")
  ) {
    return "Không thể kết nối tới máy chủ. Vui lòng kiểm tra kết nối mạng."
  }
  return "Đăng nhập thất bại. Vui lòng thử lại."
}

export async function signIn(
  username: string,
  password: string,
): Promise<void> {
  const email = usernameToEmail(username)
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) {
    throw new Error(toFriendlyMessage(error))
  }
}

/**
 * Đăng xuất: revoke APPLICATION SESSION rồi mới huỷ phiên Supabase.
 *
 * THỨ TỰ LÀ BẮT BUỘC. `logoutCurrentSession` cần JWT còn hiệu lực để server
 * xác định phiên nào là "current" (qua claim `session_id`). Nếu signOut trước
 * thì không còn token → session row vẫn `revoked = false` và Settings tiếp tục
 * liệt kê nó như một phiên đang hoạt động (chính là bug duplicate session).
 *
 * Lỗi revoke (mất mạng, server 5xx) KHÔNG được chặn logout: nuốt lỗi để người
 * dùng luôn thoát được khỏi máy. Session mồ côi sẽ tự chết theo `expires_at`
 * và bị `refresh_device_session` đánh dấu revoked ở nhịp kế tiếp; lần đăng nhập
 * sau trên cùng device cũng revoke nó nhờ one-active-per-device.
 */
export async function signOut(): Promise<void> {
  try {
    const installationId = await getInstallationId()
    await logoutCurrentSession(installationId)
  } catch {
    // Cố ý bỏ qua — xem ghi chú trên.
  }
  await supabase.auth.signOut()
}

/** Đọc session thật từ storage (restore khi mở/refresh Extension). */
export async function getSession(): Promise<Session | null> {
  const { data, error } = await supabase.auth.getSession()
  if (error) return null
  return data.session
}

/**
 * Lắng nghe thay đổi trạng thái auth (đăng nhập, đăng xuất, refresh token).
 * Trả về hàm huỷ đăng ký.
 */
export function onAuthStateChange(
  callback: (session: Session | null) => void,
): () => void {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session)
  })
  return () => data.subscription.unsubscribe()
}
