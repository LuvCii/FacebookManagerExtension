import { Moon, Sun } from "lucide-react"
import { PageHeader } from "../components/common/PageHeader"
import { AccountInfoCard } from "../components/settings/AccountInfoCard"
import { SessionsCard } from "../components/settings/SessionsCard"
import { useCurrentUser } from "../hooks/useCurrentUser"
import { useMySessions } from "../hooks/useMySessions"
import { useAppLicense } from "../hooks/appLicenseContext"
import { useTheme } from "../hooks/themeContext"

function SettingsCard({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <section className="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      <p className="mt-1 text-sm text-muted">{description}</p>
      <div className="mt-4">{children}</div>
    </section>
  )
}

export function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const { license } = useAppLicense()
  const { initials } = useCurrentUser()
  const mySessions = useMySessions()

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Cấu hình hệ thống và tùy chỉnh cá nhân."
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="space-y-6">
          <AccountInfoCard
            license={license}
            initials={initials}
            activeDeviceCount={
              mySessions.status === "ready"
                ? mySessions.summary.active_device_count
                : null
            }
          />
          <SessionsCard
            status={mySessions.status}
            sessions={mySessions.sessions}
            summary={mySessions.summary}
            message={mySessions.message}
            reload={mySessions.reload}
          />
        </div>

        <SettingsCard
          title="Giao diện"
          description="Chọn chế độ hiển thị cho toàn bộ hệ thống."
        >
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setTheme("light")}
              aria-pressed={theme === "light"}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium transition-colors ${
                theme === "light"
                  ? "border-primary bg-primary-soft text-primary"
                  : "border-line bg-app text-muted hover:text-foreground"
              }`}
            >
              <Sun className="h-4 w-4" />
              Chế độ sáng
            </button>
            <button
              type="button"
              onClick={() => setTheme("dark")}
              aria-pressed={theme === "dark"}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium transition-colors ${
                theme === "dark"
                  ? "border-primary bg-primary-soft text-primary"
                  : "border-line bg-app text-muted hover:text-foreground"
              }`}
            >
              <Moon className="h-4 w-4" />
              Chế độ tối
            </button>
          </div>
        </SettingsCard>

      </div>
    </div>
  )
}
