// ============================================================
// _shared/admin.ts — lớp bảo vệ dùng chung cho MỌI Admin Edge Function (BƯỚC 7A)
//
// Chuỗi xác thực (bắt buộc, không function nào được bỏ qua):
//   Authorization: Bearer <JWT>
//     → admin.auth.getUser(token)          (verify JWT thật với Supabase Auth)
//     → auth.users.id
//     → profiles.id (service_role, server-side)
//     → profiles.status === 'active'
//     → profiles.role   === 'admin'
//   Fail bất kỳ bước nào → 401 (chưa xác thực) / 403 (không phải admin).
//
// KHÔNG BAO GIỜ tin role/user_id/license_id từ body, header hay custom claim
// do client gửi. Body chỉ mang dữ liệu NGHIỆP VỤ, identity luôn từ JWT.
//
// File này nằm trong _shared/ → không bị deploy như một function riêng;
// CLI bundle nó vào từng function qua relative import.
// ============================================================

import { createClient, type SupabaseClient } from "jsr:@supabase/supabase-js@2"

// ----- CORS: chỉ reflect chrome-extension://<id 32 ký tự [a-p]> hoặc localhost.
// Không dùng Access-Control-Allow-Origin: * — CORS là tiện ích cho preflight,
// KHÔNG phải cơ chế bảo mật (bảo mật nằm ở requireAdmin).
export function corsHeaders(req: Request): Record<string, string> {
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

export function json(
  body: unknown,
  status: number,
  headers: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  })
}

export interface AdminIdentity {
  userId: string
  username: string
}

export type AdminGate =
  | { ok: true; identity: AdminIdentity; admin: SupabaseClient; headers: Record<string, string> }
  | { ok: false; response: Response }

/**
 * Gate dùng chung: verify JWT + role admin (server-side).
 * Trả về Supabase client dùng service_role key — CHỈ sống trong function,
 * không bao giờ trả về client hay ghi log.
 */
export async function requireAdmin(req: Request): Promise<AdminGate> {
  const headers = corsHeaders(req)

  const authHeader = req.headers.get("Authorization")
  if (!authHeader?.startsWith("Bearer ")) {
    return {
      ok: false,
      response: json(
        { success: false, code: "unauthenticated", message: "Missing Authorization: Bearer token." },
        401,
        headers,
      ),
    }
  }
  const accessToken = authHeader.slice(7).trim()
  if (!accessToken) {
    return {
      ok: false,
      response: json(
        { success: false, code: "unauthenticated", message: "Empty bearer token." },
        401,
        headers,
      ),
    }
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("admin-gate: missing server config")
    return {
      ok: false,
      response: json(
        { success: false, code: "server_error", message: "Function misconfigured." },
        500,
        headers,
      ),
    }
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  // 1. Verify JWT bằng Supabase Auth (getUser gọi GoTrue, verify chữ ký + expiry).
  //    Không tự decode JWT để xác thực.
  const { data: userData, error: userErr } = await admin.auth.getUser(accessToken)
  if (userErr || !userData?.user?.id) {
    return {
      ok: false,
      response: json(
        { success: false, code: "unauthenticated", message: "Invalid or expired token." },
        401,
        headers,
      ),
    }
  }
  const userId = userData.user.id

  // 2. Role đọc từ DATABASE theo userId thật của JWT — không tin bất cứ
  //    thứ gì client gửi kèm.
  const { data: profile, error: profileErr } = await admin
    .from("profiles")
    .select("id, username, status, role")
    .eq("id", userId)
    .maybeSingle()
  if (profileErr) {
    console.error("admin-gate: profile query failed", profileErr.message)
    return {
      ok: false,
      response: json(
        { success: false, code: "server_error", message: "Database error." },
        500,
        headers,
      ),
    }
  }
  if (!profile || profile.status !== "active") {
    return {
      ok: false,
      response: json(
        { success: false, code: "forbidden", message: "Account is not active." },
        403,
        headers,
      ),
    }
  }
  if (profile.role !== "admin") {
    return {
      ok: false,
      response: json(
        { success: false, code: "forbidden", message: "Admin role required." },
        403,
        headers,
      ),
    }
  }

  return {
    ok: true,
    identity: { userId: profile.id, username: profile.username },
    admin,
    headers,
  }
}

// ----- Validate helpers (dùng chung, fail-fast ở biên) -----

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value)
}

export const DEVICE_LIMIT_MODES = [
  "one_machine",
  "one_machine_multi_browser",
  "one_session",
] as const
export type DeviceLimitMode = (typeof DEVICE_LIMIT_MODES)[number]

export function isDeviceLimitMode(value: unknown): value is DeviceLimitMode {
  return (
    typeof value === "string" &&
    (DEVICE_LIMIT_MODES as readonly string[]).includes(value)
  )
}

export const LICENSE_STATUSES = [
  "active",
  "disabled",
  "expired",
  "revoked",
] as const
export type LicenseStatus = (typeof LICENSE_STATUSES)[number]

export function isLicenseStatus(value: unknown): value is LicenseStatus {
  return (
    typeof value === "string" &&
    (LICENSE_STATUSES as readonly string[]).includes(value)
  )
}

/**
 * Sinh license key server-side: 20 ký tự từ bảng chữ cái không nhập nhằng
 * (loại 0/O/1/I), định dạng XXXXX-XXXXX-XXXXX-XXXXX. Crypto-random.
 */
export function generateLicenseKey(): string {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
  const bytes = new Uint8Array(20)
  crypto.getRandomValues(bytes)
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("")
  return [
    chars.slice(0, 5),
    chars.slice(5, 10),
    chars.slice(10, 15),
    chars.slice(15, 20),
  ].join("-")
}

/** Đọc `expiresAt` từ body: absent / null (= vô thời hạn) / ISO string hợp lệ. */
export type ExpiresAtInput =
  | { kind: "absent" }
  | { kind: "null" }
  | { kind: "date"; iso: string }
  | { kind: "invalid" }

export function readExpiresAt(raw: unknown): ExpiresAtInput {
  if (raw === undefined) return { kind: "absent" }
  if (raw === null) return { kind: "null" }
  if (typeof raw !== "string") return { kind: "invalid" }
  const trimmed = raw.trim()
  if (!trimmed) return { kind: "null" }
  const parsed = new Date(trimmed)
  if (Number.isNaN(parsed.getTime())) return { kind: "invalid" }
  return { kind: "date", iso: parsed.toISOString() }
}

/** Số nguyên trong [min, max] hoặc undefined (không có/không hợp lệ → undefined). */
export function readIntInRange(
  raw: unknown,
  min: number,
  max: number,
): number | undefined {
  if (typeof raw !== "number" || !Number.isInteger(raw)) return undefined
  if (raw < min || raw > max) return undefined
  return raw
}

/** String đã trim, độ dài trong [min, max], hoặc undefined. */
export function readStringInRange(
  raw: unknown,
  min: number,
  max: number,
): string | undefined {
  if (typeof raw !== "string") return undefined
  const trimmed = raw.trim()
  if (trimmed.length < min || trimmed.length > max) return undefined
  return trimmed
}

/**
 * Khung serve chuẩn cho Admin Edge Function:
 * OPTIONS → 200; non-POST → 405; requireAdmin → 401/403; rồi tới handler.
 * Handler throw → 500 generic (không lộ chi tiết nội bộ).
 */
export function serveAdmin(
  functionName: string,
  handler: (
    body: unknown,
    ctx: { admin: SupabaseClient; identity: AdminIdentity; headers: Record<string, string> },
  ) => Promise<Response>,
) {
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

    const gate = await requireAdmin(req)
    if (!gate.ok) return gate.response

    try {
      const body = await req.json().catch(() => null)
      return await handler(body, {
        admin: gate.admin,
        identity: gate.identity,
        headers: gate.headers,
      })
    } catch (err) {
      console.error(`${functionName}: unexpected error`, (err as Error)?.message)
      return json(
        { success: false, code: "server_error", message: "Unexpected server error." },
        500,
        headers,
      )
    }
  })
}
