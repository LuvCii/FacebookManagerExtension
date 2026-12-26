import { useState } from "react"
import {
  Check,
  Copy,
  LogOut,
  MonitorSmartphone,
  RefreshCw,
  ShieldAlert,
  Eye,
  EyeOff,
} from "lucide-react"
import { Badge, type BadgeTone } from "../ui/Badge"
import { Button } from "../ui/Button"
import {
  revokeOtherSessions,
  revokeSession,
  type MySession,
  type MySessionsSummary,
} from "../../services/sessionService"
import { getInstallationId } from "../../services/deviceService"
import { confirm } from "../../services/confirmService"
import { showToast } from "../../services/toastService"
import {
  formatDateTime,
  formatExpiry,
  formatRelativeTime,
  shortId,
} from "../../lib/format"
import { parseUserAgent } from "../../lib/userAgent"

/**
 * PHIÊN ĐANG HOẠT ĐỘNG (BƯỚC 7E).
 *
 * Toàn bộ dữ liệu đến TỪ Edge Function `list-my-sessions` (server tự resolve
 * license từ JWT, chỉ trả dữ liệu thuộc chính user). KHÔNG suy diễn session từ
 * frontend, KHÔNG hiển thị dữ liệu giả.
 *
 * KHÔNG BAO GIỜ hiển thị: sessions.jti, access/refresh token, license key,
 * service_role. `ip` / `user_agent` / `device_installation_id` là metadata phiên
 * của CHÍNH user (server ghi lúc tạo session) — hiển thị để user nhận diện và tự
 * thu hồi phiên lạ, không phải fingerprint.
 *
 * `device_label` mô tả một browser profile / extension installation, KHÔNG phải
 * machine identity vật lý — wording phải đúng ("Chrome Extension"), không được
 * tuyên bố "máy tính của bạn".
 *
 * Hai hành động thu hồi (đều đi qua Edge Function, identity từ JWT):
 *   * "Đăng xuất mọi thiết bị" -> `revoke-other-sessions` (giữ thiết bị hiện tại).
 *   * Thu hồi từng phiên      -> `revoke-other-sessions` với sessionId cụ thể.
 */

interface SessionsCardProps {
  status: "loading" | "ready" | "error"
  sessions: MySession[]
  summary: MySessionsSummary
  message: string | null
  reload: () => void
}

/** Session đã hết hạn (expired) nhưng chưa revoked — vẫn coi là KHÔNG active. */
function isExpired(session: MySession): boolean {
  return (
    !!session.expires_at && new Date(session.expires_at).getTime() < Date.now()
  )
}

function sessionState(session: MySession): { label: string; tone: BadgeTone } {
  if (session.revoked) return { label: "Đã thu hồi", tone: "danger" }
  if (isExpired(session)) return { label: "Hết hạn", tone: "warning" }
  return { label: "Đang hoạt động", tone: "success" }
}

/** Phiên còn active và KHÔNG phải thiết bị hiện tại -> có thể thu hồi riêng. */
function isRevocableOther(session: MySession): boolean {
  return !session.is_current && !session.revoked && !isExpired(session)
}

/**
 * ID rút gọn (SESSION_…/DEVICE_…) bấm để copy GIÁ TRỊ ĐẦY ĐỦ vào clipboard.
 * Hover hiện icon copy; sau khi copy hiện icon check 1,5s. Không log giá trị.
 */
function CopyId({ value, prefix }: { value: string | null; prefix: string }) {
  const [copied, setCopied] = useState(false)

  if (!value) return <span className="text-faint">—</span>

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard bị chặn (permission/iframe) — im lặng, không phải lỗi nghiệp vụ */
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={`Copy ${value}`}
      className="group inline-flex max-w-full items-center gap-1 rounded-md border border-line bg-app px-1.5 py-0.5 font-mono text-[11px] text-muted transition-colors hover:border-primary/40 hover:text-foreground"
    >
      <span className="truncate">{shortId(value, prefix)}</span>
      {copied ? (
        <Check className="h-3 w-3 shrink-0 text-success" />
      ) : (
        <Copy className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
      )}
    </button>
  )
}

function MetaItem({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium tracking-wide text-faint uppercase">
        {label}
      </dt>
      <dd className="mt-0.5 text-xs text-muted">{children}</dd>
    </div>
  )
}

function SessionRow({
  session,
  now,
  busy,
  onRevoke,
}: {
  session: MySession
  now: number
  busy: boolean
  onRevoke: (session: MySession) => void
}) {
  const state = sessionState(session)
  const ua = parseUserAgent(session.user_agent)
  const revocable = isRevocableOther(session)

  return (
    <li
      className={`rounded-card border p-4 transition-colors ${
        session.is_current
          ? "border-primary/40 bg-primary-soft/30"
          : "border-line bg-surface"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
              session.is_current
                ? "bg-primary text-white"
                : "bg-app text-muted"
            }`}
          >
            <MonitorSmartphone className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-sm font-semibold text-foreground">
                {session.device_label || "Thiết bị"}
              </span>
              {session.is_current && (
                <Badge tone="primary">Thiết bị hiện tại</Badge>
              )}
              <Badge tone={state.tone}>{state.label}</Badge>
            </div>
            <p className="mt-1 truncate text-xs text-muted">
              {ua ? ua.label : "Không rõ trình duyệt"}
              {session.ip ? ` · IP ${session.ip}` : ""}
            </p>
          </div>
        </div>

        {revocable && (
          <Button
            variant="ghost"
            size="sm"
            className="shrink-0 text-muted hover:bg-danger-soft hover:text-danger"
            icon={<LogOut className="h-4 w-4" />}
            onClick={() => onRevoke(session)}
            disabled={busy}
            title="Thu hồi phiên này"
            aria-label="Thu hồi phiên này"
          />
        )}
      </div>

      <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2.5 border-t border-line/70 pt-3 sm:grid-cols-2">
        <MetaItem label="Session ID">
          <CopyId value={session.id} prefix="SESSION" />
        </MetaItem>
        <MetaItem label="Device ID">
          <CopyId value={session.device_installation_id} prefix="DEVICE" />
        </MetaItem>
        <MetaItem label="Đăng nhập lúc">
          {formatDateTime(session.created_at)}
        </MetaItem>
        <MetaItem label="Hoạt động lần cuối">
          <span title={formatDateTime(session.last_active_at)}>
            {formatRelativeTime(session.last_active_at, now)}
          </span>
        </MetaItem>
        <MetaItem label="Hết hạn">
          <span title={formatDateTime(session.expires_at)}>
            {formatExpiry(session.expires_at)}
          </span>
        </MetaItem>
      </dl>
    </li>
  )
}

function SummaryStrip({ summary }: { summary: MySessionsSummary }) {
  const stats: { label: string; value: number }[] = [
    { label: "Phiên active", value: summary.active_sessions },
    { label: "Thiết bị active", value: summary.active_device_count },
    { label: "Tổng phiên", value: summary.total_sessions },
    { label: "Tổng thiết bị", value: summary.device_count },
  ]
  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4">
      {stats.map((stat) => (
        <div key={stat.label} className="bg-surface px-4 py-3">
          <p className="text-[11px] font-medium tracking-wide text-faint uppercase">
            {stat.label}
          </p>
          <p className="mt-0.5 text-lg font-semibold text-foreground">
            {stat.value}
          </p>
        </div>
      ))}
    </div>
  )
}

function SkeletonRow() {
  return (
    <li className="animate-pulse rounded-card border border-line bg-surface p-4">
      <div className="flex items-start gap-3">
        <div className="h-9 w-9 shrink-0 rounded-lg bg-line/70" />
        <div className="flex-1 space-y-2">
          <div className="h-3.5 w-40 rounded bg-line/70" />
          <div className="h-3 w-56 rounded bg-line/50" />
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line/70 pt-3">
        <div className="h-3 w-32 rounded bg-line/50" />
        <div className="h-3 w-28 rounded bg-line/50" />
      </div>
    </li>
  )
}

export function SessionsCard({
  status,
  sessions,
  summary,
  message,
  reload,
}: SessionsCardProps) {
  const now = Date.now()
  const [busyAll, setBusyAll] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [showInactive, setShowInactive] = useState(false)
  const busy = busyAll || busyId !== null

  const activeSessions = sessions.filter(
    (session) => !session.revoked && !isExpired(session),
  )
  const inactiveSessions = sessions.filter(
    (session) => session.revoked || isExpired(session),
  )
  const visibleSessions = showInactive ? sessions : activeSessions
  const otherActiveCount = sessions.filter(isRevocableOther).length

  async function handleRevokeAll() {
    const ok = await confirm({
      title: "Đăng xuất mọi thiết bị?",
      message:
        "Tất cả phiên đăng nhập trên các thiết bị khác sẽ bị thu hồi và không thể tiếp tục hoạt động. Thiết bị hiện tại vẫn dùng bình thường.",
      confirmText: "Đăng xuất tất cả",
      cancelText: "Hủy",
      danger: true,
    })
    if (!ok) return

    setBusyAll(true)
    try {
      const installationId = await getInstallationId()
      const result = await revokeOtherSessions(installationId)
      if (result.ok) {
        showToast(
          result.revoked > 0
            ? `Đã đăng xuất ${result.revoked} thiết bị khác.`
            : "Không có thiết bị nào khác đang hoạt động.",
        )
        reload()
      } else {
        showToast(result.message || "Không thể đăng xuất các thiết bị khác.")
      }
    } catch {
      showToast("Đã xảy ra lỗi. Vui lòng thử lại.")
    } finally {
      setBusyAll(false)
    }
  }

  async function handleRevokeOne(session: MySession) {
    const ok = await confirm({
      title: "Thu hồi phiên này?",
      message:
        "Phiên đăng nhập này sẽ bị thu hồi ngay và thiết bị đó không thể tiếp tục hoạt động cho tới khi đăng nhập lại.",
      confirmText: "Thu hồi",
      cancelText: "Hủy",
      danger: true,
    })
    if (!ok) return

    setBusyId(session.id)
    try {
      const installationId = await getInstallationId()
      const result = await revokeSession(session.id, installationId)
      if (result.ok) {
        showToast(
          result.revoked > 0
            ? "Đã thu hồi phiên."
            : "Phiên đã được thu hồi trước đó.",
        )
        reload()
      } else {
        showToast(result.message || "Không thể thu hồi phiên.")
      }
    } catch {
      showToast("Đã xảy ra lỗi. Vui lòng thử lại.")
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="rounded-card border border-line bg-surface shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-foreground">
            Phiên đang hoạt động
          </h2>
          <p className="mt-1 text-sm text-muted">
            Các thiết bị / phiên đăng nhập thuộc tài khoản của bạn. Mỗi thiết bị
            chỉ có một phiên active.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={<LogOut className="h-4 w-4" />}
            onClick={handleRevokeAll}
            disabled={busy || status !== "ready" || otherActiveCount === 0}
            title={
              otherActiveCount === 0
                ? "Không có thiết bị nào khác đang hoạt động"
                : "Đăng xuất tất cả thiết bị khác"
            }
          >
            {busyAll ? "Đang xử lý…" : "Đăng xuất mọi thiết bị"}
          </Button>
          {inactiveSessions.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowInactive((current) => !current)}
              icon={
                showInactive ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )
              }
            >
              {showInactive ? "Ẩn phiên đã kết thúc" : "Hiện phiên đã kết thúc"}
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="w-8 px-0"
            icon={
              <RefreshCw
                className={`h-4 w-4 ${status === "loading" ? "animate-spin" : ""}`}
              />
            }
            onClick={reload}
            disabled={status === "loading"}
            aria-label="Làm mới danh sách phiên"
            title="Làm mới"
          />
        </div>
      </div>

      <div className="px-5 py-4 sm:px-6">
        {status === "error" ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-danger/30 bg-danger-soft/40 px-4 py-8 text-center">
            <ShieldAlert className="h-6 w-6 text-danger" />
            <div>
              <p className="text-sm font-medium text-foreground">
                Không tải được danh sách phiên
              </p>
              <p className="mt-1 text-xs text-muted">
                {message || "Vui lòng thử lại."}
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={reload}>
              Thử lại
            </Button>
          </div>
        ) : status === "loading" ? (
          <ul className="space-y-3">
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
          </ul>
        ) : sessions.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-line px-4 py-8 text-center">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-app text-muted">
              <MonitorSmartphone className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-medium text-foreground">
                Chưa có phiên đăng nhập nào
              </p>
              <p className="mt-1 text-xs text-muted">
                Khi bạn đăng nhập trên các thiết bị, chúng sẽ xuất hiện tại đây.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <SummaryStrip summary={summary} />
            <ul className="space-y-3">
              {visibleSessions.map((session) => (
                <SessionRow
                  key={session.id}
                  session={session}
                  now={now}
                  busy={busy}
                  onRevoke={handleRevokeOne}
                />
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}
