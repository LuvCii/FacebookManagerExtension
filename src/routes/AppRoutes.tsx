import { Navigate, Route, Routes, useLocation } from "react-router-dom"
import { useAppLicense } from "../hooks/appLicenseContext"
import { getRestrictedGroup, isGroupAllowed } from "../components/layout/navigation"
import { AdminLayout } from "../components/layout/AdminLayout"
import { NotFoundPage } from "../pages/NotFound"
import { ActivityLogsPage } from "../pages/ActivityLogs"
import { AdAccountsPage } from "../pages/AdAccounts"
import { BusinessesPage } from "../pages/Businesses"
import { DashboardPage } from "../pages/Dashboard"
import { FacebookAccountsPage } from "../pages/FacebookAccounts"
import { PagesPage } from "../pages/Pages"
import { SettingsPage } from "../pages/Settings"
import { PageDetailLayout } from "../pages/details/PageDetailLayout"
import { PageOverviewTab } from "../pages/details/page/PageOverviewTab"
import { PageSettingsTab } from "../pages/details/page/PageSettingsTab"
import { BusinessDetailLayout } from "../pages/details/BusinessDetailLayout"
import { BusinessOverviewTab } from "../pages/details/business/BusinessOverviewTab"
import { BusinessPagesTab } from "../pages/details/business/BusinessPagesTab"
import { BusinessSettingsTab } from "../pages/details/business/BusinessSettingsTab"
import { FacebookMultiPage } from "../pages/multithread/FacebookMultiPage"
import { FacebookOverviewTab } from "../pages/multithread/FacebookOverviewTab"
import { FacebookSettingsTab } from "../pages/multithread/FacebookSettingsTab"
import { InstagramMultiPage } from "../pages/multithread/InstagramMultiPage"
import { InstagramOverviewTab } from "../pages/multithread/InstagramOverviewTab"
import { InstagramSettingsTab } from "../pages/multithread/InstagramSettingsTab"

export function AppRoutes() {
  const { pathname } = useLocation()
  const { status, license } = useAppLicense()
  const restrictedGroup = getRestrictedGroup(pathname)

  if (
    restrictedGroup &&
    (status !== "valid" || !isGroupAllowed(license?.plan ?? null, restrictedGroup))
  ) {
    return <Navigate to="/" replace />
  }

  return (
    <Routes>
      <Route element={<AdminLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="/pages" element={<PagesPage />} />
        <Route path="/pages/:pageId" element={<PageDetailLayout />}>
          <Route index element={<PageOverviewTab />} />
          <Route path="settings" element={<PageSettingsTab />} />
        </Route>
        <Route path="/businesses" element={<BusinessesPage />} />
        <Route path="/businesses/:businessId" element={<BusinessDetailLayout />}>
          <Route index element={<BusinessOverviewTab />} />
          <Route path="pages" element={<BusinessPagesTab />} />
          <Route path="settings" element={<BusinessSettingsTab />} />
        </Route>
        <Route path="/ad-accounts" element={<AdAccountsPage />} />
        <Route path="/facebook-accounts" element={<FacebookAccountsPage />} />
        <Route path="/facebookmulti" element={<FacebookMultiPage />}>
          <Route index element={<FacebookOverviewTab />} />
          <Route path="settings" element={<FacebookSettingsTab />} />
        </Route>
        <Route path="/instagrammulti" element={<InstagramMultiPage />}>
          <Route index element={<InstagramOverviewTab />} />
          <Route path="settings" element={<InstagramSettingsTab />} />
        </Route>
        <Route path="/activity-logs" element={<ActivityLogsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
