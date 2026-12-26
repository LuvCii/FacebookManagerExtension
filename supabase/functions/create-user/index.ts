// ============================================================
// Admin Edge Function: create-user  (BƯỚC 7A)
//
// Admin tạo user mới + license đi kèm, đúng chuỗi quan hệ schema:
//   auth.users (Supabase Auth quản lý password — KHÔNG lưu plaintext ở đâu khác)
//     → trigger handle_new_user tạo profiles (role mặc định 'user')
//     → licenses (key sinh server-side)
//     → profiles.license_id = licenses.id
//
// BẢO MẬT:
//   * Chỉ admin gọi được (requireAdmin: JWT → profiles.role = 'admin').
//   * Password đi thẳng vào Supabase Auth (auth.admin.createUser), không log,
//     không trả về, không lưu vào profiles/licenses.
//   * License key của user mới được trả về MỘT LẦN cho admin (admin cần để
//     bàn giao); endpoint này không bao giờ expose key của license khác.
//   * Có cleanup: nếu bước sau fail thì xoá user/license vừa tạo (best-effort).
//
// Body: { username, password, plan?, expiresAt?, sessionMode?, maxDevices?, maxBrowsersPerDevice?, notes? }
// ============================================================

import {
  generateLicenseKey,
  isSessionMode,
  json,
  readExpiresAt,
  readIntInRange,
  readStringInRange,
  serveAdmin,
} from "../_shared/admin.ts"

const FUNCTION_NAME = "create-user"

const USERNAME_RE = /^[a-z0-9._-]{3,50}$/
const AUTH_EMAIL_DOMAIN = "auth.facebook-manager.local"

serveAdmin(FUNCTION_NAME, async (rawBody, { admin, headers }) => {
  const body = (rawBody ?? {}) as Record<string, unknown>

  // ----- Validate input (biên duy nhất tin dữ liệu client: admin đã xác thực) -----
  const usernameRaw = readStringInRange(body.username, 3, 50)
  const username = usernameRaw?.toLowerCase()
  if (!username || !USERNAME_RE.test(username)) {
    return json(
      { success: false, code: "bad_request", message: "username must be 3-50 chars: lowercase letters, digits, dot, underscore, dash." },
      400,
      headers,
    )
  }

  const password = readStringInRange(body.password, 8, 128)
  if (!password) {
    return json(
      { success: false, code: "bad_request", message: "password must be 8-128 characters." },
      400,
      headers,
    )
  }

  const plan = body.plan === undefined ? "standard" : readStringInRange(body.plan, 1, 50)
  if (!plan) {
    return json({ success: false, code: "bad_request", message: "plan must be a string <= 50 chars." }, 400, headers)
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

  // ----- 1. Tạo auth user (password do Supabase Auth xử lý/băm) -----
  const email = `${username}@${AUTH_EMAIL_DOMAIN}`
  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { username },
  })
  if (createErr || !created?.user?.id) {
    const msg = createErr?.message ?? ""
    if (/already been registered|duplicate key|profiles_username_unique/i.test(msg)) {
      return json(
        { success: false, code: "username_taken", message: "Username already exists." },
        409,
        headers,
      )
    }
    console.error(`${FUNCTION_NAME}: createUser failed`, msg)
    return json({ success: false, code: "server_error", message: "Failed to create auth user." }, 500, headers)
  }
  const userId = created.user.id

  // ----- 2. Tạo license (key sinh server-side, không nhận từ client) -----
  const { data: license, error: licErr } = await admin
    .from("licenses")
    .insert({
      key: generateLicenseKey(),
      plan,
      session_mode: sessionMode,
      max_devices: maxDevices,
      ...(maxBrowsersPerDevice !== null ? { max_browsers_per_device: maxBrowsersPerDevice } : {}),
      status: "active",
      expires_at: expiresAtIso,
      notes,
    })
    .select("id, key, plan, status, expires_at, session_mode, max_devices, max_browsers_per_device")
    .single()
  if (licErr || !license) {
    console.error(`${FUNCTION_NAME}: license insert failed`, licErr?.message)
    // rollback best-effort
    await admin.auth.admin.deleteUser(userId)
    return json({ success: false, code: "server_error", message: "Failed to create license." }, 500, headers)
  }

  // ----- 3. Nối profiles.license_id → licenses.id -----
  // Profile do trigger handle_new_user tạo khi auth.users insert.
  const { data: linked, error: linkErr } = await admin
    .from("profiles")
    .update({ license_id: license.id })
    .eq("id", userId)
    .select("id, username")
    .maybeSingle()
  if (linkErr || !linked) {
    console.error(`${FUNCTION_NAME}: profile link failed`, linkErr?.message ?? "profile row missing")
    // rollback best-effort
    await admin.from("licenses").delete().eq("id", license.id)
    await admin.auth.admin.deleteUser(userId)
    return json({ success: false, code: "server_error", message: "Failed to link profile to license." }, 500, headers)
  }

  // ----- 4. DTO tối thiểu. `license.key` chỉ trả cho admin, một lần lúc tạo. -----
  return json(
    {
      success: true,
      user: { id: userId, username: linked.username, email },
      license: {
        id: license.id,
        key: license.key,
        plan: license.plan,
        status: license.status,
        expires_at: license.expires_at,
        session_mode: license.session_mode,
        max_devices: license.max_devices,
        max_browsers_per_device: license.max_browsers_per_device,
      },
    },
    200,
    headers,
  )
})
