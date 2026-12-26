import { useCallback, useEffect, useState, type ReactNode } from "react"
import { RefreshCw, ShieldAlert } from "lucide-react"
import { getOwnAdminRole } from "../../services/adminService"
import { Button } from "../ui/Button"

/**
 * Admin authorization (BƯỚC 7B) — tầng CHỐT của nhánh /admin.
 *
 * Flow admin (đã chốt): AppAuthProvider → AppAuthGate → AdminRoleGate → AdminPanel.
 * KHÔNG đi qua AppLicenseGate / DeviceRegistrationGate / FacebookAuthProvider /
 * StartupGate — admin không cần license, device hay Facebook startup.
 *
 * LƯU Ý BẢO MẬT: kiểm tra role ở đây CHỈ để ẩn UI với user thường (UX).
 * Ranh giới bảo mật THẬT là requireAdmin() trong từng Edge Function
 * (JWT → auth.getUser → profiles.role = admin). User thường cố tình gọi thẳng
 * function vẫn nhận 403. Không tin role từ client.
 */

type Status = "loading" | "authorized" | "forbidden" | "error"

export function AdminRoleGate({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading")

  const check = useCallback(() => {
    setStatus("loading")
    getOwnAdminRole()
      .then((isAdmin) => setStatus(isAdmin ? "authorized" : "forbidden"))
      .catch(() => setStatus("error"))
  }, [])

  useEffect(() => {
    check()
  }, [check])

  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-app px-4">
        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
          <RefreshCw className="h-4 w-4 animate-spin text-primary" />
          Đang kiểm tra quyền quản trị...
        </div>
      </div>
    )
  }

  if (status === "authorized") {
    return <>{children}</>
  }

  const forbidden = status === "forbidden"
  return (
    <div className="flex min-h-screen items-center justify-center bg-app px-4">
      <div className="w-full max-w-md rounded-card border border-line bg-surface p-6 text-center shadow-card">
        <ShieldAlert className="mx-auto h-8 w-8 text-warning" />
        <h1 className="mt-3 text-base font-semibold text-foreground">
          {forbidden ? "Không có quyền quản trị" : "Không kiểm tra được quyền"}
        </h1>
        <p className="mt-2 text-sm text-muted">
          {forbidden
            ? "Tài khoản của bạn không phải quản trị viên. Trang /admin chỉ dành cho admin."
            : "Đã xảy ra lỗi khi xác minh quyền. Hãy thử lại — nếu vẫn lỗi, liên hệ quản trị viên."}
        </p>
        {!forbidden && (
          <Button className="mt-4" variant="secondary" onClick={check}>
            <RefreshCw className="h-4 w-4" />
            Thử lại
          </Button>
        )}
      </div>
    </div>
  )
}
