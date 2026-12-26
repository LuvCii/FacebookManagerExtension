// ============================================================
// Admin Edge Function: revoke-device  (BƯỚC 7A)
//
// Thu hồi một device: devices.revoked = true + revoke MỌI session active
// của device đó. Hiệu lực theo logic BƯỚC 6:
//   * heartbeat kế tiếp của máy đó → refresh_device_session thấy
//     session revoked/device revoked → trả `session_revoked`/`device_revoked`
//     → client block app.
//   * register-device lại → RPC trả device.revoked = true → `device_revoked`.
//   (device đã revoked KHÔNG được đếm vào max_devices — theo register_device
//   RPC của BƯỚC 6, nên admin có thể cấp lại slot bằng cách user đổi
//   installation? KHÔNG — installation_id ổn định; muốn giải phóng vĩnh viễn
//   thì admin xoá row device, ngoài phạm vi function này.)
//
// BẢO MẬT: chỉ admin (requireAdmin); deviceId là dữ liệu nghiệp vụ, không
// phải identity — identity của người THAO TÁC luôn từ JWT.
//
// Body: { deviceId }
// ============================================================

import { isUuid, json, serveAdmin } from "../_shared/admin.ts"

const FUNCTION_NAME = "revoke-device"

serveAdmin(FUNCTION_NAME, async (rawBody, { admin, headers }) => {
  const body = (rawBody ?? {}) as Record<string, unknown>

  if (!isUuid(body.deviceId)) {
    return json({ success: false, code: "bad_request", message: "deviceId (uuid) is required." }, 400, headers)
  }
  const deviceId = body.deviceId

  const { data: device, error: devErr } = await admin
    .from("devices")
    .select("id, license_id, installation_id, revoked")
    .eq("id", deviceId)
    .maybeSingle()
  if (devErr) {
    console.error(`${FUNCTION_NAME}: device query failed`, devErr.message)
    return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
  }
  if (!device) {
    return json({ success: false, code: "device_not_found", message: "Device not found." }, 404, headers)
  }

  // 1. Đánh dấu device revoked (idempotent — đã revoked thì bỏ qua).
  if (!device.revoked) {
    const { error: updErr } = await admin
      .from("devices")
      .update({ revoked: true })
      .eq("id", deviceId)
    if (updErr) {
      console.error(`${FUNCTION_NAME}: device revoke failed`, updErr.message)
      return json({ success: false, code: "server_error", message: "Failed to revoke device." }, 500, headers)
    }
  }

  // 2. Revoke toàn bộ session active của device → heartbeat kế tiếp bị chặn ngay.
  const { data: revokedRows, error: sessErr } = await admin
    .from("sessions")
    .update({ revoked: true })
    .eq("device_id", deviceId)
    .eq("revoked", false)
    .select("id")
  if (sessErr) {
    // Device đã revoked — register-device/heartbeat vẫn chặn theo device,
    // nhưng log để vận hành biết session chưa được đánh dấu.
    console.error(`${FUNCTION_NAME}: session revoke failed`, sessErr.message)
  }

  return json(
    {
      success: true,
      device_id: deviceId,
      already_revoked: device.revoked,
      revoked_sessions: revokedRows?.length ?? 0,
    },
    200,
    headers,
  )
})
