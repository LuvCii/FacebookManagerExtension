/**
 * Types cho Admin Panel (BƯỚC 7B).
 *
 * KHỚP 1-1 với response thật của các Admin Edge Function (BƯỚC 7A):
 *   list-users / list-devices / create-user / create-license /
 *   assign-license / update-license / revoke-device.
 *
 * Ranh giới bảo mật KHÔNG nằm ở đây: mọi function tự verify role từ JWT qua
 * requireAdmin(). Các type này chỉ mô tả dữ liệu để render UI.
 */

export type AdminRole = "user" | "admin"
export type ProfileStatus = "active" | "disabled"
export type LicenseStatus = "active" | "disabled" | "expired" | "revoked"
export type SessionMode = "per_installation" | "per_license"

export const SESSION_MODES: SessionMode[] = ["per_installation", "per_license"]

export const LICENSE_STATUSES: LicenseStatus[] = [
  "active",
  "disabled",
  "expired",
  "revoked",
]

/** Thông tin license rút gọn kèm theo mỗi user trong list-users (KHÔNG có key).
 *  max_devices = Machine quota; max_browsers_per_device = Browser/Machine quota.
 *  Machine ≠ Browser Installation — KHÔNG trộn đơn vị. */
export interface AdminUserLicense {
  id: string
  plan: string | null
  status: LicenseStatus
  expires_at: string | null
  session_mode: SessionMode
  max_devices: number
  max_browsers_per_device: number
  active_machine_count: number
  active_browser_installation_count: number
}

export interface AdminUser {
  id: string
  username: string
  status: ProfileStatus
  role: AdminRole
  created_at: string
  license: AdminUserLicense | null
}

export interface ListUsersResponse {
  success: true
  users: AdminUser[]
  total: number
  limit: number
  offset: number
}

/** License rút gọn kèm theo mỗi device trong list-devices (KHÔNG có key). */
export interface AdminDeviceLicense {
  id: string
  plan: string | null
  status: LicenseStatus
}

export interface AdminDevice {
  id: string
  installation_id: string
  label: string | null
  revoked: boolean
  first_seen_at: string | null
  last_seen_at: string | null
  created_at: string
  username: string | null
  license: AdminDeviceLicense | null
  active_sessions: number
  latest_session_expires_at: string | null
  machine_id: string | null
  machine_label: string | null
}

export interface ListDevicesResponse {
  success: true
  devices: AdminDevice[]
  total: number
  limit: number
  offset: number
}

/**
 * License ĐẦY ĐỦ có kèm `key` — CHỈ xuất hiện trong response của create-user /
 * create-license (một lần duy nhất lúc tạo). KHÔNG bao giờ có trong list-*.
 */
export interface AdminLicenseWithKey {
  id: string
  key: string
  plan: string | null
  status: LicenseStatus
  expires_at: string | null
  session_mode: SessionMode
  max_devices: number
  max_browsers_per_device: number
  created_at?: string
}

/** License trả về từ assign-license / update-license (KHÔNG có key). */
export interface AdminLicense {
  id: string
  plan: string | null
  status: LicenseStatus
  expires_at: string | null
  session_mode: SessionMode
  max_devices: number
  max_browsers_per_device: number
}

export interface PageParams {
  limit?: number
  offset?: number
}

export interface CreateUserInput {
  username: string
  password: string
  plan?: string
  sessionMode?: SessionMode
  maxDevices?: number
  maxBrowsersPerDevice?: number
  /** ISO string hoặc null (= vô thời hạn). */
  expiresAt?: string | null
  notes?: string | null
}

export interface CreateUserResponse {
  success: true
  user: { id: string; username: string; email: string }
  license: AdminLicenseWithKey
}

export interface CreateLicenseInput {
  /** Bỏ trống/null → backend tự generate key. */
  key?: string | null
  plan?: string
  status?: LicenseStatus
  sessionMode?: SessionMode
  maxDevices?: number
  maxBrowsersPerDevice?: number
  expiresAt?: string | null
  notes?: string | null
}

export interface CreateLicenseResponse {
  success: true
  license: AdminLicenseWithKey
}

export interface AssignLicenseInput {
  userId?: string
  username?: string
  licenseId?: string
  licenseKey?: string
  force?: boolean
}

export interface AssignLicenseResponse {
  success: true
  user: { id: string; username: string }
  license: AdminLicense
  forced: boolean
}

export interface UpdateLicenseInput {
  licenseId: string
  status?: LicenseStatus
  plan?: string
  sessionMode?: SessionMode
  maxDevices?: number
  maxBrowsersPerDevice?: number
  expiresAt?: string | null
  notes?: string | null
}

export interface UpdateLicenseResponse {
  success: true
  license: AdminLicense
  revoked_sessions: number
}

export interface DeleteUserResponse {
  success: true
  user_id: string
}

export interface RevokeDeviceResponse {
  success: true
  device_id: string
  already_revoked: boolean
  revoked_sessions: number
}

export interface AdminMachine {
  id: string
  name: string | null
  revoked: boolean
  created_at: string
  active_browser_count: number
}

export interface ListMachinesResponse {
  success: true
  machines: AdminMachine[]
}

export interface RevokeMachineResponse {
  success: true
  machine: { id: string; revoked: boolean }
}
