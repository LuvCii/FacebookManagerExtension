// ============================================================
// Edge Function: logout-session  (BƯỚC 7E)
//
// Vai trò: REVOKE application session của CHÍNH người gọi, để logout thật sự
// chấm dứt phiên ở tầng license/device — không chỉ xoá JWT phía client.
//
// Vì sao cần (bug đã xác nhận trên production):
//   `supabase.auth.signOut()` chỉ huỷ phiên GoTrue. Row `sessions` vẫn
//   `revoked = false` cho tới khi hết hạn, nên Settings liệt kê nó như một
//   phiên đang hoạt động. Login lại sinh jti mới → thêm một row active nữa.
//
// Flow: JWT → jti (claim `session_id`) → RPC `revoke_current_session`.
//   * Không có body cũng chạy đúng: jti lấy từ JWT ĐÃ verify.
//   * `installationId` (optional) chỉ là FALLBACK khi JWT không có claim
//     `session_id`, và chỉ dùng để định vị device THUỘC license của chính user.
//
// BẢO MẬT:
//   * service_role key CHỈ dùng tại đây. Không trả về client, không log.
//   * Identity từ JWT (auth.getUser). KHÔNG nhận userId/licenseId từ client.
//   * Không đọc licenseId từ body — server tự resolve từ profile.
//   * Không log JWT / access token / license key.
//   * Không trả jti về client.
//
// Hàm này KHÔNG throw khi không tìm thấy session: logout phải luôn "thành công"
// ở tầng client. Phiên đã revoked / không tồn tại → `revoked: 0`, vẫn 200.
//
// CORS + verify_jwt = false: giống register-device / session-heartbeat.
// ============================================================

import { createClient } from "jsr:@supabase/supabase-js@2"

const FUNCTION_NAME = "logout-session"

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
 * Token ĐÃ được verify bằng auth.getUser() trước đó — ở đây chỉ decode payload
 * để lấy ĐỊNH DANH phiên, không phải để xác thực.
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
      { success: false, code: "unauthenticated", message: "Missing Authorization: Bearer token." },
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
    // Body là OPTIONAL. Chỉ đọc `installationId` cho nhánh fallback.
    const body = (await req.json().catch(() => null)) as
      | { installationId?: unknown }
      | null
    const installationId =
      typeof body?.installationId === "string" ? body.installationId.trim() : ""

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

    // 1. Xác thực identity THẬT từ Supabase Auth.
    const { data: authData, error: authErr } = await admin.auth.getUser(accessToken)
    if (authErr || !authData?.user) {
      return json(
        { success: false, code: "unauthenticated", message: "Invalid or expired token." },
        401,
        headers,
      )
    }
    const userId = authData.user.id
    const jti = extractSessionJti(accessToken)

    // 2. Fallback khi JWT không có claim `session_id`: định vị device theo
    //    (license của chính user, installationId). license_id lấy từ profile
    //    resolve BẰNG JWT — không tin bất kỳ id nào từ client.
    let deviceId: string | null = null
    if (!jti && installationId) {
      const { data: profile, error: profileErr } = await admin
        .from("profiles")
        .select("license_id")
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
      if (profile?.license_id) {
        const { data: device, error: devErr } = await admin
          .from("devices")
          .select("id")
          .eq("license_id", profile.license_id)
          .eq("installation_id", installationId)
          .maybeSingle()
        if (devErr) {
          console.error(`${FUNCTION_NAME}: device query failed`, devErr.message)
        } else {
          deviceId = device?.id ?? null
        }
      }
    }

    if (!jti && !deviceId) {
      // Không có cách nào xác định phiên một cách đáng tin cậy. KHÔNG đoán mò
      // theo license (sẽ revoke nhầm phiên của thiết bị khác).
      return json(
        { success: false, code: "session_not_found", message: "No active session to revoke." },
        200,
        headers,
      )
    }

    // 3. Revoke. RPC tự kiểm tra `revoked = false` nên gọi lại không gây hại.
    const { data, error } = await admin.rpc("revoke_current_session", {
      p_jti: jti,
      p_device_id: deviceId,
    })
    if (error) {
      console.error(`${FUNCTION_NAME}: revoke_current_session rpc failed`, error.message)
      return json(
        { success: false, code: "server_error", message: "Database error." },
        500,
        headers,
      )
    }

    return json({ success: true, revoked: Number(data ?? 0) }, 200, headers)
  } catch (err) {
    console.error(`${FUNCTION_NAME}: unexpected error`, err instanceof Error ? err.message : String(err))
    return json(
      { success: false, code: "server_error", message: "Unexpected server error." },
      500,
      headers,
    )
  }
})
