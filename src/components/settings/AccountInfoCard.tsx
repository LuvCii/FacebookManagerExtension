import { CalendarDays, KeyRound, MonitorSmartphone, ShieldCheck, User } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { Badge, type BadgeTone } from "../ui/Badge"
import { Avatar } from "../ui/Avatar"
import type { LicenseInfo } from "../../services/licenseService"
import { daysUntil, formatDate, formatExpiry } from "../../lib/format"

/**
 * THÔNG TIN TÀI KHOẢN (BƯỚC 7D).
 *
 * Toàn bộ dữ liệu là THẬT:
 *   * username / plan / expires_at / max_devices → `verify-license` (AppLicenseContext)
 *   * active_device_count → `list-my-sessions` (server đếm theo license của user)
 *
 * KHÔNG BAO GIỜ hiển thị: licenses.key, access/refresh token, session JTI,
 * service_role. `LicenseInfo` vốn đã không chứa những field đó.
 */

interface AccountInfoCardProps {
  license: LicenseInfo | null
  initials: string
  /** Số thiết bị chưa bị revoke; null khi chưa tải xong `list-my-sessions`. */
  activeDeviceCount: number | null
}

function Row({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-app text-muted">
          <Icon className="h-4 w-4" />
        </span>
        <span className="text-sm text-muted">{label}</span>
      </div>
      <div className="min-w-0 shrink-0 text-right text-sm font-medium text-foreground">
        {children}
      </div>
    </div>
  )
}

/**
 * Trạng thái license suy ra từ dữ liệu thật:
 *   expires_at = null            → Đang hoạt động (vô thời hạn)
 *   còn <= 7 ngày                → Sắp hết hạn
 *   đã quá hạn                   → Đã hết hạn
 * `verify-license` chỉ cho qua AppLicenseGate khi license hợp lệ, nên nhánh
 * "Đang hoạt động" là trường hợp bình thường.
 */
function licenseStatus(
  license: LicenseInfo | null,
): { label: string; tone: BadgeTone } {
  if (!license) return { label: "—", tone: "neutral" }
  const days = daysUntil(license.expires_at)
  if (days === null) return { label: "Đang hoạt động", tone: "success" }
  if (days < 0) return { label: "Đã hết hạn", tone: "danger" }
  if (days <= 7) return { label: "Sắp hết hạn", tone: "warning" }
  return { label: "Đang hoạt động", tone: "success" }
}

export function AccountInfoCard({
  license,
  initials,
  activeDeviceCount,
}: AccountInfoCardProps) {
  const status = licenseStatus(license)
  const username = license?.username ?? ""
  const role = license?.role === "admin" ? "admin" : "user"
  const maxDevices = license?.max_devices ?? 0

  return (
    <section className="rounded-card border border-line bg-surface shadow-card">
      <div className="border-b border-line px-5 py-4 sm:px-6">
        <h2 className="text-base font-semibold text-foreground">
          Thông tin tài khoản
        </h2>
        <p className="mt-1 text-sm text-muted">
          Tài khoản, gói dịch vụ và trạng thái license của bạn.
        </p>
      </div>

      <div className="px-5 py-5 sm:px-6">
        <div className="flex items-center gap-3">
          <Avatar initials={initials} size="lg" />
          <div className="min-w-0">
            <div className="truncate text-base font-semibold text-foreground">
              {username || "—"}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              {license?.plan && (
                <Badge tone="primary">{license.plan.toUpperCase()}</Badge>
              )}
              {role === "admin" && <Badge tone="violet">Admin</Badge>}
              <Badge tone={status.tone}>{status.label}</Badge>
            </div>
          </div>
        </div>

        <div className="mt-5 divide-y divide-line border-t border-line">
          <Row icon={User} label="Tài khoản">
            <span className="break-all">{username || "—"}</span>
          </Row>

          <Row icon={KeyRound} label="Gói">
            {license?.plan ? license.plan.toUpperCase() : "—"}
          </Row>

          <Row icon={ShieldCheck} label="Trạng thái">
            <Badge tone={status.tone}>{status.label}</Badge>
          </Row>

          <Row icon={CalendarDays} label="Ngày hết hạn">
            <span title={formatDate(license?.expires_at)}>
              {formatExpiry(license?.expires_at)}
            </span>
          </Row>

          <Row icon={MonitorSmartphone} label="Thiết bị">
            {activeDeviceCount === null ? (
              <span className="text-muted">… / {maxDevices}</span>
            ) : (
              <span>
                {activeDeviceCount}
                <span className="text-muted"> / {maxDevices}</span>
              </span>
            )}
          </Row>
        </div>

        <p className="mt-4 text-xs text-faint">
          Vì lý do bảo mật, license key không được hiển thị tại đây.
        </p>
      </div>
    </section>
  )
}
