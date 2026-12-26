import { HashRouter } from "react-router-dom"
import { RootRoutes } from "./routes/RootRoutes"
import { ThemeProvider } from "./hooks/useTheme"
import { AppAuthProvider } from "./hooks/useAppAuth"
import { AppAuthGate } from "./components/auth/AppAuthGate"
import { ConfirmDialog } from "./components/common/ConfirmDialog"
import { GlobalLoadingOverlay } from "./components/common/GlobalLoadingOverlay"
import { ToastViewport } from "./components/common/ToastViewport"

function App() {
  return (
    <ThemeProvider>
      {/* BƯỚC 7B — tách nhánh route ở tầng cao.
          Application Login (Supabase Auth) là tầng dùng chung cho CẢ admin và user:
            AppAuthProvider -> AppAuthGate -> HashRouter -> RootRoutes

          Trong RootRoutes:
            * /admin -> AdminRoleGate -> AdminPanel
              (chỉ cần App Auth + Admin role; KHÔNG chạy license/device/Facebook)
            * /*     -> AppLicenseGate -> DeviceRegistrationGate -> FacebookAuthProvider
                        -> StartupGate -> AppRoutes -> Dashboard (flow user giữ nguyên)

          HashRouter được đưa lên NGAY SAU AppAuthGate (trước đây nằm trong
          StartupGate) để việc chọn nhánh admin/user xảy ra TRƯỚC các gate license/
          device. Thứ tự các tầng của user KHÔNG đổi; ConfirmDialog/Toast/Loading
          vẫn mount ở gốc nên dùng được cho cả hai nhánh.
          Extension page không có server-side fallback cho deep link nên dùng
          HashRouter ('#') thay vì BrowserRouter để tránh 404 khi refresh. */}
      <AppAuthProvider>
        <AppAuthGate>
          <HashRouter>
            <RootRoutes />
          </HashRouter>
        </AppAuthGate>
      </AppAuthProvider>
      <ConfirmDialog />
      <GlobalLoadingOverlay />
      <ToastViewport />
    </ThemeProvider>
  )
}

export default App
