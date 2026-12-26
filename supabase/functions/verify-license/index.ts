// ============================================================
// Edge Function: verify-license  (BƯỚC 4)
//
// Vai trò: server-side authority kiểm tra license SAU khi user đã đăng nhập
// qua Supabase Auth. Chrome Extension gọi function này; KHÔNG đọc trực tiếp
// các bảng licenses/devices/sessions.
//
// BẢO MẬT:
//   * service_role key CHỈ dùng tại đây (server). Không bao giờ trả về client,
//     không đưa vào response, không log.
//   * Identity lấy từ JWT trong header `Authorization`, verify bằng chính
//     Supabase Auth (auth.getUser). KHÔNG tin username/license_id/user_id do
//     frontend gửi lên — function thậm chí không đọc body.
//   * KHÔNG bao giờ select hay trả về `licenses.key`.
//   * Không log access/refresh token, password, license key.
//
// CORS (Chrome Extension MV3):
//   * Extension page chạy ở origin `chrome-extension://<id>`.
//   * manifest.json hiện KHÔNG pin extension id (không có field "key"), nên id
//     không ổn định giữa các máy/cách load. Vì vậy ta reflect Origin khi nó khớp
//     `chrome-extension://<32 ký tự a-p>` (đúng format id extension) hoặc
//     localhost (khi `npm run dev` trên trình duyệt thường) — thay vì dùng "*".
//     Origin lạ (ví dụ https://evil.com) KHÔNG được reflect => trình duyệt chặn.
//
// MÃ TRẠNG THÁI HTTP:
//   * 200 cho MỌI "quyết định license" (valid hoặc invalid) — để client đọc
//     được body qua supabase.functions.invoke (chỉ parse body khi response.ok).
//   * 401 khi thiếu/không verify được JWT.
//   * 500 khi lỗi server (thiếu cấu hình, lỗi DB, ngoại lệ không mong muốn).
//
// verify_jwt = false trong supabase/config.toml (xem giải thích ở đó). Function
// tự verify JWT bên dưới.
// ============================================================

import { createClient } from "jsr:@supabase/supabase-js@2"

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? ""
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""

// id extension Chrome = 32 ký tự trong khoảng a-p; localhost cho môi trường dev.
const ALLOWED_ORIGIN =
  /^(chrome-extension:\/\/[a-p]{32}|https?:\/\/localhost(:\d+)?)$/

type LicenseStatus = "active" | "disabled" | "expired" | "revoked"
type ProfileStatus = "active" | "disabled"
type SessionMode = "per_installation" | "per_license"

type ProfileRole = "user" | "admin"

interface ProfileRow {
  username: string
  license_id: string | null
  status: ProfileStatus
  role: string | null
}

interface LicenseRow {
  status: LicenseStatus
  expires_at: string | null
  plan: string | null
  session_mode: SessionMode
  max_devices: number
  max_browsers_per_device: number
}

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? ""
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    Vary: "Origin",
  }
  if (ALLOWED_ORIGIN.test(origin)) {
    headers["Access-Control-Allow-Origin"] = origin
  }
  return headers
}

function json(body: unknown, status: number, req: Request): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...corsHeaders(req),
    },
  })
}

// Quyết định "không hợp lệ" về mặt nghiệp vụ (profile/license) -> HTTP 200 để
// client đọc được code/message.
function invalid(code: string, message: string, req: Request): Response {
  return json({ valid: false, code, message }, 200, req)
}

Deno.serve(async (req: Request) => {
  const cors = corsHeaders(req)

  // CORS preflight — không cần JWT.
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200, headers: cors })
  }

  try {
    if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
      // Thiếu cấu hình phía server. Không rò rỉ chi tiết.
      return json(
        {
          valid: false,
          code: "server_misconfigured",
          message: "Máy chủ chưa được cấu hình đúng.",
        },
        500,
        req,
      )
    }

    // ---- 1) Verify JWT, lấy identity thật từ session ----
    const authHeader =
      req.headers.get("authorization") ?? req.headers.get("Authorization") ?? ""
    const token = authHeader.replace(/^Bearer\s+/i, "").trim()
    if (!token) {
      return json(
        { valid: false, code: "unauthenticated", message: "Thiếu phiên đăng nhập." },
        401,
        req,
      )
    }

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const { data: authData, error: authError } = await admin.auth.getUser(token)
    if (authError || !authData?.user) {
      return json(
        {
          valid: false,
          code: "unauthenticated",
          message: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.",
        },
        401,
        req,
      )
    }
    const userId = authData.user.id

    // ---- 2) Profile (auth.users.id -> profiles.id) ----
    const { data: profileRow, error: profileError } = await admin
      .from("profiles")
      .select("username, license_id, status, role")
      .eq("id", userId)
      .maybeSingle()

    if (profileError) {
      return json(
        { valid: false, code: "server_error", message: "Không đọc được hồ sơ người dùng." },
        500,
        req,
      )
    }

    const profile = profileRow as ProfileRow | null
    if (!profile) {
      return invalid(
        "profile_not_found",
        "Tài khoản chưa được cấp hồ sơ. Vui lòng liên hệ quản trị viên.",
        req,
      )
    }
    if (profile.status !== "active") {
      return invalid(
        "profile_disabled",
        "Tài khoản đã bị vô hiệu hoá. Vui lòng liên hệ quản trị viên.",
        req,
      )
    }
    if (!profile.license_id) {
      return invalid(
        "no_license",
        "Tài khoản chưa được gán license. Vui lòng liên hệ quản trị viên.",
        req,
      )
    }

    // ---- 3) License (KHÔNG select `key`) ----
    const { data: licenseRow, error: licenseError } = await admin
      .from("licenses")
      .select("status, expires_at, plan, session_mode, max_devices, max_browsers_per_device")
      .eq("id", profile.license_id)
      .maybeSingle()

    if (licenseError) {
      return json(
        { valid: false, code: "server_error", message: "Không đọc được license." },
        500,
        req,
      )
    }

    const license = licenseRow as LicenseRow | null
    if (!license) {
      return invalid(
        "license_not_found",
        "Không tìm thấy license của tài khoản. Vui lòng liên hệ quản trị viên.",
        req,
      )
    }

    if (license.status !== "active") {
      const message =
        license.status === "disabled"
          ? "License đã bị vô hiệu hoá. Vui lòng liên hệ quản trị viên."
          : license.status === "revoked"
            ? "License đã bị thu hồi. Vui lòng liên hệ quản trị viên."
            : license.status === "expired"
              ? "License đã hết hạn. Vui lòng liên hệ quản trị viên."
              : "License không hợp lệ."
      return invalid(`license_${license.status}`, message, req)
    }

    // expires_at = null => không hết hạn; nếu có thì phải lớn hơn thời điểm hiện tại.
    if (license.expires_at) {
      const expiresMs = Date.parse(license.expires_at)
      if (!Number.isNaN(expiresMs) && expiresMs <= Date.now()) {
        return invalid(
          "license_expired",
          "License đã hết hạn. Vui lòng liên hệ quản trị viên.",
          req,
        )
      }
    }

    // ---- 4) Hợp lệ: trả về thông tin TỐI THIỂU, không có `key` ----
    // Đếm Machine active và Browser Installation active — TÁCH BẠCH đơn vị
    // (Machine ≠ Browser Installation). max_devices = Machine quota;
    // max_browsers_per_device = Browser/Machine quota.
    const [machineCountRes, browserCountRes] = await Promise.all([
      admin
        .from("machines")
        .select("id", { count: "exact", head: true })
        .eq("license_id", profile.license_id)
        .eq("revoked", false),
      admin
        .from("devices")
        .select("id", { count: "exact", head: true })
        .eq("license_id", profile.license_id)
        .eq("revoked", false),
    ])
    if (machineCountRes.error || browserCountRes.error) {
      return json(
        { valid: false, code: "server_error", message: "Không đọc được license." },
        500,
        req,
      )
    }

    return json(
      {
        valid: true,
        username: profile.username,
        plan: license.plan ?? null,
        expires_at: license.expires_at ?? null,
        session_mode: license.session_mode,
        max_devices: license.max_devices,
        max_browsers_per_device: license.max_browsers_per_device,
        active_machine_count: machineCountRes.count ?? 0,
        active_browser_installation_count: browserCountRes.count ?? 0,
        // `role` chỉ phục vụ UX phía client (ẩn/hiện menu Quản trị). KHÔNG phải
        // ranh giới bảo mật: mọi admin Edge Function đều tự verify role từ JWT
        // + profiles qua requireAdmin() trong _shared/admin.ts.
        role: profile.role === "admin" ? "admin" : ("user" satisfies ProfileRole),
      },
      200,
      req,
    )
  } catch (err) {
    // Không log token/secret; chỉ log thông điệp lỗi chung để debug.
    console.error(
      "verify-license error:",
      err instanceof Error ? err.message : "unknown",
    )
    return json(
      { valid: false, code: "server_error", message: "Đã xảy ra lỗi máy chủ." },
      500,
      req,
    )
  }
})
