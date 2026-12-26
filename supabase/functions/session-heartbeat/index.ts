// ============================================================
// Edge Function: session-heartbeat  (BƯỚC 6)
//
// Vai trò: server-side check "phiên còn sống không" + làm mới sliding expiry.
// Extension gọi định kỳ (10 phút một lần khi app đang mở — xem
// useDeviceRegistration) và MỖI LẦN app mở gate lại (đề phòng ngủ/tắt máy).
//
// Flow enforcement (toàn bộ server-side):
//   authenticated user → profile → license → device → session
//     → allow (mới expires_at) / deny (code riêng cho từng lý do)
//
// BẢO MẬT:
//   * Identity lấy từ JWT (auth.getUser). Body CHỈ chứa installationId —
//     license_id/device_id KHÔNG tin từ client; server tự resolve
//     device theo (license của user đang đăng nhập, installationId).
//   * service_role CHỈ tại đây. Không lưu/log token, license key, JWT.
//   * jti = claim `session_id` của GoTrue JWT — decode SAU khi getUser đã
//     verify; chỉ đọc định danh, không phải xác thực bằng decode.
//
// MÃ CHẶN (khác biệt từng trường hợp):
//   profile_disabled | license_revoked | license_expired | license_disabled
//   | device_not_registered | device_revoked | machine_revoked
//   | session_revoked | session_expired | session_not_found
// Mã vận hành (client KHÔNG block app, chỉ chờ nhịp sau):
//   unauthenticated | server_error
//
// CORS + verify_jwt=false: giống register-device (function tự verify JWT).
// ============================================================

import { createClient } from "jsr:@supabase/supabase-js@2"

const FUNCTION_NAME = "session-heartbeat"

// Cùng bộ số với register-device — session hết hạn sau 6h KHÔNG hoạt động,
// tuyệt đối không quá 7 ngày kể từ lúc tạo.
const SESSION_TTL = "6 hours"
const SESSION_ABSOLUTE_MAX = "7 days"

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? ""
  const isExtension = /^chrome-extension:\/\/[a-p]{32}$/i.test(origin)
  const isLocalDev = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
  if (isExtension || isLocalDev) {
    return {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers":
        "Authorization, x-client-info, apikey, content-type",
      "Access-Control-Max-Age": "86400",
    }
  }
  return { "Access-Control-Allow-Methods": "POST, OPTIONS" }
}

function json(body: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  })
}

function extractSessionJti(accessToken: string): string | null {
  try {
    const payload = accessToken.split(".")[1]
    if (!payload) return null
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/")
    const decoded = JSON.parse(atob(normalized)) as { session_id?: unknown }
    return typeof decoded.session_id === "string" && decoded.session_id
      ? decoded.session_id
      : null
  } catch {
    return null
  }
}

Deno.serve(async (req: Request) => {
  const headers = corsHeaders(req)

  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200, headers })
  }
  if (req.method !== "POST") {
    return json({ success: false, code: "method_not_allowed", message: "Use POST." }, 405, headers)
  }

  const authHeader = req.headers.get("Authorization")
  if (!authHeader?.startsWith("Bearer ")) {
    return json({ success: false, code: "unauthenticated", message: "Missing Authorization: Bearer token." }, 401, headers)
  }
  const accessToken = authHeader.slice(7).trim()
  if (!accessToken) {
    return json({ success: false, code: "unauthenticated", message: "Empty bearer token." }, 401, headers)
  }

  try {
    const body = (await req.json().catch(() => null)) as
      | { installationId?: unknown }
      | null

    const installationId = typeof body?.installationId === "string" ? body.installationId.trim() : ""
    if (!installationId) {
      return json({ success: false, code: "bad_request", message: "installationId is required." }, 400, headers)
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
    if (!supabaseUrl || !serviceRoleKey) {
      console.error(`${FUNCTION_NAME}: missing server config`)
      return json({ success: false, code: "server_error", message: "Function misconfigured." }, 500, headers)
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    // 1. Identity thật từ JWT.
    const { data: authData, error: authErr } = await admin.auth.getUser(accessToken)
    if (authErr || !authData?.user) {
      return json({ success: false, code: "unauthenticated", message: "Invalid or expired session." }, 401, headers)
    }
    const userId = authData.user.id
    const jti = extractSessionJti(accessToken)

    // 2. Profile active?
    const { data: profile, error: profileErr } = await admin
      .from("profiles")
      .select("id, license_id, status")
      .eq("id", userId)
      .maybeSingle()
    if (profileErr) {
      console.error(`${FUNCTION_NAME}: profile query failed`, profileErr.message)
      return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
    }
    if (!profile) {
      return json({ success: false, code: "profile_missing", message: "Profile not found for this account." }, 200, headers)
    }
    if (profile.status !== "active") {
      return json({ success: false, code: "profile_disabled", message: "This account is disabled." }, 200, headers)
    }
    if (!profile.license_id) {
      return json({ success: false, code: "license_missing", message: "No license linked to this account." }, 200, headers)
    }

    // 3. License còn hợp lệ? (admin thu hồi/expiry giữa chừng phải đá ngay)
    //    Quan hệ theo schema: profiles.license_id → licenses.id
    //    (bảng licenses KHÔNG có cột profile_id — lookup phải đi qua profile).
    const { data: license, error: licErr } = await admin
      .from("licenses")
      .select("id, status, expires_at")
      .eq("id", profile.license_id)
      .maybeSingle()
    if (licErr) {
      console.error(`${FUNCTION_NAME}: license query failed`, licErr.message)
      return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
    }
    if (!license) {
      return json({ success: false, code: "license_missing", message: "No license found for this account." }, 200, headers)
    }
    if (license.status === "revoked") {
      return json({ success: false, code: "license_revoked", message: "License has been revoked." }, 200, headers)
    }
    if (license.status === "expired") {
      return json({ success: false, code: "license_expired", message: "License has expired." }, 200, headers)
    }
    if (license.status !== "active") {
      return json({ success: false, code: "license_disabled", message: "License is not active." }, 200, headers)
    }
    if (license.expires_at && new Date(license.expires_at).getTime() <= Date.now()) {
      return json({ success: false, code: "license_expired", message: "License has expired." }, 200, headers)
    }

    // 4. Device theo (license, installation) — server tự resolve, không tin id
    //    do client gửi. Đã bị admin xoá → device_not_registered (yêu cầu
    //    register lại, có thể bị device_limit_reached).
    const { data: device, error: devErr } = await admin
      .from("devices")
      .select("id, revoked")
      .eq("license_id", license.id)
      .eq("installation_id", installationId)
      .maybeSingle()
    if (devErr) {
      console.error(`${FUNCTION_NAME}: device query failed`, devErr.message)
      return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
    }
    if (!device) {
      return json({ success: false, code: "device_not_registered", message: "This device is no longer registered." }, 200, headers)
    }
    if (device.revoked) {
      return json({ success: false, code: "device_revoked", message: "This device has been revoked." }, 200, headers)
    }

    // 5. Session: kiểm tra + làm mới sliding expiry (atomic, FOR UPDATE).
    const { error: sessErr } = await admin.rpc("refresh_device_session", {
      p_device_id: device.id,
      p_jti: jti,
      p_ttl: SESSION_TTL,
      p_absolute_max: SESSION_ABSOLUTE_MAX,
    })
    if (sessErr) {
      switch (sessErr.message) {
        case "session_revoked":
          return json({ success: false, code: "session_revoked", message: "This session has been revoked." }, 200, headers)
        case "session_expired":
          return json({ success: false, code: "session_expired", message: "This session has expired." }, 200, headers)
        case "session_not_found":
          // Server đã có session sạch mà không tìm thấy — thường là device vừa
          // register chưa tạo session (hiếm): cho phép frontend tự register lại.
          return json({ success: false, code: "device_not_registered", message: "No active session for this device." }, 200, headers)
        case "machine_revoked":
          // Machine của browser installation này đã bị admin thu hồi (revoke_machine
          // cascade). Heartbeat KHÔNG được tiếp tục "xanh" — block như device_revoked.
          return json({ success: false, code: "machine_revoked", message: "This machine has been revoked." }, 200, headers)
        case "device_revoked":
          return json({ success: false, code: "device_revoked", message: "This device has been revoked." }, 200, headers)
        case "device_not_found":
          return json({ success: false, code: "device_not_registered", message: "This device is no longer registered." }, 200, headers)
      }
      console.error(`${FUNCTION_NAME}: refresh_device_session rpc failed`, sessErr.message)
      return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
    }

    return json({ success: true }, 200, headers)
  } catch (err) {
    console.error(`${FUNCTION_NAME}: unexpected error`, (err as Error)?.message)
    return json({ success: false, code: "server_error", message: "Unexpected server error." }, 500, headers)
  }
})
