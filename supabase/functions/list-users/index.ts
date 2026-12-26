// ============================================================
// Admin Edge Function: list-users  (BƯỚC 7A)
//
// Danh sách user cho AdminPanel — DTO TỐI THIỂU:
//   user: id, username, profile status, role, created_at
//   license: id, plan, status, expires_at, session_mode, max_devices,
//            max_browsers_per_device, active_machine_count,
//            active_browser_installation_count
//
// KHÔNG trả về: password/refresh token/access token (nằm trong auth.users —
// không bao giờ select), service_role key, JWT, license key (danh sách tổng
// quan không cần key; admin cần key của license cụ thể thì xem lúc create
// hoặc query riêng có chủ đích).
//
// BẢO MẬT: chỉ admin (requireAdmin). Phân trang limit/offset.
//
// Body: { limit?, offset? }
// ============================================================

import { json, readIntInRange, serveAdmin } from "../_shared/admin.ts"

const FUNCTION_NAME = "list-users"

interface LicenseInfo {
  id: string
  plan: string | null
  status: string
  expires_at: string | null
  session_mode: string
  max_devices: number
  max_browsers_per_device: number
}

serveAdmin(FUNCTION_NAME, async (rawBody, { admin, headers }) => {
  const body = (rawBody ?? {}) as Record<string, unknown>

  const limit = body.limit === undefined ? 50 : readIntInRange(body.limit, 1, 200)
  const offset = body.offset === undefined ? 0 : readIntInRange(body.offset, 0, 1_000_000)
  if (!limit || offset === undefined) {
    return json({ success: false, code: "bad_request", message: "limit must be 1-200, offset >= 0." }, 400, headers)
  }

  // 1. Profiles (trang hiện tại) + tổng số để phân trang.
  const { data: profiles, error: profErr, count } = await admin
    .from("profiles")
    .select("id, username, status, role, license_id, created_at", { count: "exact" })
    .order("created_at", { ascending: true })
    .range(offset, offset + limit - 1)
  if (profErr) {
    console.error(`${FUNCTION_NAME}: profiles query failed`, profErr.message)
    return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
  }
  const rows = profiles ?? []

  // 2. Licenses của các profile này — KHÔNG select cột key.
  const licenseIds = [...new Set(rows.map((p) => p.license_id).filter((v): v is string => !!v))]
  const licensesById = new Map<string, LicenseInfo>()
  if (licenseIds.length > 0) {
    const { data: licenses, error: licErr } = await admin
      .from("licenses")
      .select("id, plan, status, expires_at, session_mode, max_devices, max_browsers_per_device")
      .in("id", licenseIds)
    if (licErr) {
      console.error(`${FUNCTION_NAME}: licenses query failed`, licErr.message)
      return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
    }
    for (const lic of licenses ?? []) {
      licensesById.set(lic.id as string, lic as LicenseInfo)
    }
  }

  // 3. Đếm device theo license (tổng + chưa revoked).
  const deviceCounts = new Map<string, { total: number; active: number }>()
  if (licenseIds.length > 0) {
    const { data: devices, error: devErr } = await admin
      .from("devices")
      .select("license_id, revoked")
      .in("license_id", licenseIds)
    if (devErr) {
      console.error(`${FUNCTION_NAME}: devices query failed`, devErr.message)
      return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
    }
    for (const dev of devices ?? []) {
      const entry = deviceCounts.get(dev.license_id as string) ?? { total: 0, active: 0 }
      entry.total += 1
      if (!dev.revoked) entry.active += 1
      deviceCounts.set(dev.license_id as string, entry)
    }
  }

  // 3b. Đếm Machine active theo license (Machine ≠ Browser Installation).
  const machineCounts = new Map<string, { active: number }>()
  if (licenseIds.length > 0) {
    const { data: machines, error: machErr } = await admin
      .from("machines")
      .select("license_id, revoked")
      .in("license_id", licenseIds)
    if (machErr) {
      console.error(`${FUNCTION_NAME}: machines query failed`, machErr.message)
      return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
    }
    for (const m of machines ?? []) {
      const entry = machineCounts.get(m.license_id as string) ?? { active: 0 }
      if (!m.revoked) entry.active += 1
      machineCounts.set(m.license_id as string, entry)
    }
  }

  // 4. Ghép DTO.
  const users = rows.map((p) => {
    const lic = p.license_id ? licensesById.get(p.license_id) : undefined
    const counts = p.license_id ? deviceCounts.get(p.license_id) : undefined
    const machCounts = p.license_id ? machineCounts.get(p.license_id) : undefined
    return {
      id: p.id,
      username: p.username,
      status: p.status,
      role: p.role,
      created_at: p.created_at,
      license: lic
        ? {
            id: lic.id,
            plan: lic.plan,
            status: lic.status,
            expires_at: lic.expires_at,
            session_mode: lic.session_mode,
            max_devices: lic.max_devices,
            max_browsers_per_device: lic.max_browsers_per_device,
            active_machine_count: machCounts?.active ?? 0,
            active_browser_installation_count: counts?.active ?? 0,
          }
        : null,
    }
  })

  return json(
    { success: true, users, total: count ?? users.length, limit, offset },
    200,
    headers,
  )
})
