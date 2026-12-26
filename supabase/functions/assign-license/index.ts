// ============================================================
// Admin Edge Function: assign-license  (BƯỚC 7A)
//
// Gán license cho user: profiles.license_id = licenses.id.
//
// BẢO MẬT:
//   * Chỉ admin (requireAdmin). User thường KHÔNG thể tự gán license cho mình
//     (RLS profiles không có policy update; function này chặn role != admin).
//   * Không tin license_id/username từ user thường — caller đã được xác minh
//     là admin từ JWT, body chỉ là nghiệp vụ.
//   * License key (nếu admin dùng để chỉ định) chỉ xử lý server-side,
//     không trả về trong response.
//   * Mặc định từ chối nếu license đang gán cho profile KHÁC (chống gán đè
//     nhầm); admin có thể override bằng force = true.
//
// Body: { username? | userId?, licenseId? | licenseKey?, force? }
// ============================================================

import {
  isUuid,
  json,
  readStringInRange,
  serveAdmin,
} from "../_shared/admin.ts"

const FUNCTION_NAME = "assign-license"

serveAdmin(FUNCTION_NAME, async (rawBody, { admin, headers }) => {
  const body = (rawBody ?? {}) as Record<string, unknown>
  const force = body.force === true

  // ----- Resolve profile theo userId (uuid) hoặc username -----
  let profileQuery = admin
    .from("profiles")
    .select("id, username, license_id")
  if (isUuid(body.userId)) {
    profileQuery = profileQuery.eq("id", body.userId)
  } else {
    const username = readStringInRange(body.username, 3, 50)?.toLowerCase()
    if (!username) {
      return json(
        { success: false, code: "bad_request", message: "Provide userId (uuid) or username (3-50 chars)." },
        400,
        headers,
      )
    }
    profileQuery = profileQuery.eq("username", username)
  }
  const { data: profile, error: profileErr } = await profileQuery.maybeSingle()
  if (profileErr) {
    console.error(`${FUNCTION_NAME}: profile query failed`, profileErr.message)
    return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
  }
  if (!profile) {
    return json({ success: false, code: "user_not_found", message: "User not found." }, 404, headers)
  }

  // ----- Resolve license theo licenseId (uuid) hoặc licenseKey -----
  let licenseQuery = admin
    .from("licenses")
    .select("id, plan, status, expires_at, session_mode, max_devices, max_browsers_per_device")
  if (isUuid(body.licenseId)) {
    licenseQuery = licenseQuery.eq("id", body.licenseId)
  } else {
    const licenseKey = readStringInRange(body.licenseKey, 8, 64)
    if (!licenseKey) {
      return json(
        { success: false, code: "bad_request", message: "Provide licenseId (uuid) or licenseKey (8-64 chars)." },
        400,
        headers,
      )
    }
    licenseQuery = licenseQuery.eq("key", licenseKey)
  }
  const { data: license, error: licErr } = await licenseQuery.maybeSingle()
  if (licErr) {
    console.error(`${FUNCTION_NAME}: license query failed`, licErr.message)
    return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
  }
  if (!license) {
    return json({ success: false, code: "license_not_found", message: "License not found." }, 404, headers)
  }

  // ----- Chống gán đè: license đang thuộc profile khác? -----
  const { data: currentHolders, error: holdersErr } = await admin
    .from("profiles")
    .select("id, username")
    .eq("license_id", license.id)
    .limit(5)
  if (holdersErr) {
    console.error(`${FUNCTION_NAME}: holders query failed`, holdersErr.message)
    return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
  }
  const otherHolders = (currentHolders ?? []).filter((p) => p.id !== profile.id)
  if (otherHolders.length > 0 && !force) {
    return json(
      {
        success: false,
        code: "license_already_assigned",
        message: `License is currently assigned to ${otherHolders.length} other user(s). Re-send with force=true to reassign.`,
        current_holders: otherHolders.map((p) => p.username),
      },
      409,
      headers,
    )
  }

  // ----- Gán -----
  const { data: updated, error: updErr } = await admin
    .from("profiles")
    .update({ license_id: license.id })
    .eq("id", profile.id)
    .select("id, username, license_id")
    .maybeSingle()
  if (updErr || !updated) {
    console.error(`${FUNCTION_NAME}: assign update failed`, updErr?.message)
    return json({ success: false, code: "server_error", message: "Failed to assign license." }, 500, headers)
  }

  // DTO tối thiểu — KHÔNG kèm license key.
  return json(
    {
      success: true,
      user: { id: updated.id, username: updated.username },
      license: {
        id: license.id,
        plan: license.plan,
        status: license.status,
        expires_at: license.expires_at,
        session_mode: license.session_mode,
        max_devices: license.max_devices,
        max_browsers_per_device: license.max_browsers_per_device,
      },
      forced: otherHolders.length > 0,
    },
    200,
    headers,
  )
})
