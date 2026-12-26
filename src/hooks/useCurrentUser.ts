import { useContext, useMemo } from "react"
import { AppAuthContext } from "./appAuthContext"
import { AppLicenseContext } from "./appLicenseContext"
import type { ProfileRole } from "../services/licenseService"

/**
 * Thông tin user THẬT để render Header / Settings (BƯỚC 7D).
 *
 * Không tạo API mới và không hardcode: ghép từ hai context đã có sẵn.
 *   1. `useAppLicense().license.username` — nguồn ưu tiên, do `verify-license`
 *      đọc thẳng từ `profiles.username` (server-side, authoritative).
 *   2. `user.user_metadata.username` — do `create-user` ghi lúc tạo tài khoản;
 *      có ngay từ JWT nên Header không bị nháy chữ khi license chưa verify xong.
 *   3. Phần local của email kỹ thuật `<username>@auth.facebook-manager.local`
 *      — chốt chặn cuối. Email này là mapping tất định của username, KHÔNG phải
 *      email thật và không bao giờ được hiển thị nguyên văn cho người dùng.
 *
 * Đọc context bằng `useContext` thô (không dùng `useAppAuth()`/`useAppLicense()`
 * ném lỗi) để hook an toàn khi một provider chưa mount — ví dụ nhánh /admin
 * không chạy AppLicenseProvider.
 */

export interface CurrentUser {
  /** Username thật, đã lowercase. Rỗng nếu chưa xác định được. */
  username: string
  /** 1–2 ký tự viết hoa sinh từ username, dùng cho Avatar. */
  initials: string
  role: ProfileRole
  /** `plan` của license; null khi chưa có license hoặc license chưa verify. */
  plan: string | null
  /** License đã verify xong và hợp lệ — khi đó username/plan là dữ liệu DB thật. */
  licenseReady: boolean
}

/** Domain nội bộ của authService — xem `usernameToEmail()`. */
const AUTH_EMAIL_DOMAIN = "auth.facebook-manager.local"

/**
 * Sinh initials từ username. KHÔNG phải machine identity, chỉ là chữ hiển thị.
 *   "john.doe"  -> "JD"
 *   "nguyenvan" -> "NG"
 */
export function usernameToInitials(username: string): string {
  const clean = username.trim()
  if (!clean) return "?"
  const parts = clean.split(/[._\-\s]+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  }
  return clean.slice(0, 2).toUpperCase()
}

function usernameFromEmail(email: string | undefined): string {
  if (!email) return ""
  const at = email.lastIndexOf("@")
  const local = at > 0 ? email.slice(0, at) : email
  // Chỉ dùng khi email đúng là email kỹ thuật nội bộ; email lạ thì bỏ qua để
  // không hiển thị nhầm một phần email thật của người dùng.
  if (at > 0 && email.slice(at + 1) !== AUTH_EMAIL_DOMAIN) return ""
  return local.trim().toLowerCase()
}

function readMetadataUsername(user: {
  user_metadata?: unknown
} | null): string {
  const meta = user?.user_metadata as { username?: unknown } | undefined
  return typeof meta?.username === "string" ? meta.username.trim().toLowerCase() : ""
}

export function useCurrentUser(): CurrentUser {
  const auth = useContext(AppAuthContext)
  const license = useContext(AppLicenseContext)

  return useMemo<CurrentUser>(() => {
    const supabaseUser = auth?.user ?? null
    const licenseInfo = license?.status === "valid" ? license.license : null

    const username =
      licenseInfo?.username?.trim().toLowerCase() ||
      readMetadataUsername(supabaseUser) ||
      usernameFromEmail(supabaseUser?.email)

    return {
      username,
      initials: usernameToInitials(username),
      // `role` chỉ phục vụ UX (ẩn/hiện menu). Quyền thật nằm ở requireAdmin()
      // server-side — xem ghi chú trong licenseService.
      role: licenseInfo?.role === "admin" ? "admin" : "user",
      plan: licenseInfo?.plan ?? null,
      licenseReady: licenseInfo !== null,
    }
  }, [auth?.user, license?.status, license?.license])
}
