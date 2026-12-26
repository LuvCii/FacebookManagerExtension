import type { ReactNode } from "react"
import { KeyRound, LogOut, RefreshCw, ShieldAlert } from "lucide-react"
import { useAppLicense } from "../../hooks/appLicenseContext"
import { useAppAuth } from "../../hooks/appAuthContext"
import logoTool from "../../images/logo.png"

/**
 * Cổng License (BƯỚC 4). Nằm GIỮA AppAuthGate và Facebook StartupGate:
 *
 *   AppAuthGate -> AppLicenseGate -> FacebookAuthProvider -> StartupGate -> App
 *
 *   loading        -> màn hình chờ đang verify-license
 *   invalid        -> chặn, KHÔNG cho vào Dashboard (license/profile bị từ chối)
 *   error          -> chặn kèm "Thử lại" (lỗi mạng/phiên/server, chưa xác minh được)
 *   valid          -> cho luồng hiện tại tiếp tục
 *
 * Trạng thái lấy từ kết quả Edge Function (useAppLicense), không tự suy diễn.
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
          Đang kiểm tra license...
        </div>
        <div className="text-xs text-muted">Vui lòng chờ trong giây lát</div>
      </div>
    </Shell>
  )
}

function ActionButtons() {
  const { retry } = useAppLicense()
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

function InvalidScreen({ message }: { message: string }) {
  return (
    <Shell>
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-danger-soft text-danger">
          <ShieldAlert className="h-5 w-5" />
        </span>
        <div className="text-sm font-semibold text-foreground">
          License không hợp lệ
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
          <KeyRound className="h-5 w-5" />
        </span>
        <div className="text-sm font-semibold text-foreground">
          Không thể xác minh license
        </div>
        <div className="text-xs leading-relaxed text-muted">{message}</div>
      </div>
      <ActionButtons />
    </Shell>
  )
}

export function AppLicenseGate({ children }: { children: ReactNode }) {
  const { status, message } = useAppLicense()

  if (status === "loading") return <LoadingScreen />
  if (status === "invalid") {
    return (
      <InvalidScreen
        message={
          message ??
          "License của bạn không hợp lệ. Vui lòng liên hệ quản trị viên."
        }
      />
    )
  }
  if (status === "error") {
    return (
      <ErrorScreen
        message={
          message ?? "Đã xảy ra lỗi khi xác minh license. Vui lòng thử lại."
        }
      />
    )
  }

  return <>{children}</>
}
