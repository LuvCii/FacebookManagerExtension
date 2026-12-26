// ============================================================
// Edge Function: list-machines  (BƯỚC 8 — Machine layer)
//
// Mục đích: client lấy danh sách Machine thuộc license hiện tại để
// user chọn "browser này thuộc máy nào". Dùng trong flow của
// useDeviceRegistration / DeviceRegistrationGate.
//
// BẢO MẬT:
//   * service_role CHỈ dùng tại đây. Không trả về client, không log.
//   * Identity lấy từ JWT trong header `Authorization`, verify bằng chính
//     Supabase Auth (auth.getUser). KHÔNG đọc user_id/license_id từ body.
//   * Chỉ trả Machine thuộc license resolve được từ JWT. Không có tham số
//     nào cho phép user yêu cầu license khác.
//   * `revoked` machine vẫn trả về để UI biết trạng thái, nhưng client
//     KHÔNG được phép register vào Machine revoked (register_installation
//     enforce server-side).
//   * Không log token / JWT / license key.
//
// Response:
//   { success: true, machines: [{ id, name, revoked, created_at, active_browser_count }] }
//
// CORS + verify_jwt=false: giống register-device / verify-license —
// function tự verify JWT và tự trả CORS (reflect Origin).
// ============================================================

import { createClient } from "jsr:@supabase/supabase-js@2"

const FUNCTION_NAME = "list-machines"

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
      return json({ success: false, code: "unauthenticated", message: "Invalid or expired session." }, 401, headers)
    }
    const userId = authData.user.id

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

    const { data: license, error: licErr } = await admin
      .from("licenses")
      .select("id, status")
      .eq("id", profile.license_id)
      .maybeSingle()
    if (licErr) {
      console.error(`${FUNCTION_NAME}: license query failed`, licErr.message)
      return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
    }
    if (!license) {
      return json({ success: false, code: "license_missing", message: "No license found for this account." }, 200, headers)
    }

    // Machines thuộc license này (bao gồm cả revoked — UI cần biết để disable).
    const { data: machines, error: machErr } = await admin
      .from("machines")
      .select("id, name, revoked, created_at")
      .eq("license_id", license.id)
      .order("created_at", { ascending: true })
    if (machErr) {
      console.error(`${FUNCTION_NAME}: machines query failed`, machErr.message)
      return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
    }

    // Đếm browser installation active theo machine để UI hiển thị quota.
    const rows = machines ?? []
    const machineIds = rows.map((m) => m.id as string)
    const browserCounts = new Map<string, number>()
    if (machineIds.length > 0) {
      const { data: devices, error: devErr } = await admin
        .from("devices")
        .select("machine_id")
        .in("machine_id", machineIds)
        .eq("revoked", false)
      if (devErr) {
        console.error(`${FUNCTION_NAME}: devices query failed`, devErr.message)
        return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
      }
      for (const d of devices ?? []) {
        const mid = d.machine_id as string | null
        if (!mid) continue
        browserCounts.set(mid, (browserCounts.get(mid) ?? 0) + 1)
      }
    }

    const result = rows.map((m) => ({
      id: m.id as string,
      name: (m.name as string | null) ?? null,
      revoked: m.revoked as boolean,
      created_at: m.created_at as string,
      active_browser_count: browserCounts.get(m.id as string) ?? 0,
    }))

    return json({ success: true, machines: result }, 200, headers)
  } catch (err) {
    console.error(`${FUNCTION_NAME}: unexpected error`, (err as Error)?.message)
    return json({ success: false, code: "server_error", message: "Unexpected server error." }, 500, headers)
  }
})
