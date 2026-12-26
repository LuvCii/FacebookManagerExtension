import type { ReactNode } from "react"
import { LogOut, RefreshCw, ShieldAlert } from "lucide-react"
import { useFacebookAuth } from "../../hooks/facebookAuthContext"
import logoTool from "../../images/logo.png"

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
          Đang kiểm tra phiên Facebook...
        </div>
        <div className="text-xs text-muted">Vui lòng chờ trong giây lát</div>
      </div>
    </Shell>
  )
}

function RetryButton() {
  const { retry } = useFacebookAuth()
  return (
    <button
      type="button"
      onClick={retry}
      className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-primary-hover"
    >
      <RefreshCw className="h-4 w-4" />
      Thử lại
    </button>
  )
}

function UnauthenticatedScreen() {
  return (
    <Shell>
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <LogOut className="h-5 w-5" />
        </span>
        <div className="text-sm font-semibold text-foreground">
          Facebook chưa đăng nhập
        </div>
        <div className="text-xs leading-relaxed text-muted">
          Vui lòng đăng nhập Facebook trên trình duyệt này, sau đó bấm
          "Thử lại" để vào Dashboard.
        </div>
      </div>
      <RetryButton />
    </Shell>
  )
}

function ErrorScreen({ message }: { message: string }) {
  return (
    <Shell>
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-danger-soft text-danger">
          <ShieldAlert className="h-5 w-5" />
        </span>
        <div className="text-sm font-semibold text-foreground">
          Không thể xác thực Facebook
        </div>
        <div className="text-xs leading-relaxed text-muted">{message}</div>
      </div>
      <RetryButton />
    </Shell>
  )
}

export function StartupGate({ children }: { children: ReactNode }) {
  const { status, error } = useFacebookAuth()

  if (status === "loading") return <LoadingScreen />
  if (status === "unauthenticated") return <UnauthenticatedScreen />
  if (status === "error") {
    return <ErrorScreen message={error ?? "Đã xảy ra lỗi không xác định."} />
  }

  return <>{children}</>
}
