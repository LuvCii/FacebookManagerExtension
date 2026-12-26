// ============================================================
// Admin Edge Function: list-devices  (BƯỚC 7A)
//
// Danh sách device cho AdminPanel — DTO TỐI THIỂU:
//   device: id, installation_id, label, revoked, first_seen_at, last_seen_at,
//           machine_id, machine_label (Browser Installation thuộc Machine nào),
//           created_at
//   owner:  username (qua licenses.id ← profiles.license_id), license plan/status
//   session: số session ACTIVE (revoked=false && chưa hết hạn) + expires_at
//           muộn nhất (admin biết phiên còn sống bao lâu).
//
// installation_id là uuid ngẫu nhiên do extension sinh (chrome.storage.local)
// — không phải thông tin định danh máy/person; trả nguyên văn cho admin để
// đối chiếu khi hỗ trợ khách. KHÔNG trả: license key, jti, ip, user_agent,
// bất kỳ token nào.
//
// BẢO MẬT: chỉ admin (requireAdmin). Phân trang limit/offset.
//
// Body: { limit?, offset? }
// ============================================================

import { json, readIntInRange, serveAdmin } from "../_shared/admin.ts"

const FUNCTION_NAME = "list-devices"

serveAdmin(FUNCTION_NAME, async (rawBody, { admin, headers }) => {
  const body = (rawBody ?? {}) as Record<string, unknown>

  const limit = body.limit === undefined ? 50 : readIntInRange(body.limit, 1, 200)
  const offset = body.offset === undefined ? 0 : readIntInRange(body.offset, 0, 1_000_000)
  if (!limit || offset === undefined) {
    return json({ success: false, code: "bad_request", message: "limit must be 1-200, offset >= 0." }, 400, headers)
  }

  // 1. Devices (trang hiện tại).
  const { data: devices, error: devErr, count } = await admin
    .from("devices")
    .select(
      "id, installation_id, label, revoked, first_seen_at, last_seen_at, created_at, license_id, machine_id",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1)
  if (devErr) {
    console.error(`${FUNCTION_NAME}: devices query failed`, devErr.message)
    return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
  }
  const rows = devices ?? []

  // 2. Licenses liên quan (plan/status cho context — KHÔNG select key).
  const licenseIds = [...new Set(rows.map((d) => d.license_id).filter((v): v is string => !!v))]
  const licensesById = new Map<string, { id: string; plan: string | null; status: string }>()
  if (licenseIds.length > 0) {
    const { data: licenses, error: licErr } = await admin
      .from("licenses")
      .select("id, plan, status")
      .in("id", licenseIds)
    if (licErr) {
      console.error(`${FUNCTION_NAME}: licenses query failed`, licErr.message)
      return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
    }
    for (const lic of licenses ?? []) {
      licensesById.set(lic.id as string, lic as { id: string; plan: string | null; status: string })
    }
  }

  // 3. Username theo license (quan hệ ngược: profiles.license_id → licenses.id).
  const usernamesByLicense = new Map<string, string>()
  if (licenseIds.length > 0) {
    const { data: profiles, error: profErr } = await admin
      .from("profiles")
      .select("username, license_id")
      .in("license_id", licenseIds)
    if (profErr) {
      console.error(`${FUNCTION_NAME}: profiles query failed`, profErr.message)
      return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
    }
    for (const prof of profiles ?? []) {
      if (prof.license_id && !usernamesByLicense.has(prof.license_id)) {
        usernamesByLicense.set(prof.license_id, prof.username as string)
      }
    }
  }

  // 4. Session ACTIVE của các device này (revoked=false, chưa hết hạn).
  const deviceIds = rows.map((d) => d.id as string)
  const sessionsByDevice = new Map<string, { active: number; latest_expires_at: string | null }>()
  if (deviceIds.length > 0) {
    const { data: sessions, error: sessErr } = await admin
      .from("sessions")
      .select("device_id, expires_at")
      .in("device_id", deviceIds)
      .eq("revoked", false)
    if (sessErr) {
      console.error(`${FUNCTION_NAME}: sessions query failed`, sessErr.message)
      return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
    }
    const now = Date.now()
    for (const sess of sessions ?? []) {
      const deviceId = sess.device_id as string
      const expiresAt = typeof sess.expires_at === "string" ? sess.expires_at : null
      // "Active" = chưa revoked VÀ chưa quá hạn sliding expiry.
      if (expiresAt && new Date(expiresAt).getTime() <= now) continue
      const entry = sessionsByDevice.get(deviceId) ?? { active: 0, latest_expires_at: null }
      entry.active += 1
      if (expiresAt && (!entry.latest_expires_at || expiresAt > entry.latest_expires_at)) {
        entry.latest_expires_at = expiresAt
      }
      sessionsByDevice.set(deviceId, entry)
    }
  }

  // 4b. Machine label theo machine_id (devices.machine_id → machines.id).
  const machineIds = [...new Set(rows.map((d) => d.machine_id).filter((v): v is string => !!v))]
  const machinesById = new Map<string, { id: string; name: string | null }>()
  if (machineIds.length > 0) {
    const { data: machines, error: machErr } = await admin
      .from("machines")
      .select("id, name")
      .in("id", machineIds)
    if (machErr) {
      console.error(`${FUNCTION_NAME}: machines query failed`, machErr.message)
      return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
    }
    for (const m of machines ?? []) {
      machinesById.set(m.id as string, m as { id: string; name: string | null })
    }
  }

  // 5. Ghép DTO.
  const devicesDto = rows.map((d) => {
    const lic = d.license_id ? licensesById.get(d.license_id) : undefined
    const sess = sessionsByDevice.get(d.id as string)
    return {
      id: d.id,
      installation_id: d.installation_id,
      label: d.label,
      machine_id: (d.machine_id as string | null) ?? null,
      machine_label: (d.machine_id ? machinesById.get(d.machine_id as string)?.name : null) ?? null,
      revoked: d.revoked,
      first_seen_at: d.first_seen_at,
      last_seen_at: d.last_seen_at,
      created_at: d.created_at,
      username: d.license_id ? usernamesByLicense.get(d.license_id) ?? null : null,
      license: lic ? { id: lic.id, plan: lic.plan, status: lic.status } : null,
      active_sessions: sess?.active ?? 0,
      latest_session_expires_at: sess?.latest_expires_at ?? null,
    }
  })

  return json(
    { success: true, devices: devicesDto, total: count ?? devicesDto.length, limit, offset },
    200,
    headers,
  )
})
