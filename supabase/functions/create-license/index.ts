// ============================================================
// Admin Edge Function: create-license  (BƯỚC 7A)
//
// Tạo license MỚI, chưa gán cho ai (profiles.license_id sẽ nối sau qua
// assign-license, hoặc create-user tự tạo license riêng).
//
// BẢO MẬT:
//   * Chỉ admin (requireAdmin). Key xử lý hoàn toàn server-side: admin có thể
//     tự cung cấp key (vd key đã bán trước) hoặc để server sinh crypto-random.
//   * Key chỉ được trả về cho admin ở response tạo mới — không log.
//
// Body: { key?, plan?, expiresAt?, status?, sessionMode?, maxDevices?, maxBrowsersPerDevice?, notes? }
// ============================================================

import {
  generateLicenseKey,
  isSessionMode,
  isLicenseStatus,
  json,
  readExpiresAt,
  readIntInRange,
  readStringInRange,
  serveAdmin,
} from "../_shared/admin.ts"

const FUNCTION_NAME = "create-license"

const KEY_RE = /^[A-Za-z0-9_-]{8,64}$/

serveAdmin(FUNCTION_NAME, async (rawBody, { admin, headers }) => {
  const body = (rawBody ?? {}) as Record<string, unknown>

  // key: optional — nếu admin cung cấp thì validate format, không thì sinh mới.
  let key: string
  if (body.key === undefined || body.key === null) {
    key = generateLicenseKey()
  } else {
    const provided = readStringInRange(body.key, 8, 64)
    if (!provided || !KEY_RE.test(provided)) {
      return json(
        { success: false, code: "bad_request", message: "key must be 8-64 chars of [A-Za-z0-9_-] (omit to auto-generate)." },
        400,
        headers,
      )
    }
    key = provided
  }

  const plan = body.plan === undefined ? "standard" : readStringInRange(body.plan, 1, 50)
  if (!plan) {
    return json({ success: false, code: "bad_request", message: "plan must be a string <= 50 chars." }, 400, headers)
  }

  const status = body.status === undefined ? "active" : body.status
  if (!isLicenseStatus(status)) {
    return json(
      { success: false, code: "bad_request", message: "status must be active | disabled | expired | revoked." },
      400,
      headers,
    )
  }

  const sessionMode =
    body.sessionMode === undefined ? "per_installation" : body.sessionMode
  if (!isSessionMode(sessionMode)) {
    return json(
      { success: false, code: "bad_request", message: "sessionMode must be per_installation | per_license." },
      400,
      headers,
    )
  }

  const maxDevices =
    body.maxDevices === undefined ? 1 : readIntInRange(body.maxDevices, 1, 100)
  if (!maxDevices) {
    return json({ success: false, code: "bad_request", message: "maxDevices must be an integer 1-100." }, 400, headers)
  }

  const maxBrowsersPerDevice =
    body.maxBrowsersPerDevice === undefined ? 3 : readIntInRange(body.maxBrowsersPerDevice, 1, 100)
  if (!maxBrowsersPerDevice) {
    return json({ success: false, code: "bad_request", message: "maxBrowsersPerDevice must be an integer 1-100." }, 400, headers)
  }

  const expiresAt = readExpiresAt(body.expiresAt)
  if (expiresAt.kind === "invalid") {
    return json({ success: false, code: "bad_request", message: "expiresAt must be an ISO date string or null." }, 400, headers)
  }
  const expiresAtIso = expiresAt.kind === "date" ? expiresAt.iso : null

  const notes =
    body.notes === undefined ? null : readStringInRange(body.notes, 1, 500) ?? null

  const { data: license, error: licErr } = await admin
    .from("licenses")
    .insert({
      key,
      plan,
      session_mode: sessionMode,
      max_devices: maxDevices,
      ...(maxBrowsersPerDevice !== null ? { max_browsers_per_device: maxBrowsersPerDevice } : {}),
      status,
      expires_at: expiresAtIso,
      notes,
    })
    .select("id, key, plan, status, expires_at, session_mode, max_devices, max_browsers_per_device, created_at")
    .single()

  if (licErr || !license) {
    const msg = licErr?.message ?? ""
    if (/duplicate key|licenses_key_unique/i.test(msg)) {
      return json(
        { success: false, code: "license_key_exists", message: "A license with this key already exists." },
        409,
        headers,
      )
    }
    console.error(`${FUNCTION_NAME}: license insert failed`, msg)
    return json({ success: false, code: "server_error", message: "Failed to create license." }, 500, headers)
  }

  // DTO: key trả về MỘT LẦN cho admin lúc tạo (không log, không lộ ở endpoint khác).
  return json({ success: true, license }, 200, headers)
})
