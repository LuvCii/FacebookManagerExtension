// ============================================================
// Admin Edge Function: update-license  (BƯỚC 7A)
//
// Admin đổi trạng thái/chính sách license:
//   status: active | disabled | expired | revoked
//   expires_at (ISO hoặc null = vô thời hạn), plan, device_limit_mode,
//   max_devices, notes.
//
// ENFORCEMENT (không cần client hợp tác):
//   * verify-license / register-device / session-heartbeat đều đọc license
//     status + expires_at MỖI LẦN gọi → đổi status có hiệu lực ngay ở nhịp
//     kiểm tra kế tiếp (app mở gate / heartbeat ≤ 10 phút).
//   * Riêng khi chuyển status sang revoked/disabled/expired: revoke luôn mọi
//     session active của license để đá phiên đang chạy NGAY ở heartbeat
//     kế tiếp (session_revoked), không chờ hết TTL.
//
// BẢO MẬT: chỉ admin (requireAdmin); validate server-side toàn bộ; không trả
// license key trong response (admin đã có key lúc create nếu cần).
//
// Body: { licenseId, status?, expiresAt?, plan?, deviceLimitMode?, maxDevices?, notes? }
// ============================================================

import {
  isDeviceLimitMode,
  isLicenseStatus,
  isUuid,
  json,
  readExpiresAt,
  readIntInRange,
  readStringInRange,
  serveAdmin,
} from "../_shared/admin.ts"

const FUNCTION_NAME = "update-license"

serveAdmin(FUNCTION_NAME, async (rawBody, { admin, headers }) => {
  const body = (rawBody ?? {}) as Record<string, unknown>

  if (!isUuid(body.licenseId)) {
    return json({ success: false, code: "bad_request", message: "licenseId (uuid) is required." }, 400, headers)
  }

  // ----- Đọc license hiện tại (tồn tại + giá trị effective để validate chéo) -----
  const { data: existing, error: findErr } = await admin
    .from("licenses")
    .select("id, plan, status, expires_at, device_limit_mode, max_devices")
    .eq("id", body.licenseId)
    .maybeSingle()
  if (findErr) {
    console.error(`${FUNCTION_NAME}: license query failed`, findErr.message)
    return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
  }
  if (!existing) {
    return json({ success: false, code: "license_not_found", message: "License not found." }, 404, headers)
  }

  // ----- Validate + gom các field cần đổi (chỉ field có trong body) -----
  const patch: Record<string, unknown> = {}

  if (body.status !== undefined) {
    if (!isLicenseStatus(body.status)) {
      return json(
        { success: false, code: "bad_request", message: "status must be active | disabled | expired | revoked." },
        400,
        headers,
      )
    }
    patch.status = body.status
  }

  if (body.plan !== undefined) {
    const plan = readStringInRange(body.plan, 1, 50)
    if (!plan) {
      return json({ success: false, code: "bad_request", message: "plan must be a string <= 50 chars." }, 400, headers)
    }
    patch.plan = plan
  }

  if (body.deviceLimitMode !== undefined) {
    if (!isDeviceLimitMode(body.deviceLimitMode)) {
      return json(
        { success: false, code: "bad_request", message: "deviceLimitMode must be one_machine | one_machine_multi_browser | one_session." },
        400,
        headers,
      )
    }
    patch.device_limit_mode = body.deviceLimitMode
  }

  if (body.maxDevices !== undefined) {
    const maxDevices = readIntInRange(body.maxDevices, 1, 100)
    if (!maxDevices) {
      return json({ success: false, code: "bad_request", message: "maxDevices must be an integer 1-100." }, 400, headers)
    }
    patch.max_devices = maxDevices
  }

  if (body.expiresAt !== undefined) {
    const expiresAt = readExpiresAt(body.expiresAt)
    if (expiresAt.kind === "invalid" || expiresAt.kind === "absent") {
      return json({ success: false, code: "bad_request", message: "expiresAt must be an ISO date string or null (unlimited)." }, 400, headers)
    }
    patch.expires_at = expiresAt.kind === "null" ? null : expiresAt.iso
  }

  if (body.notes !== undefined) {
    const notes =
      body.notes === null ? null : readStringInRange(body.notes, 1, 500)
    if (body.notes !== null && !notes) {
      return json({ success: false, code: "bad_request", message: "notes must be a string <= 500 chars or null." }, 400, headers)
    }
    patch.notes = notes
  }

  if (Object.keys(patch).length === 0) {
    return json({ success: false, code: "bad_request", message: "Nothing to update." }, 400, headers)
  }

  // ----- Validate chéo theo CHECK constraint của DB (báo lỗi rõ trước khi chạm DB) -----
  const effectiveMode = (patch.device_limit_mode ?? existing.device_limit_mode) as string
  const effectiveMax = (patch.max_devices ?? existing.max_devices) as number
  if (effectiveMode === "one_machine" && effectiveMax !== 1) {
    return json(
      { success: false, code: "bad_request", message: "deviceLimitMode one_machine requires max_devices = 1 (constraint licenses_one_machine_single)." },
      400,
      headers,
    )
  }

  // ----- Update -----
  const { data: updated, error: updErr } = await admin
    .from("licenses")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", existing.id)
    .select("id, plan, status, expires_at, device_limit_mode, max_devices")
    .maybeSingle()
  if (updErr || !updated) {
    console.error(`${FUNCTION_NAME}: update failed`, updErr?.message)
    return json({ success: false, code: "server_error", message: "Failed to update license." }, 500, headers)
  }

  // ----- Chuyển sang trạng thái không-active → đá mọi session active -----
  let revokedSessions = 0
  const newStatus = updated.status as string
  const oldStatus = existing.status as string
  if (newStatus !== oldStatus && newStatus !== "active") {
    const { data: revokedRows, error: revErr } = await admin
      .from("sessions")
      .update({ revoked: true })
      .eq("license_id", updated.id)
      .eq("revoked", false)
      .select("id")
    if (revErr) {
      // License đã đổi status — session sẽ bị chặn ở heartbeat kế tiếp anyway
      // (heartbeat tự kiểm tra license status). Log để vận hành xử lý tiếp.
      console.error(`${FUNCTION_NAME}: session revoke failed`, revErr.message)
    } else {
      revokedSessions = revokedRows?.length ?? 0
    }
  }

  return json(
    { success: true, license: updated, revoked_sessions: revokedSessions },
    200,
    headers,
  )
})
