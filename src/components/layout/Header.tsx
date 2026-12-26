import { useState } from "react"
import {
  Bell,
  ChevronDown,
  ChevronRight,
  Loader2,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Sun,
} from "lucide-react"
import { useLocation, useNavigate } from "react-router-dom"
import { useAppAuth } from "../../hooks/appAuthContext"
import { useCurrentUser } from "../../hooks/useCurrentUser"
import { useSidebar } from "../../hooks/sidebarContext"
import { useTheme } from "../../hooks/themeContext"
import { showToast } from "../../services/toastService"
import { Avatar } from "../ui/Avatar"
import {
  Dropdown,
  DropdownItem,
  DropdownSeparator,
} from "../ui/Dropdown"
import { findNavLabel } from "./navigation"

interface HeaderProps {
  onOpenSidebar: () => void
}

function Breadcrumb() {
  const { pathname } = useLocation()
  const current = findNavLabel(pathname) ?? "Không tìm thấy"

  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm">
      <span className="text-muted">Workspace</span>
      <ChevronRight className="h-3.5 w-3.5 text-faint" />
      <span className="font-medium text-foreground">{current}</span>
    </nav>
  )
}

/**
 * Dòng phụ trong dropdown: "Pro · Admin".
 * Chỉ ghép từ dữ liệu license THẬT (`verify-license`). `role` ở đây thuần UX —
 * quyền admin thật do requireAdmin() quyết định server-side.
 */
function userSubtitle(plan: string | null, isAdmin: boolean): string | null {
  const parts: string[] = []
  if (plan) parts.push(plan.toUpperCase())
  if (isAdmin) parts.push("Admin")
  return parts.length ? parts.join(" · ") : null
}

export function Header({ onOpenSidebar }: HeaderProps) {
  const { theme, toggleTheme } = useTheme()
  const { collapsed, toggle } = useSidebar()
  const navigate = useNavigate()
  const { signOut } = useAppAuth()
  const { username, initials, role, plan } = useCurrentUser()
  const [loggingOut, setLoggingOut] = useState(false)

  const subtitle = userSubtitle(plan, role === "admin")

  /**
   * Đăng xuất dùng ĐÚNG `signOut()` của AppAuthContext → authService.signOut()
   * → supabase.auth.signOut(). Không tự tạo logic logout riêng.
   *
   * Sau khi session bị xoá, `onAuthStateChange` làm AppAuthGate chuyển sang
   * "unauthenticated" và UNMOUNT toàn bộ cây app (kể cả Header) → không còn UI
   * cũ sót lại. Cờ `loggingOut` chỉ để khoá double-click và hiện spinner trong
   * khoảng thời gian chờ. KHÔNG log token.
   */
  const handleSignOut = async (close: () => void) => {
    if (loggingOut) return
    close()
    setLoggingOut(true)
    try {
      await signOut()
    } catch {
      // signOut có thể lỗi mạng dù session local đã bị xoá. Báo người dùng và
      // mở lại khoá để họ thử lại; AppAuthGate tự chuyển màn hình nếu đã thoát.
      setLoggingOut(false)
      showToast("Không thể đăng xuất. Vui lòng thử lại.")
    }
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur sm:px-6">
      <button
        type="button"
        aria-label="Mở menu điều hướng"
        onClick={onOpenSidebar}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-line/60 hover:text-foreground lg:hidden"
      >
        <Menu className="h-5 w-5" />
      </button>

      <button
        type="button"
        aria-label={collapsed ? "Mở rộng sidebar" : "Thu gọn sidebar"}
        onClick={toggle}
        className="hidden h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-line/60 hover:text-foreground lg:flex"
      >
        {collapsed ? (
          <PanelLeftOpen className="h-5 w-5" />
        ) : (
          <PanelLeftClose className="h-5 w-5" />
        )}
      </button>

      <Breadcrumb />

      <div className="ml-auto flex items-center gap-2">
        <label className="relative hidden md:block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
          <input
            type="search"
            placeholder="Tìm kiếm..."
            aria-label="Tìm kiếm"
            className="h-9 w-56 rounded-full border border-line bg-app pl-9 pr-3 text-sm text-foreground placeholder:text-faint focus:border-primary focus:outline-none"
          />
        </label>

        <button
          type="button"
          aria-label="Thông báo"
          className="relative flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-line/60 hover:text-foreground"
        >
          <Bell className="h-4.5 w-4.5" />
          <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-danger" />
        </button>

        <button
          type="button"
          aria-label={theme === "dark" ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối"}
          onClick={toggleTheme}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-line/60 hover:text-foreground"
        >
          {theme === "dark" ? (
            <Sun className="h-4.5 w-4.5" />
          ) : (
            <Moon className="h-4.5 w-4.5" />
          )}
        </button>

        {/* BƯỚC 7D — user THẬT từ useCurrentUser(), không hardcode "Admin"/"AD".
            Đã bỏ hẳn menu "Hồ sơ"; chỉ còn Cài đặt + Đăng xuất. */}
        <Dropdown
          ariaLabel="Menu người dùng"
          trigger={
            <span className="flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 transition-colors duration-200 hover:bg-line/60">
              <Avatar initials={initials} size="md" />
              <span className="hidden max-w-32 truncate text-sm font-medium text-foreground sm:block">
                {username || "…"}
              </span>
              <ChevronDown className="hidden h-4 w-4 text-faint sm:block" />
            </span>
          }
        >
          {(close) => (
            <>
              <div className="flex items-center gap-2.5 px-3.5 py-2">
                <Avatar initials={initials} size="sm" />
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-foreground">
                    {username || "—"}
                  </div>
                  {subtitle && (
                    <div className="truncate text-xs text-muted">{subtitle}</div>
                  )}
                </div>
              </div>
              <DropdownSeparator />
              <DropdownItem
                onClick={() => {
                  close()
                  navigate("/settings")
                }}
              >
                <Settings className="h-4 w-4" />
                Cài đặt
              </DropdownItem>
              <DropdownSeparator />
              <DropdownItem danger onClick={() => void handleSignOut(close)}>
                {loggingOut ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogOut className="h-4 w-4" />
                )}
                {loggingOut ? "Đang đăng xuất..." : "Đăng xuất"}
              </DropdownItem>
            </>
          )}
        </Dropdown>
      </div>
    </header>
  )
}
