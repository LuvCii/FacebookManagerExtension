// ============================================================
// Admin Edge Function: revoke-machine  (BƯỚC 8 — Machine layer)
//
// Thu hồi một Machine và cascade ATOMIC trong cùng transaction:
//   Machine            → revoked = true
//   Browser Installations (devices) thuộc machine → revoked = true
//   Sessions thuộc các browser đó                 → revoked = true
//
// Chỉ admin. Gọi RPC `revoke_machine(p_license_id, p_machine_id)` đã tồn
// tại trong A1 — admin validate machine thuộc license server-side.
//
// Body: { machineId }
// KHÔNG nhận licenseId từ client — licenseId được verify từ machine row.
//
// BẢO MẬT: chỉ admin (requireAdmin); machineId là dữ liệu nghiệp vụ.
// ============================================================

import { isUuid, json, serveAdmin } from "../_shared/admin.ts"

const FUNCTION_NAME = "revoke-machine"

serveAdmin(FUNCTION_NAME, async (rawBody, { admin, headers }) => {
  const body = (rawBody ?? {}) as Record<string, unknown>

  if (!isUuid(body.machineId)) {
    return json({ success: false, code: "bad_request", message: "machineId (uuid) is required." }, 400, headers)
  }
  const machineId = body.machineId as string

  const { data: machine, error: machErr } = await admin
    .from("machines")
    .select("id, license_id, revoked")
    .eq("id", machineId)
    .maybeSingle()
  if (machErr) {
    console.error(`${FUNCTION_NAME}: machine query failed`, machErr.message)
    return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
  }
  if (!machine) {
    return json({ success: false, code: "machine_not_found", message: "Machine not found." }, 404, headers)
  }
  if (machine.revoked) {
    return json({ success: true, machine: { id: machine.id, revoked: true } }, 200, headers)
  }

  const licenseId = machine.license_id as string
  const { data: revokedMachine, error: rpcErr } = await admin.rpc("revoke_machine", {
    p_license_id: licenseId,
    p_machine_id: machineId,
  })
  if (rpcErr) {
    if (rpcErr.message === "machine_not_found" || rpcErr.message === "license_not_found") {
      return json({ success: false, code: "machine_not_found", message: "Machine not found for this license." }, 404, headers)
    }
    console.error(`${FUNCTION_NAME}: revoke_machine rpc failed`, rpcErr.message)
    return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
  }

  const result = revokedMachine as { id: string; revoked: boolean } | null
  return json({ success: true, machine: result ?? { id: machineId, revoked: true } }, 200, headers)
})
