import { useCallback, useEffect, useState } from "react"
import {
  ChevronLeft,
  ChevronRight,
  Key,
  Monitor,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react"
import { Button } from "../../components/ui/Button"
import { Select } from "../../components/ui/Select"
import {
  assignLicense,
  createLicense,
  createUser,
  deleteUser,
  listDevices,
  listUsers,
  revokeDevice,
  updateLicense,
  AdminApiError,
} from "../../services/adminService"
import type {
  AdminDevice,
  AdminUser,
  AssignLicenseInput,
  CreateLicenseInput,
  CreateUserInput,
  SessionMode,
  LicenseStatus,
  UpdateLicenseInput,
} from "../../types/admin"
import { SESSION_MODES, LICENSE_STATUSES } from "../../types/admin"
import {
  ErrorNote,
  Field,
  LicenseKeyReveal,
  LicenseStatusBadge,
  Modal,
  ProfileStatusBadge,
  RoleBadge,
  AdminStatCard,
  TableSkeleton,
  datetimeLocalToIso,
  formatDateTime,
  formatExpiry,
  inputClass,
  textareaClass,
} from "./shared"

const PAGE_SIZE = 20

type Tab = "users" | "devices"

function errMsg(e: unknown): string {
  return e instanceof AdminApiError ? e.message : "Thao tác thất bại. Vui lòng thử lại."
}

const SESSION_MODE_LABELS: Record<SessionMode, string> = {
  per_installation: "Mỗi trình duyệt một phiên",
  per_license: "Một phiên toàn license",
}

// ---------------------------------------------------------------------------
// Tab: Users
// ---------------------------------------------------------------------------

function UsersTab() {
  const [users, setUsers] = useState<AdminUser[]>([])
  const [total, setTotal] = useState(0)
  const [offset, setOffset] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [showCreate, setShowCreate] = useState(false)
  const [showAssign, setShowAssign] = useState<AdminUser | null>(null)
  const [showUpdateLicense, setShowUpdateLicense] = useState<AdminUser | null>(null)
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null)
  const [revealedKey, setRevealedKey] = useState<string | null>(null)

  const load = useCallback(
    async (o: number) => {
      setLoading(true)
      setError(null)
      try {
        const res = await listUsers({ limit: PAGE_SIZE, offset: o })
        setUsers(res.users)
        setTotal(res.total)
        setOffset(o)
      } catch (e) {
        setError(errMsg(e))
      } finally {
        setLoading(false)
      }
    },
    [],
  )

  useEffect(() => {
    void load(0)
  }, [load])

  const handleDelete = async (user: AdminUser) => {
    if (!window.confirm(`Bạn có chắc muốn xóa user "${user.username}"? Dữ liệu license và thiết bị liên quan cũng sẽ bị xóa.`)) {
      return
    }
    setDeletingUserId(user.id)
    setError(null)
    try {
      await deleteUser(user.id)
      const nextOffset = users.length === 1 && offset > 0 ? offset - PAGE_SIZE : offset
      await load(nextOffset)
    } catch (e) {
      setError(errMsg(e))
    } finally {
      setDeletingUserId(null)
    }
  }

  const page = Math.floor(offset / PAGE_SIZE) + 1
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div>
      {revealedKey && (
        <div className="mb-4">
          <LicenseKeyReveal licenseKey={revealedKey} onDone={() => setRevealedKey(null)} />
        </div>
      )}

      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-muted">
          <Users className="h-4 w-4" />
          {total} người dùng
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => void load(offset)} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Tải lại
          </Button>
          <Button size="sm" onClick={() => setShowCreate(true)}>
            <UserPlus className="h-4 w-4" />
            Tạo người dùng
          </Button>
        </div>
      </div>

      <ErrorNote message={error} />

      {loading && users.length === 0 ? (
        <div className="rounded-card border border-line bg-surface">
          <TableSkeleton rows={6} cols={6} />
        </div>
      ) : users.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">Chưa có người dùng nào.</p>
      ) : (
        <div className="overflow-x-auto rounded-card border border-line">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line bg-app text-left text-xs font-medium text-muted">
                <th className="px-4 py-2.5">Username</th>
                <th className="px-4 py-2.5">Role</th>
                <th className="px-4 py-2.5">Trạng thái</th>
                <th className="px-4 py-2.5">License</th>
                <th className="px-4 py-2.5">Plan</th>
                <th className="px-4 py-2.5">Hết hạn</th>
                <th className="px-4 py-2.5">Máy / Trình duyệt</th>
                <th className="px-4 py-2.5">Tạo lúc</th>
                <th className="px-4 py-2.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-line last:border-0 hover:bg-app/50">
                  <td className="px-4 py-2.5 font-medium text-foreground">{u.username}</td>
                  <td className="px-4 py-2.5"><RoleBadge role={u.role} /></td>
                  <td className="px-4 py-2.5"><ProfileStatusBadge status={u.status} /></td>
                  <td className="px-4 py-2.5">
                    {u.license
                      ? <LicenseStatusBadge status={u.license.status} />
                      : <span className="text-faint">—</span>}
                  </td>
                  <td className="px-4 py-2.5 text-muted">{u.license?.plan ?? "—"}</td>
                  <td className="px-4 py-2.5 text-muted">{formatExpiry(u.license?.expires_at)}</td>
                  <td className="px-4 py-2.5 text-muted">
                    {u.license ? (
                      <span className="flex flex-col leading-tight">
                        <span>Máy: {u.license.active_machine_count}/{u.license.max_devices}</span>
                        <span className="text-faint">Duyệt: {u.license.active_browser_installation_count}</span>
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-muted">{formatDateTime(u.created_at)}</td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowAssign(u)}
                        title="Gán license"
                      >
                        <Key className="h-3.5 w-3.5" />
                        Gán
                      </Button>
                      {u.license && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setShowUpdateLicense(u)}
                          title="Cập nhật license"
                        >
                          <Shield className="h-3.5 w-3.5" />
                          Sửa
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleDelete(u)}
                        disabled={deletingUserId !== null || loading}
                        title="Xóa user"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {deletingUserId === u.id ? "Đang xóa..." : "Xóa"}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm text-muted">
          <span>Trang {page}/{totalPages}</span>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={offset === 0 || loading}
              onClick={() => void load(Math.max(0, offset - PAGE_SIZE))}
            >
              <ChevronLeft className="h-4 w-4" />
              Trước
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={offset + PAGE_SIZE >= total || loading}
              onClick={() => void load(offset + PAGE_SIZE)}
            >
              Sau
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {showCreate && (
        <CreateUserModal
          onClose={() => setShowCreate(false)}
          onCreated={(key) => {
            setShowCreate(false)
            setRevealedKey(key)
            void load(0)
          }}
        />
      )}

      {showAssign && (
        <AssignLicenseModal
          user={showAssign}
          onClose={() => setShowAssign(null)}
          onDone={() => {
            setShowAssign(null)
            void load(offset)
          }}
        />
      )}

      {showUpdateLicense && showUpdateLicense.license && (
        <UpdateLicenseModal
          user={showUpdateLicense as AdminUser & { license: NonNullable<AdminUser["license"]> }}
          onClose={() => setShowUpdateLicense(null)}
          onDone={() => {
            setShowUpdateLicense(null)
            void load(offset)
          }}
        />
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Tab: Devices
// ---------------------------------------------------------------------------

function DevicesTab() {
  const [devices, setDevices] = useState<AdminDevice[]>([])
  const [total, setTotal] = useState(0)
  const [offset, setOffset] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [revoking, setRevoking] = useState<string | null>(null)

  const load = useCallback(async (o: number) => {
    setLoading(true)
    setError(null)
    try {
      const res = await listDevices({ limit: PAGE_SIZE, offset: o })
      setDevices(res.devices)
      setTotal(res.total)
      setOffset(o)
    } catch (e) {
      setError(errMsg(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load(0)
  }, [load])

  const handleRevoke = async (d: AdminDevice) => {
    if (!window.confirm(`Thu hồi device "${d.label ?? d.installation_id}" của ${d.username ?? "—"}?`)) return
    setRevoking(d.id)
    try {
      await revokeDevice(d.id)
      void load(offset)
    } catch (e) {
      setError(errMsg(e))
    } finally {
      setRevoking(null)
    }
  }

  const page = Math.floor(offset / PAGE_SIZE) + 1
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-muted">
          <Monitor className="h-4 w-4" />
          {total} thiết bị
        </div>
        <Button variant="ghost" size="sm" onClick={() => void load(offset)} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Tải lại
        </Button>
      </div>

      <ErrorNote message={error} />

      {loading && devices.length === 0 ? (
        <div className="rounded-card border border-line bg-surface">
          <TableSkeleton rows={6} cols={6} />
        </div>
      ) : devices.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">Chưa có thiết bị nào.</p>
      ) : (
        <div className="overflow-x-auto rounded-card border border-line">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line bg-app text-left text-xs font-medium text-muted">
                <th className="px-4 py-2.5">Người dùng</th>
                <th className="px-4 py-2.5">Nhãn</th>
                <th className="px-4 py-2.5">Installation ID</th>
                <th className="px-4 py-2.5">License</th>
                <th className="px-4 py-2.5">Trạng thái</th>
                <th className="px-4 py-2.5">Sessions</th>
                <th className="px-4 py-2.5">Lần cuối</th>
                <th className="px-4 py-2.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {devices.map((d) => (
                <tr key={d.id} className="border-b border-line last:border-0 hover:bg-app/50">
                  <td className="px-4 py-2.5 font-medium text-foreground">{d.username ?? "—"}</td>
                  <td className="px-4 py-2.5 text-muted">{d.label ?? "—"}</td>
                  <td className="px-4 py-2.5">
                    <code className="text-xs text-faint">{d.installation_id.slice(0, 12)}…</code>
                  </td>
                  <td className="px-4 py-2.5">
                    {d.license
                      ? <LicenseStatusBadge status={d.license.status} />
                      : <span className="text-faint">—</span>}
                  </td>
                  <td className="px-4 py-2.5">
                    {d.revoked
                      ? <span className="text-danger text-xs font-medium">Đã thu hồi</span>
                      : <span className="text-success text-xs font-medium">Đang hoạt động</span>}
                  </td>
                  <td className="px-4 py-2.5 text-muted">{d.active_sessions}</td>
                  <td className="px-4 py-2.5 text-muted">{formatDateTime(d.last_seen_at)}</td>
                  <td className="px-4 py-2.5 text-right">
                    {!d.revoked && (
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={revoking === d.id}
                        onClick={() => void handleRevoke(d)}
                      >
                        {revoking === d.id ? "Đang thu hồi..." : "Thu hồi"}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm text-muted">
          <span>Trang {page}/{totalPages}</span>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={offset === 0 || loading}
              onClick={() => void load(Math.max(0, offset - PAGE_SIZE))}
            >
              <ChevronLeft className="h-4 w-4" />
              Trước
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={offset + PAGE_SIZE >= total || loading}
              onClick={() => void load(offset + PAGE_SIZE)}
            >
              Sau
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Modal: Tạo người dùng (+ license kèm theo)
// ---------------------------------------------------------------------------

function CreateUserModal({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: (licenseKey: string) => void
}) {
  const [form, setForm] = useState<CreateUserInput>({
    username: "",
    password: "",
    plan: "",
    sessionMode: "per_installation",
    maxDevices: 1,
    maxBrowsersPerDevice: 3,
    expiresAt: null,
    notes: "",
  })
  const [expiry, setExpiry] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const set = <K extends keyof CreateUserInput>(k: K, v: CreateUserInput[K]) =>
    setForm((f) => ({ ...f, [k]: v }))

  const submit = async () => {
    if (!form.username.trim() || !form.password.trim()) {
      setError("Username và password là bắt buộc.")
      return
    }
    setSaving(true)
    setError(null)
    try {
      const res = await createUser({
        ...form,
        username: form.username.trim(),
        plan: form.plan?.trim() || undefined,
        expiresAt: datetimeLocalToIso(expiry),
        notes: form.notes?.trim() || null,
      })
      onCreated(res.license.key)
    } catch (e) {
      setError(errMsg(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title="Tạo người dùng mới" onClose={onClose}>
      <div className="space-y-4">
        <Field label="Username *">
          <input
            className={inputClass}
            value={form.username}
            onChange={(e) => set("username", e.target.value)}
            placeholder="vd: nguyenvana"
            autoFocus
          />
        </Field>
        <Field label="Password *" hint="Tối thiểu 8 ký tự.">
          <input
            className={inputClass}
            type="password"
            value={form.password}
            onChange={(e) => set("password", e.target.value)}
            placeholder="••••••••"
          />
        </Field>
        <Field label="Plan">
          <input
            className={inputClass}
            value={form.plan ?? ""}
            onChange={(e) => set("plan", e.target.value)}
            placeholder="vd: basic, pro, enterprise"
          />
        </Field>
        <Field label="Chế độ phiên">
          <Select
            ariaLabel="Chế độ phiên"
            options={SESSION_MODES.map((mode) => ({ value: mode, label: SESSION_MODE_LABELS[mode] }))}
            value={form.sessionMode ?? "per_installation"}
            onChange={(e) => set("sessionMode", e.target.value as SessionMode)}
          />
        </Field>
        <Field label="Số Machine tối đa">
          <input
            className={inputClass}
            type="number"
            min={1}
            value={form.maxDevices ?? 1}
            onChange={(e) => set("maxDevices", Number(e.target.value))}
          />
        </Field>
        <Field label="Số trình duyệt tối đa / Machine">
          <input
            className={inputClass}
            type="number"
            min={1}
            value={form.maxBrowsersPerDevice ?? 3}
            onChange={(e) => set("maxBrowsersPerDevice", Number(e.target.value))}
          />
        </Field>
        <Field label="Hết hạn" hint="Bỏ trống = vô thời hạn.">
          <input
            className={inputClass}
            type="datetime-local"
            value={expiry}
            onChange={(e) => setExpiry(e.target.value)}
          />
        </Field>
        <Field label="Ghi chú">
          <textarea
            className={textareaClass}
            rows={2}
            value={form.notes ?? ""}
            onChange={(e) => set("notes", e.target.value)}
            placeholder="Ghi chú nội bộ (không hiển thị cho user)"
          />
        </Field>
        <ErrorNote message={error} />
        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Huỷ
          </Button>
          <Button onClick={() => void submit()} disabled={saving}>
            {saving ? "Đang tạo..." : "Tạo người dùng"}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

// ---------------------------------------------------------------------------
// Modal: Tạo license riêng (không kèm user)
// ---------------------------------------------------------------------------

function CreateLicenseModal({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: (licenseKey: string) => void
}) {
  const [form, setForm] = useState<CreateLicenseInput>({
    plan: "",
    status: "active",
    sessionMode: "per_installation",
    maxDevices: 1,
    maxBrowsersPerDevice: 3,
    expiresAt: null,
    notes: "",
  })
  const [expiry, setExpiry] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const set = <K extends keyof CreateLicenseInput>(k: K, v: CreateLicenseInput[K]) =>
    setForm((f) => ({ ...f, [k]: v }))

  const submit = async () => {
    setSaving(true)
    setError(null)
    try {
      const res = await createLicense({
        ...form,
        plan: form.plan?.trim() || undefined,
        sessionMode: form.sessionMode,
        maxDevices: form.maxDevices,
        maxBrowsersPerDevice: form.maxBrowsersPerDevice,
        expiresAt: datetimeLocalToIso(expiry),
        notes: form.notes?.trim() || null,
      })
      onCreated(res.license.key)
    } catch (e) {
      setError(errMsg(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title="Tạo license mới" onClose={onClose}>
      <div className="space-y-4">
        <Field label="Plan">
          <input
            className={inputClass}
            value={form.plan ?? ""}
            onChange={(e) => set("plan", e.target.value)}
            placeholder="vd: basic, pro"
            autoFocus
          />
        </Field>
        <Field label="Trạng thái">
          <Select
            ariaLabel="Trạng thái license"
            options={LICENSE_STATUSES.map((s) => ({
              value: s,
              label:
                s === "active" ? "Đang hoạt động"
                : s === "disabled" ? "Đã tắt"
                : s === "expired" ? "Hết hạn"
                : "Đã thu hồi",
            }))}
            value={form.status ?? "active"}
            onChange={(e) => set("status", e.target.value as LicenseStatus)}
          />
        </Field>
        <Field label="Chế độ phiên">
          <Select
            ariaLabel="Chế độ phiên"
            options={SESSION_MODES.map((mode) => ({ value: mode, label: SESSION_MODE_LABELS[mode] }))}
            value={form.sessionMode ?? "per_installation"}
            onChange={(e) => set("sessionMode", e.target.value as SessionMode)}
          />
        </Field>
        <Field label="Số Machine tối đa">
          <input
            className={inputClass}
            type="number"
            min={1}
            value={form.maxDevices ?? 1}
            onChange={(e) => set("maxDevices", Number(e.target.value))}
          />
        </Field>
        <Field label="Số trình duyệt tối đa / Machine">
          <input
            className={inputClass}
            type="number"
            min={1}
            value={form.maxBrowsersPerDevice ?? 3}
            onChange={(e) => set("maxBrowsersPerDevice", Number(e.target.value))}
          />
        </Field>
        <Field label="Hết hạn" hint="Bỏ trống = vô thời hạn.">
          <input
            className={inputClass}
            type="datetime-local"
            value={expiry}
            onChange={(e) => setExpiry(e.target.value)}
          />
        </Field>
        <Field label="Ghi chú">
          <textarea
            className={textareaClass}
            rows={2}
            value={form.notes ?? ""}
            onChange={(e) => set("notes", e.target.value)}
          />
        </Field>
        <ErrorNote message={error} />
        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={saving}>Huỷ</Button>
          <Button onClick={() => void submit()} disabled={saving}>
            {saving ? "Đang tạo..." : "Tạo license"}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

// ---------------------------------------------------------------------------
// Modal: Gán license cho user
// ---------------------------------------------------------------------------

function AssignLicenseModal({
  user,
  onClose,
  onDone,
}: {
  user: AdminUser
  onClose: () => void
  onDone: () => void
}) {
  const [input, setInput] = useState<AssignLicenseInput>({})
  const [mode, setMode] = useState<"id" | "key">("id")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [forced, setForced] = useState(false)

  const submit = async () => {
    const val = mode === "id" ? input.licenseId : input.licenseKey
    if (!val?.trim()) {
      setError(mode === "id" ? "License ID là bắt buộc." : "License key là bắt buộc.")
      return
    }
    setSaving(true)
    setError(null)
    try {
      const res = await assignLicense({
        userId: user.id,
        [mode === "id" ? "licenseId" : "licenseKey"]: val.trim(),
        force: forced,
      })
      if (res.forced && !forced) {
        setForced(true)
        setError("License đang được dùng bởi user khác. Tích 'Force' để thu hồi và gán lại.")
        setSaving(false)
        return
      }
      onDone()
    } catch (e) {
      if (e instanceof AdminApiError && e.code === "license_in_use") {
        setForced(true)
        setError("License đang được dùng bởi user khác. Tích 'Force' để thu hồi và gán lại.")
      } else {
        setError(errMsg(e))
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title={`Gán license cho "${user.username}"`} onClose={onClose}>
      <div className="space-y-4">
        <Field label="Tìm theo">
          <Select
            ariaLabel="Tìm license theo"
            options={[
              { value: "id", label: "License ID" },
              { value: "key", label: "License Key" },
            ]}
            value={mode}
            onChange={(e) => setMode(e.target.value as "id" | "key")}
          />
        </Field>
        {mode === "id" ? (
          <Field label="License ID *">
            <input
              className={inputClass}
              value={input.licenseId ?? ""}
              onChange={(e) => setInput((i) => ({ ...i, licenseId: e.target.value }))}
              placeholder="UUID của license"
              autoFocus
            />
          </Field>
        ) : (
          <Field label="License Key *">
            <input
              className={inputClass}
              value={input.licenseKey ?? ""}
              onChange={(e) => setInput((i) => ({ ...i, licenseKey: e.target.value }))}
              placeholder="Nhập license key"
              autoFocus
            />
          </Field>
        )}
        <label className="flex items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            checked={forced}
            onChange={(e) => setForced(e.target.checked)}
            className="h-4 w-4 rounded border-line accent-primary"
          />
          Force — thu hồi license từ user hiện tại nếu đang được dùng
        </label>
        <ErrorNote message={error} />
        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={saving}>Huỷ</Button>
          <Button onClick={() => void submit()} disabled={saving}>
            {saving ? "Đang gán..." : "Gán license"}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

// ---------------------------------------------------------------------------
// Modal: Cập nhật license của user
// ---------------------------------------------------------------------------

function UpdateLicenseModal({
  user,
  onClose,
  onDone,
}: {
  user: AdminUser & { license: NonNullable<AdminUser["license"]> }
  onClose: () => void
  onDone: () => void
}) {
  const lic = user.license
  const [form, setForm] = useState<UpdateLicenseInput>({
    licenseId: lic.id,
    status: lic.status,
    plan: lic.plan ?? "",
    sessionMode: lic.session_mode,
    maxDevices: lic.max_devices,
    maxBrowsersPerDevice: lic.max_browsers_per_device,
    expiresAt: lic.expires_at,
    notes: "",
  })
  const [expiry, setExpiry] = useState(
    lic.expires_at ? lic.expires_at.slice(0, 16) : "",
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const set = <K extends keyof UpdateLicenseInput>(k: K, v: UpdateLicenseInput[K]) =>
    setForm((f) => ({ ...f, [k]: v }))

  const submit = async () => {
    setSaving(true)
    setError(null)
    try {
      await updateLicense({
        ...form,
        plan: form.plan?.trim() || undefined,
        sessionMode: form.sessionMode,
        maxDevices: form.maxDevices,
        maxBrowsersPerDevice: form.maxBrowsersPerDevice,
        expiresAt: datetimeLocalToIso(expiry),
        notes: form.notes?.trim() || null,
      })
      onDone()
    } catch (e) {
      setError(errMsg(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title={`Cập nhật license — ${user.username}`} onClose={onClose}>
      <div className="space-y-4">
        <Field label="Plan">
          <input
            className={inputClass}
            value={form.plan ?? ""}
            onChange={(e) => set("plan", e.target.value)}
            autoFocus
          />
        </Field>
        <Field label="Trạng thái">
          <Select
            ariaLabel="Trạng thái license"
            options={LICENSE_STATUSES.map((s) => ({
              value: s,
              label:
                s === "active" ? "Đang hoạt động"
                : s === "disabled" ? "Đã tắt"
                : s === "expired" ? "Hết hạn"
                : "Đã thu hồi",
            }))}
            value={form.status ?? lic.status}
            onChange={(e) => set("status", e.target.value as LicenseStatus)}
          />
        </Field>
        <Field label="Chế độ phiên">
          <Select
            ariaLabel="Chế độ phiên"
            options={SESSION_MODES.map((mode) => ({ value: mode, label: SESSION_MODE_LABELS[mode] }))}
            value={form.sessionMode ?? lic.session_mode}
            onChange={(e) => set("sessionMode", e.target.value as SessionMode)}
          />
        </Field>
        <Field label="Số Machine tối đa">
          <input
            className={inputClass}
            type="number"
            min={1}
            value={form.maxDevices ?? lic.max_devices}
            onChange={(e) => set("maxDevices", Number(e.target.value))}
          />
        </Field>
        <Field label="Số trình duyệt tối đa / Machine">
          <input
            className={inputClass}
            type="number"
            min={1}
            value={form.maxBrowsersPerDevice ?? lic.max_browsers_per_device}
            onChange={(e) => set("maxBrowsersPerDevice", Number(e.target.value))}
          />
        </Field>
        <Field label="Hết hạn" hint="Bỏ trống = vô thời hạn.">
          <input
            className={inputClass}
            type="datetime-local"
            value={expiry}
            onChange={(e) => setExpiry(e.target.value)}
          />
        </Field>
        <Field label="Ghi chú">
          <textarea
            className={textareaClass}
            rows={2}
            value={form.notes ?? ""}
            onChange={(e) => set("notes", e.target.value)}
          />
        </Field>
        <ErrorNote message={error} />
        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={saving}>Huỷ</Button>
          <Button onClick={() => void submit()} disabled={saving}>
            {saving ? "Đang lưu..." : "Lưu thay đổi"}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

// ---------------------------------------------------------------------------
// AdminPanel — layout chính
// ---------------------------------------------------------------------------

function AdminStats() {
  const [usersTotal, setUsersTotal] = useState<number | null>(null)
  const [devicesTotal, setDevicesTotal] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    void listUsers({ limit: 1, offset: 0 })
      .then((res) => {
        if (!cancelled) setUsersTotal(res.total)
      })
      .catch(() => {
        /* StatCard giữ skeleton khi lỗi — không fake số liệu */
      })
    void listDevices({ limit: 1, offset: 0 })
      .then((res) => {
        if (!cancelled) setDevicesTotal(res.total)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
      <AdminStatCard
        icon={Users}
        label="Tổng người dùng"
        value={usersTotal}
      />
      <AdminStatCard
        icon={Monitor}
        label="Tổng thiết bị"
        value={devicesTotal}
      />
    </div>
  )
}

export function AdminPanel() {
  const [tab, setTab] = useState<Tab>("users")
  const [showCreateLicense, setShowCreateLicense] = useState(false)
  const [revealedKey, setRevealedKey] = useState<string | null>(null)

  return (
    <div className="min-h-screen bg-app">
      <header className="sticky top-0 z-40 border-b border-line bg-surface px-6 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            <span className="text-sm font-semibold text-foreground">Admin Panel</span>
          </div>
          <nav className="flex items-center gap-1">
            {(["users", "devices"] as Tab[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  tab === t
                    ? "bg-primary-soft text-primary"
                    : "text-muted hover:bg-app hover:text-foreground"
                }`}
              >
                {t === "users" ? "Người dùng" : "Thiết bị"}
              </button>
            ))}
          </nav>
          {tab === "users" && (
            <Button size="sm" variant="secondary" onClick={() => setShowCreateLicense(true)}>
              <Plus className="h-4 w-4" />
              Tạo license
            </Button>
          )}
        </div>
      </header>

      <main className="p-6">
        <AdminStats />
        {revealedKey && (
          <div className="mb-4">
            <LicenseKeyReveal licenseKey={revealedKey} onDone={() => setRevealedKey(null)} />
          </div>
        )}
        {tab === "users" ? <UsersTab /> : <DevicesTab />}
      </main>

      {showCreateLicense && (
        <CreateLicenseModal
          onClose={() => setShowCreateLicense(false)}
          onCreated={(key) => {
            setShowCreateLicense(false)
            setRevealedKey(key)
          }}
        />
      )}
    </div>
  )
}
