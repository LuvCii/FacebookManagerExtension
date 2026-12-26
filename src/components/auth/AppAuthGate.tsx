import type { ReactNode } from "react"
import { RefreshCw } from "lucide-react"
import { useAppAuth } from "../../hooks/appAuthContext"
import logoTool from "../../images/logo.png"
import { LoginPage } from "../../pages/Login"

/**
 * Cổng Application Login (Supabase Auth). Nằm TRƯỚC Facebook StartupGate.
 *
 *   AppAuthGate -> (authenticated) -> FacebookAuthProvider/StartupGate -> App
 *   AppAuthGate -> (unauthenticated) -> LoginPage
 *
 * Trạng thái lấy từ session Supabase thật (xem useAppAuth), không phải một biến
 * React state suy diễn.
 */
function LoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-app px-4">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface px-6 py-8 shadow-pop">
        <div className="flex flex-col items-center gap-4 text-center">
          <img
            src={logoTool}
            alt="Facebook Manager"
            className="h-9 w-9 shrink-0 rounded-xl object-contain"
          />
          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
            <RefreshCw className="h-4 w-4 animate-spin text-primary" />
            Đang kiểm tra đăng nhập...
          </div>
          <div className="text-xs text-muted">Vui lòng chờ trong giây lát</div>
        </div>
      </div>
    </div>
  )
}

export function AppAuthGate({ children }: { children: ReactNode }) {
  const { status } = useAppAuth()

  if (status === "loading") return <LoadingScreen />
  if (status === "unauthenticated") return <LoginPage />

  return <>{children}</>
}
