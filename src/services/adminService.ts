import { supabase } from "../lib/supabase"
import type {
  AssignLicenseInput,
  AssignLicenseResponse,
  CreateLicenseInput,
  CreateLicenseResponse,
  CreateUserInput,
  CreateUserResponse,
  ListDevicesResponse,
  ListUsersResponse,
  PageParams,
  RevokeDeviceResponse,
  RevokeMachineResponse,
  UpdateLicenseInput,
  UpdateLicenseResponse,
  DeleteUserResponse,
} from "../types/admin"

/**
 * Admin service phía client (BƯỚC 7B).
 *
 * CHỈ gọi các Admin Edge Function qua Supabase client dùng chung (src/lib/supabase.ts).
 *   * KHÔNG tạo Supabase client thứ hai.
 *   * KHÔNG dùng service_role ở frontend (không tồn tại trong bundle).
 *   * KHÔNG tự quản lý JWT: `functions.invoke` tự gắn Authorization từ session
 *     mà Supabase client đang giữ.
 *
 * BẢO MẬT: đây KHÔNG phải ranh giới quyền. Identity + role do server xác định
 * qua requireAdmin() (JWT → auth.getUser → profiles.role = admin). User thường
 * gọi bất kỳ hàm nào dưới đây sẽ nhận 403. Client KHÔNG gửi role/userId để
 * "xin quyền" — chỉ gửi dữ liệu nghiệp vụ.
 *
 * KHÔNG log: password, access/refresh token, service_role, license key.
 */

export type AdminErrorKind =
  | "network"
  | "unauthenticated"
  | "forbidden"
  | "validation"
  | "server"
  | "unknown"

/** Lỗi chuẩn hoá để UI phân biệt 401 / 403 / 500 / network / validation. */
export class AdminApiError extends Error {
  readonly kind: AdminErrorKind
  readonly code: string
  readonly status: number

  constructor(kind: AdminErrorKind, code: string, status: number, message: string) {
    super(message)
    this.name = "AdminApiError"
    this.kind = kind
    this.code = code
    this.status = status
  }
}

function classify(status: number, code: string, relay: boolean): AdminErrorKind {
  if (status === 401 || code === "unauthenticated" || code === "session_expired") {
    return "unauthenticated"
  }
  if (status === 403 || code === "forbidden") {
    return "forbidden"
  }
  if (relay || status >= 500 || code === "server_error" || code === "server_misconfigured") {
    return "server"
  }
  if (status >= 400 && status < 500) {
    return "validation"
  }
  return "unknown"
}

function fallbackMessage(kind: AdminErrorKind): string {
  switch (kind) {
    case "network":
      return "Không thể kết nối tới máy chủ. Vui lòng kiểm tra kết nối mạng."
    case "unauthenticated":
      return "Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại."
    case "forbidden":
      return "Bạn không có quyền quản trị để thực hiện thao tác này."
    case "server":
      return "Máy chủ gặp sự cố. Vui lòng thử lại sau."
    case "validation":
      return "Dữ liệu không hợp lệ. Vui lòng kiểm tra lại."
    default:
      return "Thao tác thất bại. Vui lòng thử lại."
  }
}

/**
 * Chuyển lỗi của `functions.invoke` thành AdminApiError.
 * Với phản hồi không phải 2xx, supabase-js trả FunctionsHttpError có `context`
 * là Response thật — đọc body JSON để lấy {code, message} của backend.
 */
async function toAdminError(error: unknown): Promise<AdminApiError> {
  const err = error as {
    name?: string
    message?: string
    context?: unknown
  } | null

  if (err?.name === "FunctionsFetchError") {
    return new AdminApiError("network", "network_error", 0, fallbackMessage("network"))
  }

  const relay = err?.name === "FunctionsRelayError"
  const context = err?.context as Response | undefined

  let status = 0
  let code = "unknown"
  let backendMessage = ""

  if (context && typeof context.json === "function") {
    status = context.status
    try {
      // clone() để không "consume" body phòng khi cần đọc lại.
      const parsed = (await context.clone().json()) as {
        code?: string
        message?: string
      } | null
      code = parsed?.code ?? code
      backendMessage = parsed?.message ?? ""
    } catch {
      // Body không phải JSON (relay error / HTML) — bỏ qua, dùng fallback.
    }
  }

  const kind = classify(status, code, relay)
  // Ưu tiên thông điệp nghiệp vụ của backend (đã là text dễ hiểu) khi có;
  // còn lỗi vận hành (network/401/403/5xx) dùng thông điệp thân thiện.
  const message =
    kind === "validation" && backendMessage
      ? backendMessage
      : fallbackMessage(kind)

  return new AdminApiError(kind, code, status, message)
}

interface Envelope {
  success?: boolean
  code?: string
  message?: string
}

/**
 * Gọi một Admin Edge Function. Trả về payload khi success, ngược lại throw
 * AdminApiError. KHÔNG log token/key/password.
 */
async function call<T>(fn: string, body?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(
    fn,
    body === undefined ? undefined : { body },
  )

  if (error) {
    throw await toAdminError(error)
  }

  const envelope = data as (Envelope & T) | null
  if (!envelope || envelope.success !== true) {
    // 2xx nhưng không đúng envelope success — hiếm; chuẩn hoá thành lỗi.
    throw new AdminApiError(
      "unknown",
      envelope?.code ?? "unexpected_response",
      200,
      fallbackMessage("unknown"),
    )
  }
  return envelope as T
}

// ---------------------------------------------------------------------------
// Danh sách (đọc)
// ---------------------------------------------------------------------------

export function listUsers(params: PageParams = {}): Promise<ListUsersResponse> {
  return call<ListUsersResponse>("list-users", {
    limit: params.limit,
    offset: params.offset,
  })
}

export function listDevices(params: PageParams = {}): Promise<ListDevicesResponse> {
  return call<ListDevicesResponse>("list-devices", {
    limit: params.limit,
    offset: params.offset,
  })
}

// ---------------------------------------------------------------------------
// Ghi (mutate)
// ---------------------------------------------------------------------------

export function createUser(input: CreateUserInput): Promise<CreateUserResponse> {
  return call<CreateUserResponse>("create-user", { ...input })
}

export function createLicense(
  input: CreateLicenseInput,
): Promise<CreateLicenseResponse> {
  return call<CreateLicenseResponse>("create-license", { ...input })
}

export function assignLicense(
  input: AssignLicenseInput,
): Promise<AssignLicenseResponse> {
  return call<AssignLicenseResponse>("assign-license", { ...input })
}

export function updateLicense(
  input: UpdateLicenseInput,
): Promise<UpdateLicenseResponse> {
  return call<UpdateLicenseResponse>("update-license", {
    licenseId: input.licenseId,
    status: input.status,
    plan: input.plan,
    sessionMode: input.sessionMode,
    maxDevices: input.maxDevices,
    maxBrowsersPerDevice: input.maxBrowsersPerDevice,
    expiresAt: input.expiresAt,
    notes: input.notes,
  })
}

export function deleteUser(userId: string): Promise<DeleteUserResponse> {
  return call<DeleteUserResponse>("delete-user", { userId })
}

export function revokeDevice(deviceId: string): Promise<RevokeDeviceResponse> {
  return call<RevokeDeviceResponse>("revoke-device", { deviceId })
}

/**
 * Thu hồi MỘT Machine và cascade atomic (Machine → Browser Installations →
 * Sessions) qua RPC `revoke_machine`. licenseId KHÔNG gửi từ client — server
 * tự resolve từ machine row (chống tin client).
 */
export function revokeMachine(machineId: string): Promise<RevokeMachineResponse> {
  return call<RevokeMachineResponse>("revoke-machine", { machineId })
}

/**
 * Đọc role của CHÍNH người đang đăng nhập để ẩn/hiện UI admin.
 * Dùng policy RLS `profiles_select_own` (chỉ đọc được row của mình).
 * CHỈ phục vụ UX — KHÔNG phải ranh giới bảo mật.
 */
export async function getOwnAdminRole(): Promise<boolean> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return false

  const { data, error } = await supabase
    .from("profiles")
    .select("role, status")
    .eq("id", user.id)
    .maybeSingle()

  if (error || !data) return false
  return data.role === "admin" && data.status === "active"
}
