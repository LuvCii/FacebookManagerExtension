import { createContext, useContext } from "react"
import type { LicenseInfo } from "../services/licenseService"

/**
 * Trạng thái license sau khi Edge Function `verify-license` trả về.
 *
 *   loading : đang gọi verify-license
 *   valid   : license hợp lệ -> cho phép vào luồng tiếp theo
 *   invalid : license/profile bị từ chối (hết hạn, disabled, revoked, ...)
 *   error   : lỗi vận hành (mạng, phiên hết hạn, server) — chưa xác minh được
 */
export type AppLicenseStatus = "loading" | "valid" | "invalid" | "error"

export interface AppLicenseState {
  status: AppLicenseStatus
  /** Chỉ có khi status = "valid". KHÔNG chứa license key. */
  license: LicenseInfo | null
  /** Mã quyết định khi invalid/error (ví dụ "license_expired"). */
  code: string | null
  /** Thông điệp tiếng Việt hiển thị cho người dùng khi invalid/error. */
  message: string | null
}

export interface AppLicenseContextValue extends AppLicenseState {
  retry: () => void
}

export const AppLicenseContext =
  createContext<AppLicenseContextValue | null>(null)

export function useAppLicense(): AppLicenseContextValue {
  const context = useContext(AppLicenseContext)
  if (!context) {
    throw new Error(
      "useAppLicense phải được dùng bên trong AppLicenseProvider",
    )
  }
  return context
}
