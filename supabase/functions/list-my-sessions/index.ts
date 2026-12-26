// ============================================================
// Edge Function: list-my-sessions  (BƯỚC 7D)
//
// Vai trò: cho phép MỘT user đang đăng nhập đọc danh sách phiên đăng nhập
// (sessions) CỦA CHÍNH license của họ, để hiển thị trong trang Settings.
//
// Vì sao phải là Edge Function (không query thẳng từ client):
//   * RLS của project (20260916000100_license_rls.sql) cố tình KHÔNG cấp cho
//     client bất kỳ quyền nào trên `sessions` và `devices`. Đọc trực tiếp từ
//     frontend là workaround bị cấm — mọi truy cập đi qua service_role tại đây.
//
// BẢO MẬT:
//   * service_role key CHỈ dùng tại đây (server). Không bao giờ trả về client.
//   * Identity lấy từ JWT trong header `Authorization`, verify bằng chính
//     Supabase Auth (`auth.getUser`). KHÔNG đọc user_id/license_id từ body —
//     function thậm chí không đọc body.
//   * Chỉ trả sessions THUỘC license resolve được từ JWT. Không có tham số nào
//     cho phép user yêu cầu license khác.
//   * KHÔNG trả `jti`, KHÔNG trả token, KHÔNG trả license key.
//     JTI chỉ được dùng NỘI BỘ server để so sánh và trả về boolean `is_current`.
//   * CÓ trả `ip` / `user_agent` / `device_installation_id`: đây là metadata
//     phiên của CHÍNH user, cần để họ nhận diện và tự thu hồi phiên lạ.
//     Không chứa token, không phải fingerprint.
//   * Không log access/refresh token, password, license key.
//
// `is_current`: so `sessions.jti` với claim `session_id` của CHÍNH JWT vừa được
// `auth.getUser` xác thực (cùng cơ chế `session-heartbeat` dùng). Client không
// bao giờ nhìn thấy JTI — chỉ thấy true/false.
//
// CORS (Chrome Extension MV3): giống hệt verify-license / session-heartbeat —
// reflect Origin khi khớp `chrome-extension://<32 ký tự a-p>` hoặc localhost.
//
// verify_jwt = false trong supabase/config.toml (OPTIONS không kèm Authorization);
// function TỰ verify JWT bên dưới.
// ============================================================

import { createClient } from "jsr:@supabase/supabase-js@2"

const FUNCTION_NAME = "list-my-sessions"

/**
 * Giới hạn số session trả về. `one_session` nghĩa là license thường chỉ có 1
 * phiên active; các phiên cũ (revoked) vẫn còn row nên phải chặn để response
 * không phình theo thời gian. Đủ cho UI "phiên đăng nhập" trong Settings.
 */
const MAX_SESSIONS = 50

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

/**
 * Đọc claim `session_id` của GoTrue JWT — chính là giá trị được lưu vào
 * `sessions.jti`. CHỈ decode phần payload để SO SÁNH; tính hợp lệ của token đã
 * được `auth.getUser(accessToken)` xác nhận trước đó. Giá trị này KHÔNG BAO GIỜ
 * rời khỏi server.
 */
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

interface SessionRow {
  id: string
  device_id: string | null
  jti: string | null
  created_at: string
  last_active_at: string
  expires_at: string | null
  revoked: boolean
  ip: string | null
  user_agent: string | null
}

interface DeviceRow {
  id: string
  label: string | null
  revoked: boolean
  installation_id: string
}

Deno.serve(async (req: Request) => {
  const headers = corsHeaders(req)

  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200, headers })
  }
  if (req.method !== "POST") {
    return json(
      { success: false, code: "method_not_allowed", message: "Use POST." },
      405,
      headers,
    )
  }

  const authHeader = req.headers.get("Authorization")
  if (!authHeader?.startsWith("Bearer ")) {
    return json(
      {
        success: false,
        code: "unauthenticated",
        message: "Missing Authorization: Bearer token.",
      },
      401,
      headers,
    )
  }
  const accessToken = authHeader.slice(7).trim()
  if (!accessToken) {
    return json(
      { success: false, code: "unauthenticated", message: "Empty bearer token." },
      401,
      headers,
    )
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
    if (!supabaseUrl || !serviceRoleKey) {
      console.error(`${FUNCTION_NAME}: missing server config`)
      return json(
        { success: false, code: "server_error", message: "Function misconfigured." },
        500,
        headers,
      )
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    // 1. Identity THẬT từ JWT. Không có bước nào tin dữ liệu client gửi.
    const { data: authData, error: authErr } = await admin.auth.getUser(accessToken)
    if (authErr || !authData?.user) {
      return json(
        {
          success: false,
          code: "unauthenticated",
          message: "Invalid or expired session.",
        },
        401,
        headers,
      )
    }
    const userId = authData.user.id
    const currentJti = extractSessionJti(accessToken)

    // 2. Resolve profile → license_id (server-side).
    const { data: profile, error: profileErr } = await admin
      .from("profiles")
      .select("id, license_id, status")
      .eq("id", userId)
      .maybeSingle()
    if (profileErr) {
      console.error(`${FUNCTION_NAME}: profile query failed`, profileErr.message)
      return json(
        { success: false, code: "server_error", message: "Database error." },
        500,
        headers,
      )
    }
    if (!profile) {
      return json(
        {
          success: false,
          code: "profile_missing",
          message: "Profile not found for this account.",
        },
        200,
        headers,
      )
    }
    if (profile.status !== "active") {
      return json(
        {
          success: false,
          code: "profile_disabled",
          message: "This account is disabled.",
        },
        200,
        headers,
      )
    }
    if (!profile.license_id) {
      // Không có license → không có session nào để hiển thị. Đây KHÔNG phải lỗi:
      // trả danh sách rỗng để Settings render empty state thay vì báo lỗi.
      return json(
        {
          success: true,
          sessions: [],
          summary: {
            total_sessions: 0,
            active_sessions: 0,
            device_count: 0,
            active_device_count: 0,
          },
        },
        200,
        headers,
      )
    }

    const licenseId = profile.license_id as string

    // 3. Devices của license — vừa để lấy `label` hiển thị, vừa để đếm.
    //    CHỈ select cột an toàn: không có gì nhạy cảm ở đây, nhưng vẫn giữ
    //    nguyên tắc chọn tối thiểu.
    const { data: deviceRows, error: devErr } = await admin
      .from("devices")
      .select("id, label, revoked, installation_id")
      .eq("license_id", licenseId)
    if (devErr) {
      console.error(`${FUNCTION_NAME}: devices query failed`, devErr.message)
      return json(
        { success: false, code: "server_error", message: "Database error." },
        500,
        headers,
      )
    }
    const devices = (deviceRows ?? []) as DeviceRow[]
    const deviceById = new Map<string, DeviceRow>()
    for (const d of devices) deviceById.set(d.id, d)

    // 4. Sessions của CHÍNH license đó. `licenseId` đến từ profile resolve bằng
    //    JWT — không có đường nào để client chỉ định license khác.
    //    Không select `jti` — thực tế vẫn cần để so is_current, nhưng nó chỉ
    //    được đọc trong bộ nhớ server và KHÔNG đưa vào DTO trả về.
    //    `ip` / `user_agent` là metadata phiên do Edge Runtime ghi lúc tạo session
    //    (X-Forwarded-For + User-Agent header) — an toàn để hiển thị cho chính
    //    chủ license xem phiên của mình.
    const { data: sessionRows, error: sessErr } = await admin
      .from("sessions")
      .select("id, device_id, jti, created_at, last_active_at, expires_at, revoked, ip, user_agent")
      .eq("license_id", licenseId)
      .order("revoked", { ascending: true })
      .order("last_active_at", { ascending: false })
      .limit(MAX_SESSIONS)
    if (sessErr) {
      console.error(`${FUNCTION_NAME}: sessions query failed`, sessErr.message)
      return json(
        { success: false, code: "server_error", message: "Database error." },
        500,
        headers,
      )
    }

    const rows = (sessionRows ?? []) as SessionRow[]
    let activeSessions = 0

    const sessions = rows.map((s) => {
      const isActive = !s.revoked
      if (isActive) activeSessions += 1
      const device = s.device_id ? deviceById.get(s.device_id) : undefined
      return {
        id: s.id,
        created_at: s.created_at,
        last_active_at: s.last_active_at,
        expires_at: s.expires_at,
        revoked: s.revoked,
        device_id: s.device_id,
        // `devices.label` là label do client đặt khi register (hiện tại là
        // "Chrome Extension"). Đây là mô tả browser profile / extension
        // installation — KHÔNG phải machine identity vật lý.
        device_label: device?.label ?? null,
        // `installation_id` = DEVICE ID của extension (chrome.storage.local,
        // key `fb-manager-installation-id`). Đây là định danh thiết bị ỔN ĐỊNH,
        // khác `sessions.id` (SESSION ID, đổi theo mỗi phiên đăng nhập).
        // UI rút gọn dạng DEVICE_a1b2…c3d4 + nút copy.
        device_installation_id: device?.installation_id ?? null,
        // IP / User-Agent tại THỜI ĐIỂM TẠO session (do register-device ghi từ
        // X-Forwarded-For + User-Agent của request). Session cũ tạo trước khi có
        // metadata sẽ là null — UI phải hiển thị "—", KHÔNG suy diễn.
        ip: s.ip ?? null,
        user_agent: s.user_agent ?? null,
        is_current: Boolean(currentJti) && s.jti === currentJti,
      }
    })

    const activeDeviceCount = devices.filter((d) => !d.revoked).length

    return json(
      {
        success: true,
        sessions,
        summary: {
          total_sessions: sessions.length,
          active_sessions: activeSessions,
          device_count: devices.length,
          active_device_count: activeDeviceCount,
        },
      },
      200,
      headers,
    )
  } catch (err) {
    // Không log nguyên văn lỗi (có thể chứa thông tin nhạy cảm) — chỉ log tên lỗi.
    console.error(`${FUNCTION_NAME}: unexpected error`, (err as Error)?.name)
    return json(
      { success: false, code: "server_error", message: "Database error." },
      500,
      headers,
    )
  }
})
