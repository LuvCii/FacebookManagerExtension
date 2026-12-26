import { useState, type FormEvent } from "react"
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  ShieldCheck,
  User,
} from "lucide-react"
import { Button } from "../components/ui/Button"
import { FloatingStickers } from "../components/ui/FloatingStickers"
import logoTool from "../images/logo.png"
import { useAppAuth } from "../hooks/appAuthContext"

/* Input có icon trái + focus ring animation nhẹ (transition 200ms). */
const fieldClass =
  "peer h-10 w-full rounded-xl border border-line bg-surface/70 pl-10 text-sm text-foreground placeholder:text-faint transition duration-200 focus:border-primary focus:bg-surface focus:outline-none focus:ring-4 focus:ring-primary/10"

const iconClass =
  "pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint transition-colors duration-200 peer-focus:text-primary"

const labelClass = "mb-1.5 block text-xs font-medium text-foreground"

export function LoginPage() {
  const { signIn } = useAppAuth()
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [errorNonce, setErrorNonce] = useState(0)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setError(null)
    try {
      await signIn(username, password)
      // Thành công: AppAuthProvider đổi trạng thái -> AppAuthGate tự render
      // luồng tiếp theo. Không cần điều hướng thủ công.
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Đăng nhập thất bại. Vui lòng thử lại.",
      )
      setErrorNonce((n) => n + 1)
      setSubmitting(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-app px-4 py-10">
      {/* ===== Background trang trí: gradient + blurred blobs (chuyển động chậm) ===== */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(115% 100% at 50% 0%, var(--primary-soft) 0%, transparent 55%)",
          }}
        />
        <div
          className="login-blob absolute -left-24 -top-28 h-72 w-72 rounded-full bg-primary/25 blur-3xl dark:bg-primary/20"
          style={{ animationDuration: "24s" }}
        />
        <div
          className="login-blob login-blob--alt absolute -right-24 top-1/4 h-80 w-80 rounded-full bg-violet/20 blur-3xl dark:bg-violet/25"
          style={{ animationDuration: "30s", animationDelay: "-8s" }}
        />
        <div
          className="login-blob absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-sky-400/20 blur-3xl dark:bg-sky-500/15"
          style={{ animationDuration: "27s", animationDelay: "-14s" }}
        />
      </div>

      {/* ===== Sticker bay ngẫu nhiên (nằm sau card, không che form) ===== */}
      <FloatingStickers />

      {/* ===== Card đăng nhập ===== */}
      <div className="relative z-10 w-full max-w-sm">
        <div className="rounded-2xl border border-line/70 bg-surface/80 p-7 shadow-pop ring-1 ring-black/5 backdrop-blur-xl dark:bg-surface/70 dark:ring-white/10 sm:p-8">
          {/* Brand */}
          <div className="mb-7 flex flex-col items-center text-center">
            <div className="relative mb-4 flex items-center justify-center">
              <span
                aria-hidden
                className="absolute -inset-2 rounded-3xl bg-primary/25 blur-lg"
              />
              <span className="relative">
                <img
                  src={logoTool}
                  alt="Facebook Manager"
                  className="h-9 w-9 shrink-0 rounded-xl object-contain"
                />
              </span>
            </div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-faint">
              Facebook Manager
            </div>
            <h1 className="mt-1.5 text-xl font-semibold tracking-tight text-foreground">
              Đăng nhập
            </h1>
            <p className="mt-1.5 text-xs text-muted">
              Vui lòng đăng nhập để tiếp tục
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {/* Tên đăng nhập */}
            <div>
              <label htmlFor="login-username" className={labelClass}>
                Tên đăng nhập
              </label>
              <div className="relative">
                <input
                  id="login-username"
                  className={`${fieldClass} pr-3`}
                  type="text"
                  value={username}
                  autoComplete="username"
                  autoFocus
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Nhập tên đăng nhập"
                  required
                />
                <User className={iconClass} />
              </div>
            </div>

            {/* Mật khẩu */}
            <div>
              <label htmlFor="login-password" className={labelClass}>
                Mật khẩu
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  className={`${fieldClass} pr-10`}
                  type={showPassword ? "text" : "password"}
                  value={password}
                  autoComplete="current-password"
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu"
                  required
                />
                <Lock className={iconClass} />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  aria-pressed={showPassword}
                  className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-faint transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Error state */}
            {error ? (
              <div
                key={errorNonce}
                role="alert"
                className="login-shake flex items-start gap-2 rounded-xl border border-danger/25 bg-danger-soft px-3 py-2.5 text-xs text-danger"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            ) : null}

            {/* Nút đăng nhập (loading state: spinner + disabled khi đang submit) */}
            <Button
              type="submit"
              disabled={submitting}
              className="login-cta mt-1 w-full"
              style={{ height: "2.75rem" }}
              icon={
                submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogIn className="h-4 w-4" />
                )
              }
            >
              {submitting ? "Đang đăng nhập..." : "Đăng nhập"}
            </Button>
          </form>

          {/* Trust footer */}
          <div className="mt-6 flex items-center justify-center gap-1.5 border-t border-line/70 pt-4 text-[11px] text-faint">
            <ShieldCheck className="h-3.5 w-3.5 text-success" />
            <span>Kết nối bảo mật · Thông tin được mã hóa</span>
          </div>
        </div>
      </div>
    </div>
  )
}
