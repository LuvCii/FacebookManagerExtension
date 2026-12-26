import { Route, Routes } from "react-router-dom"
import { AppRoutes } from "./AppRoutes"
import { AdminRoleGate } from "../components/auth/AdminRoleGate"
import { AdminPanel } from "../pages/admin/AdminPanel"
import { AppLicenseProvider } from "../hooks/useAppLicense"
import { AppLicenseGate } from "../components/auth/AppLicenseGate"
import { DeviceRegistrationProvider } from "../hooks/useDeviceRegistration"
import { DeviceRegistrationGate } from "../components/auth/DeviceRegistrationGate"
import { FacebookAuthProvider } from "../hooks/useFacebookAuth"
import { StartupGate } from "../components/auth/StartupGate"

/**
 * Tách nhánh route ở tầng cao nhất (BƯỚC 7B).
 *
 * Cả HAI nhánh đều nằm sau AppAuthProvider → AppAuthGate (xem App.tsx), nên
 * đều yêu cầu Application Login (Supabase Auth).
 *
 * ADMIN (đã chốt: App Auth + Admin role, KHÔNG license/device/Facebook):
 *   /admin → AdminRoleGate → AdminPanel
 *
 * USER (giữ NGUYÊN flow cũ, không đổi thứ tự tầng):
 *   /* → AppLicenseProvider → AppLicenseGate
 *       → DeviceRegistrationProvider → DeviceRegistrationGate
 *       → FacebookAuthProvider → StartupGate → AppRoutes → Dashboard
 *
 * `/admin/*` được React Router xếp hạng cao hơn `/*` nên đường dẫn admin không
 * bao giờ rơi vào nhánh user (không chạy license/device/Facebook startup).
 */

function UserApp() {
  return (
    <AppLicenseProvider>
      <AppLicenseGate>
        <DeviceRegistrationProvider>
          <DeviceRegistrationGate>
            <FacebookAuthProvider>
              <StartupGate>
                <AppRoutes />
              </StartupGate>
            </FacebookAuthProvider>
          </DeviceRegistrationGate>
        </DeviceRegistrationProvider>
      </AppLicenseGate>
    </AppLicenseProvider>
  )
}

function AdminApp() {
  return (
    <AdminRoleGate>
      <AdminPanel />
    </AdminRoleGate>
  )
}

export function RootRoutes() {
  return (
    <Routes>
      <Route path="/admin/*" element={<AdminApp />} />
      <Route path="/*" element={<UserApp />} />
    </Routes>
  )
}
