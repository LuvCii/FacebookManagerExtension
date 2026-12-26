import { useState, type ReactNode } from "react"
import { Check, Copy, X } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { Badge, type BadgeTone } from "../../components/ui/Badge"
import { Button } from "../../components/ui/Button"
import type { LicenseStatus, ProfileStatus, AdminRole } from "../../types/admin"

/**
 * UI dùng chung cho Admin Panel (BƯỚC 7B). Tái dùng design system hiện tại
 * (Button/Badge/SectionCard/token màu). KHÔNG redesign hệ thống.
 */

export const inputClass =
  "h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-foreground focus:border-primary focus:outline-none disabled:opacity-50"

export const textareaClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none disabled:opacity-50"

export const labelClass =
  "block text-xs font-medium text-muted mb-1"

export function Field({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className={labelClass}>{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-faint">{hint}</span>}
    </label>
  )
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4">
      <div className="mt-10 w-full max-w-lg rounded-card border border-line bg-surface shadow-pop">
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1 text-faint hover:bg-primary-soft hover:text-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  )
}

/** Thông báo lỗi chuẩn hoá (đã được adminService phân loại). */
export function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p className="mt-3 rounded-lg border border-danger/30 bg-danger-soft/60 px-3 py-2 text-xs text-danger">
      {message}
    </p>
  )
}

// ---------------------------------------------------------------------------
// Định dạng
// ---------------------------------------------------------------------------

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleString("vi-VN", { hour12: false })
}

export function formatExpiry(iso: string | null | undefined): string {
  if (!iso) return "Vô thời hạn"
  return formatDateTime(iso)
}

/**
 * Chuyển giá trị <input type="datetime-local"> (YYYY-MM-DDTHH:mm, giờ local)
 * sang ISO string để gửi backend. Rỗng → null (= vô thời hạn).
 */
export function datetimeLocalToIso(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const d = new Date(trimmed)
  if (Number.isNaN(d.getTime())) return null
  return d.toISOString()
}

// ---------------------------------------------------------------------------
// Badge trạng thái
// ---------------------------------------------------------------------------

const licenseTone: Record<LicenseStatus, BadgeTone> = {
  active: "success",
  disabled: "neutral",
  expired: "warning",
  revoked: "danger",
}

const licenseLabel: Record<LicenseStatus, string> = {
  active: "Đang hoạt động",
  disabled: "Đã tắt",
  expired: "Hết hạn",
  revoked: "Đã thu hồi",
}

export function LicenseStatusBadge({ status }: { status: LicenseStatus }) {
  return <Badge tone={licenseTone[status]}>{licenseLabel[status]}</Badge>
}

const profileTone: Record<ProfileStatus, BadgeTone> = {
  active: "success",
  disabled: "danger",
}

export function ProfileStatusBadge({ status }: { status: ProfileStatus }) {
  return (
    <Badge tone={profileTone[status]}>
      {status === "active" ? "Hoạt động" : "Đã khoá"}
    </Badge>
  )
}

const roleTone: Record<AdminRole, BadgeTone> = {
  admin: "violet",
  user: "neutral",
}

export function RoleBadge({ role }: { role: AdminRole }) {
  return <Badge tone={roleTone[role]}>{role === "admin" ? "Admin" : "User"}</Badge>
}

// ---------------------------------------------------------------------------
// Hiển thị license key MỘT LẦN
// ---------------------------------------------------------------------------

/**
 * Hiển thị license key vừa tạo cho admin, đúng trong response hiện tại.
 *   * KHÔNG log key, KHÔNG lưu localStorage, KHÔNG đưa vào URL.
 *   * KHÔNG hiển thị lại khi refresh danh sách (chỉ tồn tại trong state tạm).
 * Copy dùng navigator.clipboard; không ghi key ra console.
 */
export function LicenseKeyReveal({
  licenseKey,
  onDone,
}: {
  licenseKey: string
  onDone?: () => void
}) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(licenseKey)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="rounded-card border border-warning/40 bg-warning-soft/40 p-4">
      <p className="text-xs font-semibold text-foreground">
        License key vừa tạo — chỉ hiển thị MỘT LẦN
      </p>
      <p className="mt-1 text-xs text-muted">
        Hãy copy và gửi cho người dùng. Key sẽ không hiển thị lại sau khi đóng
        hoặc refresh.
      </p>
      <div className="mt-3 flex items-center gap-2">
        <code className="min-w-0 flex-1 break-all rounded-lg border border-line bg-app px-3 py-2 font-mono text-sm text-foreground">
          {licenseKey}
        </code>
        <Button variant="secondary" size="sm" onClick={copy}>
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? "Đã copy" : "Copy"}
        </Button>
      </div>
      {onDone && (
        <Button className="mt-3" variant="ghost" size="sm" onClick={onDone}>
          Đóng
        </Button>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Stat card + skeleton (BƯỚC 7C — nâng cấp UI, không đổi logic)
// ---------------------------------------------------------------------------

/**
 * Card thống kê tối giản cho Admin Panel: chỉ hiển thị tổng số THẬT do
 * list-users/list-devices trả về (`total`). KHÔNG tự suy diễn hay fake số liệu
 * "đang hoạt động" khi backend không trả đủ dữ liệu để đếm chính xác.
 */
export function AdminStatCard({
  icon: Icon,
  label,
  value,
  loading,
}: {
  icon: LucideIcon
  label: string
  value: number | null
  loading?: boolean
}) {
  return (
    <div className="flex items-center gap-3 rounded-card border border-line bg-surface p-4 shadow-card">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <div className="truncate text-xs font-medium text-muted">{label}</div>
        {loading || value === null ? (
          <div className="mt-1 h-5 w-10 animate-pulse rounded bg-line/60" />
        ) : (
          <div className="text-lg font-semibold text-foreground">{value}</div>
        )}
      </div>
    </div>
  )
}

/** Skeleton hàng table khi đang tải — thay cho bảng trống trong lúc loading. */
export function TableSkeleton({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="divide-y divide-line">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex items-center gap-4 px-4 py-3">
          {Array.from({ length: cols }).map((__, c) => (
            <div
              key={c}
              className="h-3 flex-1 animate-pulse rounded bg-line/50"
              style={{ maxWidth: c === 0 ? 160 : undefined }}
            />
          ))}
        </div>
      ))}
    </div>
  )
}
