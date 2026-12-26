import { supabase } from "../lib/supabase"

/**
 * Device + Session service phía client (BƯỚC 5 → BƯỚC 6).
 *
 * Ba trách nhiệm, gom về MỘT nơi (không rải logic vào component):
 *   1. getInstallationId()  — sinh/lấy `installation_id` ổn định cho installation
 *      extension / browser profile này.
 *   2. registerDevice()     — gọi Edge Function `register-device`: đăng ký device
 *      (enforce max_devices server-side) + tạo/làm mới session (one_session).
 *   3. heartbeatSession()   — gọi Edge Function `session-heartbeat`: gia hạn
 *      sliding expiry + phát hiện session/device/license bị revoke hoặc hết hạn.
 *
 * BƯỚC 6: MỌI enforcement (max_devices, one_session, expiry, revoke) nằm
 * SERVER-SIDE. Client KHÔNG tự quyết định "được phép hay không" — chỉ nhận
 * `{success, code, message}` và hiển thị theo `code`. Client không gửi và không
 * thể sửa license_id/device_id/quota.
 *
 * installation_id:
 *   - là MỘT UUID ngẫu nhiên (crypto.randomUUID), KHÔNG phải fingerprint.
 *   - KHÔNG thu thập phần cứng / User-Agent / IP / canvas / WebGL / font / MAC.
 *   - tạo MỘT lần, lưu bền trong `chrome.storage.local`, ổn định khi đóng/mở
 *     extension, restart Chrome, mở lại popup; KHÔNG phụ thuộc React state.
 *   - fallback `localStorage` khi chạy `npm run dev` trên trình duyệt thường
 *     (không có `chrome.storage`), giống adapter trong lib/supabase.ts.
 *
 * Device/session KHÔNG ghi trực tiếp bảng `devices`/`sessions` (RLS đã chặn).
 * Identity do SERVER lấy từ JWT; client chỉ gửi `installation_id`.
 */

const INSTALLATION_ID_KEY = "fb-manager-installation-id"
const MACHINE_ID_KEY = "fb-manager-machine-id"

const FUNCTION_NAME = "register-device"
const LIST_MACHINES_FUNCTION_NAME = "list-machines"
const HEARTBEAT_FUNCTION_NAME = "session-heartbeat"

/** Nhãn hiển thị của device — server cắt tối đa 120 ký tự. */
const DEVICE_LABEL = "Chrome Extension"

/** Phần thông tin device tối thiểu mà client được phép nhìn thấy. */
export interface RegisteredDevice {
  id: string
  installation_id: string
  machine_id: string | null
  label: string | null
  revoked: boolean
  last_seen_at: string
}

export type DeviceRegistration =
  | { ok: true; device: RegisteredDevice }
  | { ok: false; code: string; message: string }

/**
 * Mã "lỗi vận hành" (mạng / phiên hết hạn / server) — KHÁC với device thật sự bị
 * chặn (ví dụ `device_revoked`). Gate dùng để chọn thông điệp và cho "Thử lại".
 */
export const OPERATIONAL_CODES = new Set<string>([
  "network_error",
  "unauthenticated",
  "register_failed",
  "server_error",
  "server_misconfigured",
])

// ---------------------------------------------------------------------------
// installation_id
// ---------------------------------------------------------------------------

type StorageLike = {
  get(key: string): Promise<string | null>
  set(key: string, value: string): Promise<void>
  remove(key: string): Promise<void>
}

function createInstallationStorage(): StorageLike {
  const chromeLocal =
    typeof chrome !== "undefined" ? chrome.storage?.local : undefined

  if (chromeLocal) {
    return {
      get: (key) =>
        chromeLocal
          .get(key)
          .then((items) => (items[key] as string | undefined) ?? null),
      set: (key, value) => chromeLocal.set({ [key]: value }),
      remove: (key) => chromeLocal.remove(key),
    }
  }

  // Dev fallback (trình duyệt thường, không có chrome.storage).
  return {
    get: async (key) => localStorage.getItem(key),
    set: async (key, value) => {
      localStorage.setItem(key, value)
    },
    remove: async (key) => {
      localStorage.removeItem(key)
    },
  }
}

const installationStorage = createInstallationStorage()

/**
 * Memo hoá promise để hai lệnh gọi đồng thời (ví dụ StrictMode double-invoke)
 * KHÔNG sinh hai UUID khác nhau. Giá trị đã đọc cũng được cache ở module scope —
 * không nằm trong React state.
 */
let installationIdPromise: Promise<string> | null = null

/**
 * Trả về `installation_id` ổn định của installation này; tạo MỘT lần nếu chưa có.
 * Không throw trong điều kiện thường; lỗi storage hiếm hoi sẽ reject (provider
 * bắt và chuyển sang trạng thái error).
 */
export function getInstallationId(): Promise<string> {
  if (installationIdPromise) return installationIdPromise

  installationIdPromise = (async () => {
    const existing = await installationStorage.get(INSTALLATION_ID_KEY)
    if (existing) return existing

    const generated = crypto.randomUUID()
    await installationStorage.set(INSTALLATION_ID_KEY, generated)
    return generated
  })()

  // Nếu lần tạo thất bại, xoá memo để lần sau thử lại (không cache lỗi).
  installationIdPromise.catch(() => {
    installationIdPromise = null
  })

  return installationIdPromise
}

// ---------------------------------------------------------------------------
// machine_id (BƯỚC 8 — Machine layer)
// ---------------------------------------------------------------------------

/**
 * Machine ID do SERVER xác nhận và trả về khi register thành công.
 * Client CHỈ lưu sau khi server xác nhận — không bao giờ tự bịa hay lưu trước.
 * Dùng để lần register kế tiếp join lại đúng Machine đó.
 */
export async function getMachineId(): Promise<string | null> {
  try {
    const v = await installationStorage.get(MACHINE_ID_KEY)
    return v && v.trim() ? v.trim() : null
  } catch {
    return null
  }
}

export async function setMachineId(machineId: string): Promise<void> {
  await installationStorage.set(MACHINE_ID_KEY, machineId)
}

export async function clearMachineId(): Promise<void> {
  await installationStorage.remove(MACHINE_ID_KEY)
}

// ---------------------------------------------------------------------------
// register-device
// ---------------------------------------------------------------------------

function isDevice(value: unknown): value is RegisteredDevice {
  if (typeof value !== "object" || value === null) return false
  const d = value as Record<string, unknown>
  return (
    typeof d.id === "string" &&
    typeof d.installation_id === "string" &&
    (d.machine_id === null || d.machine_id === undefined || typeof d.machine_id === "string") &&
    typeof d.revoked === "boolean"
  )
}

/** Shape thô mà Edge Function trả về (khác DeviceRegistration phía client). */
type ServerResponse =
  | { success: true; device: RegisteredDevice }
  | { success: false; code: string; message: string }

function isServerResponse(value: unknown): value is ServerResponse {
  if (typeof value !== "object" || value === null) return false
  const v = value as { success?: unknown }
  if (typeof v.success !== "boolean") return false
  if (v.success) return isDevice((value as { device?: unknown }).device)
  return true
}

/**
 * Đăng ký device cho user đang đăng nhập.
 *
 * Edge Function trả HTTP 200 cho mọi quyết định (thành công / device_revoked) nên
 * body luôn đọc được qua `functions.invoke`. Phản hồi không phải 200 (400 body
 * sai, 401 token hết hạn, 5xx, lỗi mạng/relay) được map thành quyết định thất bại
 * với mã vận hành riêng.
 *
 * Hàm này KHÔNG throw: luôn trả về một DeviceRegistration.
 */
export async function registerDevice(
  installationId: string,
  label: string = DEVICE_LABEL,
  machineId?: string | null,
  machineLabel?: string | null,
): Promise<DeviceRegistration> {
  // Không bao giờ gửi body thiếu installationId — server sẽ từ chối với
  // `bad_request`, che mất nguyên nhân thật. `register_failed` là mã vận hành
  // nên gate cho phép "Thử lại" thay vì block tài khoản.
  if (typeof installationId !== "string" || !installationId.trim()) {
    return {
      ok: false,
      code: "register_failed",
      message:
        "Không tạo được mã thiết bị (installationId trống). Vui lòng thử lại.",
    }
  }

  const { data, error } = await supabase.functions.invoke(FUNCTION_NAME, {
    body: {
      installationId: installationId.trim(),
      label,
      // machineId null/absent = user YÊU CẦU TẠO MÁY MỚI (server không tự chọn).
      ...(machineId ? { machineId } : {}),
      ...(machineLabel ? { machineLabel } : {}),
    },
  })

  if (isServerResponse(data)) {
    if (data.success) {
      // Lưu machine_id SAU khi server xác nhận (không lưu trước).
      if (data.device.machine_id) {
        await setMachineId(data.device.machine_id).catch(() => {})
      }
      return { ok: true, device: data.device }
    }
    return {
      ok: false,
      code: typeof data.code === "string" ? data.code : "register_failed",
      message:
        typeof data.message === "string"
          ? data.message
          : "Không đăng ký được thiết bị.",
    }
  }

  // Không nhận được quyết định hợp lệ (function trả 400/401/5xx, lỗi mạng/relay).
  const err = error as { name?: string; context?: { status?: number } } | null
  const status = err?.context?.status

  if (err?.name === "FunctionsFetchError") {
    return {
      ok: false,
      code: "network_error",
      message: "Không thể kết nối tới máy chủ. Vui lòng kiểm tra kết nối mạng.",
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
  if (err?.name === "FunctionsRelayError" || (status ?? 0) >= 500) {
    return {
      ok: false,
      code: "server_error",
      message: "Máy chủ gặp sự cố khi đăng ký thiết bị. Vui lòng thử lại sau.",
    }
  }
  return {
    ok: false,
    code: "register_failed",
    message: "Không đăng ký được thiết bị. Vui lòng thử lại.",
  }
}

// ---------------------------------------------------------------------------
// Session heartbeat (BƯỚC 6)
// ---------------------------------------------------------------------------

export type SessionHeartbeat =
  | { ok: true }
  /** Lỗi vận hành (mạng / server / phiên Supabase hết hạn): KHÔNG block app —
   *  chờ nhịp kế tiếp. Nếu auth session chết thật, AppAuthGate tự đăng xuất
   *  qua onAuthStateChange. */
  | { ok: false; operational: true; code: string; message: string }
  /** Server từ chối thật (session_revoked / session_expired / device_revoked /
   *  device_not_registered / license_* / profile_disabled): gate PHẢI blocked. */
  | { ok: false; operational: false; code: string; message: string }

function isHeartbeatOk(value: unknown): boolean {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { success?: unknown }).success === true
  )
}

function isHeartbeatBlocked(
  value: unknown,
): value is { code: string; message: string } {
  if (typeof value !== "object" || value === null) return false
  const candidate = value as {
    success?: unknown
    code?: unknown
    message?: unknown
  }
  return (
    candidate.success === false &&
    typeof candidate.code === "string" &&
    typeof candidate.message === "string"
  )
}

/**
 * Nhịp tim phiên: server gia hạn sliding expiry và trả lời "phiên còn hợp lệ?".
 *
 * Client CHỈ gửi installationId — user/license/device/session do server tự xác
 * định từ JWT. Không có gì để mạo danh.
 *
 * Kết quả blocked hiển thị THEO CODE (frontend không tự suy diễn policy):
 *   profile_disabled | license_revoked | license_expired | license_disabled
 *   | device_not_registered | device_revoked | session_revoked | session_expired
 */
export async function heartbeatSession(
  installationId: string,
): Promise<SessionHeartbeat> {
  const { data, error } = await supabase.functions.invoke(
    HEARTBEAT_FUNCTION_NAME,
    { body: { installationId } },
  )

  if (isHeartbeatOk(data)) {
    return { ok: true }
  }

  if (isHeartbeatBlocked(data)) {
    return {
      ok: false,
      operational: false,
      code: data.code,
      message: data.message,
    }
  }

  // Không nhận được quyết định hợp lệ (401/4xx/5xx, lỗi mạng/relay) => vận hành.
  const err = error as { name?: string; context?: { status?: number } } | null
  const status = err?.context?.status

  if (err?.name === "FunctionsFetchError") {
    return {
      ok: false,
      operational: true,
      code: "network_error",
      message: "Không thể kết nối tới máy chủ để gia hạn phiên.",
    }
  }
  if (status === 401) {
    return {
      ok: false,
      operational: true,
      code: "unauthenticated",
      message: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.",
    }
  }
  return {
    ok: false,
    operational: true,
    code: "heartbeat_failed",
    message: "Không gia hạn được phiên. Vui lòng thử lại sau.",
  }
}

// ---------------------------------------------------------------------------
// list-machines (BƯỚC 8 — Machine layer)
// ---------------------------------------------------------------------------

export interface ClientMachine {
  id: string
  name: string | null
  revoked: boolean
  created_at: string
  active_browser_count: number
}

export async function listMachines(): Promise<
  { ok: true; machines: ClientMachine[] } | { ok: false; code: string; message: string }
> {
  const { data, error } = await supabase.functions.invoke(LIST_MACHINES_FUNCTION_NAME, {
    body: {},
  })
  const v = data as { success?: boolean; machines?: ClientMachine[]; code?: string; message?: string } | null
  if (v?.success && Array.isArray(v.machines)) {
    return { ok: true, machines: v.machines }
  }
  if (v && v.success === false && typeof v.code === "string") {
    return { ok: false, code: v.code, message: typeof v.message === "string" ? v.message : "Không lấy được danh sách máy." }
  }
  const err = error as { name?: string; context?: { status?: number } } | null
  const status = err?.context?.status
  if (err?.name === "FunctionsFetchError") {
    return { ok: false, code: "network_error", message: "Không thể kết nối tới máy chủ." }
  }
  if (status === 401) {
    return { ok: false, code: "unauthenticated", message: "Phiên đăng nhập đã hết hạn." }
  }
  return { ok: false, code: "server_error", message: "Không lấy được danh sách máy." }
}
