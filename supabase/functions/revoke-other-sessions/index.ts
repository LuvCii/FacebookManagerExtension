// ============================================================
// Edge Function: revoke-other-sessions  (BƯỚC 7E)
//
// "Đăng xuất mọi thiết bị" — revoke tất cả session active của user NGOẠI TRỪ
// thiết bị hiện tại. Current được xác định bằng installationId.
//
// BẢO MẬT:
//   * service_role CHỈ tại đây. Identity từ JWT (auth.getUser).
//   * Không tin licenseId / userId từ body — tự resolve profile → license.
//   * installationId trong body chỉ dùng để định vị device THUỘC license đó.
//     Device không thuộc license → coi như không có current (revoke hết), không
//     throw để tránh lộ thông tin.
//   * jti (claim `session_id`) lấy từ JWT đã verify — định danh current chính xác
//     hơn installationId khi có. Cả hai được truyền vào RPC để loại trừ.
//   * RPC `revoke_other_sessions` chỉ chạm sessions của chính license đó.
// ============================================================

import { createClient } from "jsr:@supabase/supabase-js@2"

const FUNCTION_NAME = "revoke-other-sessions"

/** `sessions.id` là uuid. Validate trước khi đưa vào RPC để chuỗi lạ không làm
 *  Postgres fail cả request (500) thay vì trả 400 rõ ràng. */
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
      | { installationId?: unknown; sessionId?: unknown }
      | null
    const installationId =
      typeof body?.installationId === "string" ? body.installationId.trim() : ""
    const sessionId =
      typeof body?.sessionId === "string" ? body.sessionId.trim() : ""

    const supabaseUrl = Deno.env.get("SUPABASE_URL")
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
    if (!supabaseUrl || !serviceRoleKey) {
      console.error(`${FUNCTION_NAME}: missing server config`)
      return json({ success: false, code: "server_error", message: "Function misconfigured." }, 500, headers)
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const { data: authData, error: authErr } = await admin.auth.getUser(accessToken)
    if (authErr || !authData?.user) {
      return json({ success: false, code: "unauthenticated", message: "Invalid or expired token." }, 401, headers)
    }
    const userId = authData.user.id
    const jti = extractSessionJti(accessToken)

    const { data: profile, error: profileErr } = await admin
      .from("profiles")
      .select("id, license_id, status")
      .eq("id", userId)
      .maybeSingle()
    if (profileErr) {
      console.error(`${FUNCTION_NAME}: profile query failed`, profileErr.message)
      return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
    }
    if (!profile || profile.status !== "active" || !profile.license_id) {
      return json({ success: false, code: "profile_disabled", message: "Account is disabled or has no license." }, 200, headers)
    }

    // Xác định current device — chỉ khi installationId thuộc license của chính user.
    let keepDeviceId: string | null = null
    if (installationId) {
      const { data: device } = await admin
        .from("devices")
        .select("id")
        .eq("license_id", profile.license_id)
        .eq("installation_id", installationId)
        .maybeSingle()
      keepDeviceId = (device as { id: string } | null)?.id ?? null
    }

    // ----- Nhánh A: revoke MỘT session cụ thể (nút "Đăng xuất" từng dòng) -----
    if (sessionId) {
      if (!UUID_RE.test(sessionId)) {
        return json({ success: false, code: "bad_request", message: "sessionId is not a valid id." }, 400, headers)
      }
      const { data, error } = await admin.rpc("revoke_single_session", {
        p_license_id: profile.license_id,
        p_session_id: sessionId,
        p_keep_device_id: keepDeviceId,
      })
      if (error) {
        console.error(`${FUNCTION_NAME}: revoke_single_session rpc failed`, error.message)
        return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
      }
      return json({ success: true, revoked: Number(data ?? 0) }, 200, headers)
    }

    // ----- Nhánh B: revoke MỌI session khác thiết bị hiện tại -----
    const { data, error } = await admin.rpc("revoke_other_sessions", {
      p_license_id: profile.license_id,
      p_keep_jti: jti,
      p_keep_device_id: keepDeviceId,
    })
    if (error) {
      console.error(`${FUNCTION_NAME}: revoke_other_sessions rpc failed`, error.message)
      return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
    }

    return json({ success: true, revoked: Number(data ?? 0) }, 200, headers)
  } catch (err) {
    console.error(`${FUNCTION_NAME}: unexpected error`, err instanceof Error ? err.message : String(err))
    return json({ success: false, code: "server_error", message: "Unexpected server error." }, 500, headers)
  }
})
