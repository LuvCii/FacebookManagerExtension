import { isUuid, json, serveAdmin } from "../_shared/admin.ts"

const FUNCTION_NAME = "delete-user"

serveAdmin(FUNCTION_NAME, async (rawBody, { admin, headers }) => {
  const body = (rawBody ?? {}) as Record<string, unknown>
  if (!isUuid(body.userId)) {
    return json({ success: false, code: "bad_request", message: "userId (uuid) is required." }, 400, headers)
  }

  const { data: profile, error: profileErr } = await admin
    .from("profiles")
    .select("id, license_id")
    .eq("id", body.userId)
    .maybeSingle()
  if (profileErr) {
    console.error(`${FUNCTION_NAME}: profile query failed`, profileErr.message)
    return json({ success: false, code: "server_error", message: "Database error." }, 500, headers)
  }
  if (!profile) {
    return json({ success: false, code: "user_not_found", message: "User not found." }, 404, headers)
  }

  if (profile.license_id) {
    const { error: licenseErr } = await admin
      .from("licenses")
      .delete()
      .eq("id", profile.license_id)
    if (licenseErr) {
      console.error(`${FUNCTION_NAME}: license delete failed`, licenseErr.message)
      return json({ success: false, code: "server_error", message: "Failed to delete user data." }, 500, headers)
    }
  }

  const { error: authErr } = await admin.auth.admin.deleteUser(profile.id)
  if (authErr) {
    console.error(`${FUNCTION_NAME}: auth user delete failed`, authErr.message)
    return json({ success: false, code: "server_error", message: "Failed to delete user." }, 500, headers)
  }

  return json({ success: true, user_id: profile.id }, 200, headers)
})
