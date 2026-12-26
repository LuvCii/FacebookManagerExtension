// ============================================================
// Edge Function: register-device  (BƯỚC 8: Machine layer — Browser Installation + Session)
//
// Vai trò: server-side authority cho BROWSER INSTALLATION + SESSION:
//   * Xác minh profile active + license hợp lệ (không tin verify-license đã chạy
//     trước đó — mỗi function tự kiểm tra, defense in depth).
//   * Đăng ký/tái sử dụng Browser Installation theo (license_id, installation_id)
//     trên một Machine — ATOMIC qua RPC `register_installation` (khoá FOR UPDATE).
//     machineId do USER chọn (null = yêu cầu tạo Machine mới); server KHÔNG tự
//     chọn Machine. Enforce đồng thời Machine quota (max_devices) và
//     Browser/Machine quota (max_browsers_per_device).
//   * Tạo/làm mới session qua RPC `start_device_session`.
//     per_license: SESSION MỚI THẮNG — mọi session active khác của license bị
//     revoke; máy/browser cũ nhận `session_revoked` ở heartbeat kế tiếp.
//
// BẢO MẬT:
//   * service_role key CHỈ dùng tại đây. Không trả về client, không log.
//   * Identity từ JWT (auth.getUser). user_id/license_id KHÔNG tin từ body.
//   * jti = claim `session_id` THẬT của GoTrue JWT (uuid phiên đăng nhập
//     Supabase) — không tự bịa, không lưu token nguyên văn.
//   * Không log JWT/license key/token.
//
// PHÂN BIỆT MÃ CHẶN (client chỉ hiển thị theo code):
//   profile_disabled | license_revoked | license_expired | license_disabled
//   | device_revoked | device_limit_reached (Machine quota) | browser_limit_reached
//   | machine_not_found | machine_revoked | installation_machine_mismatch
//   | machine_required | session_revoked | session_expired
// Mã vận hành (cho phép thử lại): unauthenticated | verify_failed | server_error
//
// CORS: giống verify-license — reflect Origin chrome-extension://<id 32 ký tự>
// hoặc localhost. verify_jwt = false (config.toml), function tự verify JWT.
// ============================================================

import { createClient } from "jsr:@supabase/supabase-js@2"

const FUNCTION_NAME = "register-device"

// ----- Session policy (server-side, không client nào sửa được) -----
/** Sliding TTL: mỗi heartbeat đẩy expires_at thêm 6h (kể từ lần active cuối). */
const SESSION_TTL = "6 hours"
/** Absolute cap: session KHÔNG sống quá 7 ngày kể từ lúc tạo, dù extension
 *  vẫn mở và heartbeat đều — tránh "session vô thời hạn". */
const SESSION_ABSOLUTE_MAX = "7 days"

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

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
 * Đọc claim `session_id` từ GoTrue access token.
 *
 * Token ĐÃ được verify bằng admin.auth.getUser() trước đó — ở đây chỉ decode
 * payload (base64url) để lấy định danh phiên, KHÔNG phải để xác thực. Supabase
 * GoTrue v2 phát hành `session_id` (uuid của auth session, ổn định qua refresh);
 * đây là JTI-thực-tế của hệ thống. Nếu claim vắng mặt => trả null, RPC sẽ
 * fallback định danh session theo device (xem migration BƯỚC 6).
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

/**
 * IP client từ header do Supabase Edge Runtime cung cấp.
 *
 * KHÔNG gọi API bên thứ ba. Supabase relay điền `X-Forwarded-For` (danh sách
 * phân cách dấu phẩy, phần tử ĐẦU là client thật); `X-Real-IP` là fallback.
 * Validate trước khi trả về vì cột `sessions.ip` là kiểu `inet` — chuỗi lạ sẽ
 * làm RPC fail cả request.
 */
function clientIp(req: Request): string | null {
  const forwarded = req.headers.get("x-forwarded-for") ?? req.headers.get("x-real-ip") ?? ""
  const candidate = forwarded.split(",")[0]?.trim() ?? ""
  if (!candidate) return null

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(candidate)) {
    return candidate.split(".").every((part) => Number(part) <= 255) ? candidate : null
  }
  // IPv6: chỉ chấp nhận hex + ':' (+ phần IPv4 nhúng). Đủ chặt cho cột `inet`.
  return /^[0-9a-f:]+(%\d+)?$/i.test(candidate) && candidate.includes(":") ? candidate : null
}

/** User-Agent thô, cắt độ dài để không phình row. KHÔNG phải fingerprint. */
const USER_AGENT_MAX = 300
function clientUserAgent(req: Request): string | null {
  const ua = req.headers.get("user-agent")?.trim()
  return ua ? ua.slice(0, USER_AGENT_MAX) : null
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
      | {
          installationId?: unknown
          label?: unknown
          machineId?: unknown
          machineLabel?: unknown
        }
      | null

    const installationId = typeof body?.installationId === "string" ? body.installationId.trim() : ""
    if (!installationId) {
      return json({ success: false, code: "bad_request", message: "installationId is required." }, 400, headers)
    }
    const label = typeof body?.label === "string" ? body.label.trim().slice(0, 120) : ""

    // machineId: máy do USER chọn (uuid). null/absent = user YÊU CẦU TẠO MÁY MỚI
    // (tường minh) — server KHÔNG BAO GIỜ tự suy ra máy. machineId chỉ là LỰA
    // CHỌN; register_installation authorize máy thuộc license (machine_not_found /
    // machine_revoked / installation_machine_mismatch). machineLabel: tên khi tạo mới.
    let machineId: string | null = null
    if (
      body?.machineId !== undefined &&
      body.machineId !== null &&
      body.machineId !== ""
    ) {
      if (typeof body.machineId === "string" && UUID_RE.test(body.machineId.trim())) {
        machineId = body.machineId.trim()
      } else {
        return json(
          { success: false, code: "bad_request", message: "machineId must be a uuid or null." },
          400,
          headers,
        )
      }
    }
    const machineLabel =
      typeof body?.machineLabel === "string" && body.machineLabel.trim()
        ? body.machineLabel.trim().slice(0, 120)
        : null

    const supabaseUrl = Deno.env.get("SUPABASE_URL")
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
    if (!supabaseUrl || !serviceRoleKey) {
      console.error(`${FUNCTION_NAME}: missing server config`)
      return json({ success: false, code: "server_error", message: "Function misconfigured." }, 500, headers)
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    // 1. Xác thực identity THẬT từ Supabase Auth.
    const { data: authData, error: authErr } = await admin.auth.getUser(accessToken)
    if (authErr || !authData?.user) {
      return json({ success: false, code: "unauthenticated", message: "Invalid or expired session." }, 401, headers)
    }
    const userId = authData.user.id
    const jti = extractSessionJti(accessToken)

    // 2. Profile phải active (RLS cho phép user đọc profile của chính mình,
    //    nhưng dùng service client cho nhất quán với RPC bên dưới).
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

    // 3. License hợp lệ? (status + expiry) — không tin client đã gọi verify-license.
    //    Quan hệ theo schema: profiles.license_id → licenses.id
    //    (bảng licenses KHÔNG có cột profile_id — lookup phải đi qua profile).
    const { data: license, error: licErr } = await admin
      .from("licenses")
      .select("id, status, expires_at, session_mode, max_devices")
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

    // 4. Đăng ký Browser Installation ATOMIC qua register_installation
    //    (License → Machine → Browser Installation, BƯỚC 8).
    //    p_machine_id=null → tạo Machine mới; p_machine_id!=null → join Machine đó.
    //    Server KHÔNG tự chọn Machine. Quota enforce atomic (FOR UPDATE).
    //    Vượt Machine quota → 'device_limit_reached'; vượt Browser/Machine quota → 'browser_limit_reached'.
    const { data: regData, error: regErr } = await admin.rpc("register_installation", {
      p_license_id: license.id,
      p_installation_id: installationId,
      p_machine_id: machineId,
      p_machine_name: machineLabel,
      p_label: label,
    })
    if (regErr) {
      switch (regErr.message) {
        case "machine_limit_reached":
          return json({ success: false, code: "machine_limit_reached", message: `This license has reached its machine limit (${license.max_devices}).` }, 200, headers)
        case "browser_limit_reached":
          return json({ success: false, code: "browser_limit_reached", message: "This machine has reached its browser installation limit." }, 200, headers)
        case "machine_not_found":
          return json({ success: false, code: "machine_not_found", message: "Machine does not exist or does not belong to this license." }, 200, headers)
        case "machine_revoked":
          return json({ success: false, code: "machine_revoked", message: "This machine has been revoked." }, 200, headers)
        case "installation_machine_mismatch":
          return json({ success: false, code: "installation_machine_mismatch", message: "This browser installation already belongs to a different machine." }, 200, headers)
        case "machine_required":
          return json({ success: false, code: "machine_required", message: "A machine selection is required." }, 200, headers)
        case "device_revoked":
          return json({ success: false, code: "device_revoked", message: "This browser installation has been revoked." }, 200, headers)
        case "license_not_found":
          return json({ success: false, code: "license_missing", message: "No license found for this account." }, 200, headers)
        default:
          console.error(`${FUNCTION_NAME}: register_installation rpc failed`, regErr.message)
          return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
      }
    }

    const device = regData as { id: string; machine_id: string | null; revoked: boolean; first_seen_at: string; last_seen_at: string | null; label: string | null }

    // 5. Device bị thu hồi bởi admin → chặn (code riêng, phân biệt license).
    if (device.revoked) {
      return json({ success: false, code: "device_revoked", message: "This device has been revoked." }, 200, headers)
    }

    // 6. Session: tạo mới hoặc làm mới theo jti của phiên đăng nhập.
    //    per_license → revoke các session active khác (session mới thắng).
    const { data: sessData, error: sessErr } = await admin.rpc("start_device_session", {
      p_license_id: license.id,
      p_device_id: device.id,
      p_jti: jti,
      p_one_session: license.session_mode === "per_license",
      p_ttl: SESSION_TTL,
      p_absolute_max: SESSION_ABSOLUTE_MAX,
    })
    if (sessErr) {
      if (sessErr.message === "session_revoked") {
        return json({ success: false, code: "session_revoked", message: "This session has been revoked." }, 200, headers)
      }
      if (sessErr.message === "session_expired") {
        return json({ success: false, code: "session_expired", message: "This session has expired." }, 200, headers)
      }
      if (sessErr.message === "device_not_found") {
        return json({ success: false, code: "device_not_registered", message: "This device is not registered." }, 200, headers)
      }
      console.error(`${FUNCTION_NAME}: start_device_session rpc failed`, sessErr.message)
      return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
    }

    const session = sessData as { id: string; expires_at: string }

    // 7. Metadata phiên: IP + User-Agent tại THỜI ĐIỂM TẠO.
    //    `set_session_origin` dùng coalesce nên chỉ ghi khi cột còn NULL —
    //    session tái sử dụng (cùng jti) KHÔNG bị đè IP gốc.
    //    Lỗi ở đây KHÔNG được làm fail cả lượt đăng ký: metadata là thông tin
    //    phụ trợ, session đã hợp lệ rồi.
    const { error: originErr } = await admin.rpc("set_session_origin", {
      p_session_id: session.id,
      p_ip: clientIp(req),
      p_user_agent: clientUserAgent(req),
    })
    if (originErr) {
      console.error(`${FUNCTION_NAME}: set_session_origin rpc failed`, originErr.message)
    }

    return json(
      {
        success: true,
        device: {
          id: device.id,
          installation_id: installationId,
          machine_id: device.machine_id,
          label: device.label,
          revoked: device.revoked,
          first_seen_at: device.first_seen_at,
          last_seen_at: device.last_seen_at,
        },
        session: { expires_at: session.expires_at },
      },
      200,
      headers,
    )
  } catch (err) {
    console.error(`${FUNCTION_NAME}: unexpected error`, (err as Error)?.message)
    return json({ success: false, code: "server_error", message: "Unexpected server error." }, 500, headers)
  }
})
