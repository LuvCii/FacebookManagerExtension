import { createContext, useContext } from "react"
import type { ClientMachine, RegisteredDevice } from "../services/deviceService"

/**
 * Trạng thái đăng ký device sau khi Edge Function `register-device` trả về.
 *
 *   loading                 : đang lấy installation_id + gọi register-device
 *   awaiting_machine_choice : browser chưa thuộc Machine nào — cần USER chọn
 *                             Machine hiện có hoặc yêu cầu tạo Machine mới.
 *                             Server KHÔNG tự chọn Machine.
 *   registered              : device hợp lệ (chưa revoked) -> cho phép vào luồng tiếp
 *   blocked                 : device bị chặn nghiệp vụ (ví dụ device_revoked) -> KHÔNG cho vào
 *   error                   : lỗi vận hành (mạng, phiên hết hạn, server) — chưa đăng ký được
 */
export type DeviceRegistrationStatus =
  | "loading"
  | "awaiting_machine_choice"
  | "registered"
  | "blocked"
  | "error"

export interface DeviceRegistrationState {
  status: DeviceRegistrationStatus
  /** Chỉ có khi status = "registered". KHÔNG chứa thông tin nhạy cảm. */
  device: RegisteredDevice | null
  /** Mã quyết định khi blocked/error (ví dụ "device_revoked"). */
  code: string | null
  /** Thông điệp tiếng Việt hiển thị cho người dùng khi blocked/error. */
  message: null | string
  /** Danh sách Machine thuộc license — chỉ có khi awaiting_machine_choice.
   *  Machine revoked vẫn nằm trong danh sách để UI hiển thị trạng thái, nhưng
   *  KHÔNG cho phép register vào (UI disable). */
  machines: ClientMachine[]
  /** Đang xử lý lựa chọn Machine (chống double-submit). */
  choosing: boolean
}

export interface DeviceRegistrationContextValue extends DeviceRegistrationState {
  retry: () => void
  /** User chọn một Machine hiện có → register browser installation vào máy đó. */
  selectMachine: (machineId: string) => Promise<void>
  /** User yêu cầu tạo Machine MỚI (tường minh) → register với machineId = null. */
  createMachine: (label?: string) => Promise<void>
}

export const DeviceRegistrationContext =
  createContext<DeviceRegistrationContextValue | null>(null)

export function useDeviceRegistration(): DeviceRegistrationContextValue {
  const context = useContext(DeviceRegistrationContext)
  if (!context) {
    throw new Error(
      "useDeviceRegistration phải được dùng bên trong DeviceRegistrationProvider",
    )
  }
  return context
}
