import { useState, type ReactNode } from "react"
import { LogOut, Monitor, MonitorSmartphone, Plus, RefreshCw, ShieldAlert } from "lucide-react"
import { useDeviceRegistration } from "../../hooks/deviceContext"
import { useAppAuth } from "../../hooks/appAuthContext"
import logoTool from "../../images/logo.png"
import type { ClientMachine } from "../../services/deviceService"

/**
 * Cổng Device Registration (BƯỚC 8 — Machine layer). Nằm GIỮA AppLicenseGate và Facebook
 * StartupGate:
 *
 *   AppAuthGate -> AppLicenseGate -> DeviceRegistrationGate
 *     -> FacebookAuthProvider -> StartupGate -> App
 *
 *   loading                 -> màn hình chờ đang đăng ký thiết bị
 *   awaiting_machine_choice -> yêu cầu user chọn Máy hoặc tạo Máy mới (user-assisted)
 *   blocked    -> chặn, KHÔNG cho vào Dashboard (ví dụ device bị thu hồi)
 *   error      -> chặn kèm "Thử lại" (lỗi mạng/phiên/server, chưa đăng ký được)
 *   registered -> cho luồng hiện tại tiếp tục
 *
 * Trạng thái lấy từ kết quả Edge Function (useDeviceRegistration), không tự suy
 * diễn. Enforcement Machine/Browser quota nằm server-side (register_installation).
 */

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-app px-4">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface px-6 py-8 shadow-pop">
        {children}
      </div>
    </div>
  )
}

function LoadingScreen() {
  return (
    <Shell>
      <div className="flex flex-col items-center gap-4 text-center">
        <img
          src={logoTool}
          alt="Facebook Manager"
          className="h-9 w-9 shrink-0 rounded-xl object-contain"
        />
        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
          <RefreshCw className="h-4 w-4 animate-spin text-primary" />
          Đang đăng ký thiết bị...
        </div>
        <div className="text-xs text-muted">Vui lòng chờ trong giây lát</div>
      </div>
    </Shell>
  )
}

function MachineChoiceScreen() {
  const { machines, choosing, message, selectMachine, createMachine, retry } = useDeviceRegistration()
  const [newMachineLabel, setNewMachineLabel] = useState("")
  return (
    <Shell>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col items-center gap-2 text-center">
          <img
          src={logoTool}
          alt="Facebook Manager"
          className="h-9 w-9 shrink-0 rounded-xl object-contain"
        />
          <h2 className="text-sm font-semibold text-foreground">Browser này thuộc máy nào?</h2>
          <p className="text-xs text-muted">Chọn máy hiện có hoặc tạo máy mới. Máy bị thu hồi không thể chọn.</p>
        </div>
        {message && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/30 dark:bg-amber-950/30 dark:text-amber-200">
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{message}</span>
          </div>
        )}
        {machines.length > 0 ? (
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-muted">Máy hiện có</span>
            <div className="flex max-h-52 flex-col gap-1.5 overflow-y-auto pr-1">
              {machines.map((m: ClientMachine) => (
                <button
                  key={m.id}
                  type="button"
                  disabled={choosing || m.revoked}
                  onClick={() => void selectMachine(m.id)}
                  className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left text-sm transition ${m.revoked ? "cursor-not-allowed border-line bg-app text-faint opacity-60" : "cursor-pointer border-line bg-surface text-foreground hover:border-primary/40 hover:bg-app"}`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Monitor className="h-4 w-4 shrink-0 text-muted" />
                    <span className="truncate font-medium">{m.name ?? "Máy không tên"}</span>
                    {m.revoked && <span className="shrink-0 rounded bg-line px-1.5 py-0.5 text-[10px] font-medium text-faint">Đã thu hồi</span>}
                  </span>
                  <span className="shrink-0 text-xs text-muted">{m.active_browser_count} trình duyệt</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-line bg-app px-3 py-3 text-center text-xs text-muted">Chưa có máy nào thuộc license này.</p>
        )}
        <div className="flex items-center gap-2">
          <span className="h-px flex-1 bg-line" />
          <span className="text-xs text-faint">hoặc</span>
          <span className="h-px flex-1 bg-line" />
        </div>
        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-muted">Tạo máy mới</label>
          <input
            value={newMachineLabel}
            onChange={(e) => setNewMachineLabel(e.target.value)}
            placeholder="Tên máy (ví dụ: Máy chính)"
            disabled={choosing}
            className="h-9 w-full rounded-lg border border-line bg-surface px-3 text-sm text-foreground placeholder:text-faint focus:border-primary focus:outline-none disabled:opacity-50"
          />
          <button
            type="button"
            disabled={choosing}
            onClick={() => void createMachine(newMachineLabel.trim() || undefined)}
            className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {choosing ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Tạo máy mới
          </button>
        </div>
        <button
          type="button"
          disabled={choosing}
          onClick={() => void retry()}
          className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-muted hover:bg-app disabled:opacity-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Làm mới danh sách máy
        </button>
      </div>
    </Shell>
  )
}

function ActionButtons() {
  const { retry } = useDeviceRegistration()
  const { signOut } = useAppAuth()

  return (
    <div className="mt-6 flex flex-col gap-2">
      <button
        type="button"
        onClick={retry}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-primary-hover"
      >
        <RefreshCw className="h-4 w-4" />
        Thử lại
      </button>
      <button
        type="button"
        onClick={() => void signOut()}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-line px-4 py-2 text-sm font-medium text-muted transition-colors hover:border-primary/40 hover:text-primary"
      >
        <LogOut className="h-4 w-4" />
        Đăng xuất
      </button>
    </div>
  )
}

function BlockedScreen({ message }: { message: string }) {
  return (
    <Shell>
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-danger-soft text-danger">
          <ShieldAlert className="h-5 w-5" />
        </span>
        <div className="text-sm font-semibold text-foreground">
          Thiết bị không được phép truy cập
        </div>
        <div className="text-xs leading-relaxed text-muted">{message}</div>
      </div>
      <ActionButtons />
    </Shell>
  )
}

function ErrorScreen({ message }: { message: string }) {
  return (
    <Shell>
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <MonitorSmartphone className="h-5 w-5" />
        </span>
        <div className="text-sm font-semibold text-foreground">
          Không đăng ký được thiết bị
        </div>
        <div className="text-xs leading-relaxed text-muted">{message}</div>
      </div>
      <ActionButtons />
    </Shell>
  )
}

export function DeviceRegistrationGate({ children }: { children: ReactNode }) {
  const { status, message } = useDeviceRegistration()

  if (status === "loading") return <LoadingScreen />
  if (status === "awaiting_machine_choice") return <MachineChoiceScreen />
  if (status === "blocked") {
    return (
      <BlockedScreen
        message={
          message ??
          "Thiết bị này không được phép truy cập. Vui lòng liên hệ quản trị viên."
        }
      />
    )
  }
  if (status === "error") {
    return (
      <ErrorScreen
        message={
          message ?? "Đã xảy ra lỗi khi đăng ký thiết bị. Vui lòng thử lại."
        }
      />
    )
  }

  return <>{children}</>
}
