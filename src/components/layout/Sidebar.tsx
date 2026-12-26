import { X } from "lucide-react"
import { NavLink } from "react-router-dom"
import { useSidebar } from "../../hooks/sidebarContext"
import { useFacebookAuth } from "../../hooks/facebookAuthContext"
import { useAppLicense } from "../../hooks/appLicenseContext"
import {
  getNavGroupsForPlan,
  primaryItems,
  type NavItem,
} from "./navigation"
import logoTool from "../../images/logo.png"

function Logo() {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <img src={logoTool} alt="Facebook Manager" className="h-8 w-8" />
      <div className="leading-tight">
        <div className="truncate text-sm font-semibold tracking-tight text-foreground">
          Facebook Manager
        </div>
        <div className="truncate text-[10px] tracking-wider text-faint">
          v1.0 · Quản trị tài sản
        </div>
      </div>
    </div>
  )
}

function UserFooter({ collapsed }: { collapsed: boolean }) {
  const { user: facebookUser } = useFacebookAuth()

  return (
    <div
  className={`flex items-center border-t border-line py-4 ${
    collapsed ? "justify-center px-0" : "gap-3 px-5"
  }`}
>
  <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-primary">
    {facebookUser?.pictureUrl ? (
      <img
        src={facebookUser.pictureUrl}
        alt={facebookUser.name}
        className="h-full w-full object-cover"
      />
    ) : (
      <div className="flex h-full w-full items-center justify-center text-xs font-semibold text-white">
        AD
      </div>
    )}
  </div>

  {!collapsed && (
    <div className="min-w-0">
      <div className="truncate text-sm font-medium text-foreground">
        {facebookUser?.name ?? "Đang tải..."}
      </div>

      <div className="truncate text-xs text-muted">
        {facebookUser?.id ?? "Đang tải..."}
      </div>
    </div>
  )}
</div>
  )
}

function NavItemLink({
  item,
  collapsed,
  onNavigate,
}: {
  item: NavItem
  collapsed: boolean
  onNavigate?: () => void
}) {
  const Icon = item.icon
  return (
    <li>
      <NavLink
        to={item.to}
        end={item.to === "/"}
        onClick={onNavigate}
        aria-label={collapsed ? item.label : undefined}
        className={({ isActive }) =>
          `group relative flex items-center rounded-lg py-2 text-sm font-medium transition-colors ${
            collapsed ? "justify-center px-0" : "gap-3 px-3"
          } ${
            isActive
              ? "bg-primary-soft text-primary"
              : "text-muted hover:bg-line/60 hover:text-foreground"
          }`
        }
      >
        <Icon className="h-4 w-4 shrink-0" />
        {!collapsed && <span className="truncate">{item.label}</span>}
        {collapsed && (
          <span
            role="tooltip"
            className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-md border border-line bg-surface px-2 py-1 text-xs font-medium text-foreground opacity-0 shadow-pop transition-opacity group-hover:opacity-100"
          >
            {item.label}
          </span>
        )}
      </NavLink>
    </li>
  )
}

function SidebarContent({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean
  onNavigate?: () => void
}) {
  const { status, license } = useAppLicense()
  const visibleGroups =
    status === "valid" ? getNavGroupsForPlan(license?.plan ?? null) : []

  return (
    <>
      <div
        className={`flex h-16 shrink-0 items-center border-b border-line ${collapsed ? "justify-center px-0" : "px-5"}`}
      >
        {collapsed ? (
          <img
            src={logoTool}
            alt="Facebook Manager"
            className="h-9 w-9 shrink-0 rounded-xl object-contain"
          />
        ) : (
          <Logo />
        )}
      </div>

      <nav
        className={`min-h-0 flex-1 overflow-y-auto overflow-x-hidden py-4 ${collapsed ? "px-2" : "px-3"}`}
      >
        <ul className="space-y-0.5">
          {primaryItems.map((item) => (
            <NavItemLink
              key={item.to}
              item={item}
              collapsed={collapsed}
              onNavigate={onNavigate}
            />
          ))}
        </ul>

        {visibleGroups.map((group) => (
          <div key={group.title} className="mt-6">
            {collapsed ? (
              <div className="mx-1 mb-2 border-t border-line" />
            ) : (
              <div className="mb-2 px-2 text-[10px] font-semibold tracking-widest text-faint uppercase">
                {group.title}
              </div>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => (
                <NavItemLink
                  key={item.to}
                  item={item}
                  collapsed={collapsed}
                  onNavigate={onNavigate}
                />
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <UserFooter collapsed={collapsed} />
    </>
  )
}

export function Sidebar() {
  const { collapsed } = useSidebar()

  return (
    <aside
      className={`hidden shrink-0 flex-col border-r border-line bg-sidebar transition-[width] duration-200 lg:flex ${collapsed ? "w-[68px]" : "w-64"}`}
    >
      <SidebarContent collapsed={collapsed} />
    </aside>
  )
}

export function MobileSidebar({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <button
        type="button"
        aria-label="Đóng menu"
        className="absolute inset-0 bg-black/40"
        onClick={onClose}
      />
      <div className="relative flex h-full w-64 flex-col bg-sidebar shadow-pop">
        <button
          type="button"
          aria-label="Đóng menu"
          onClick={onClose}
          className="absolute right-2 top-4 flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-line"
        >
          <X className="h-4 w-4" />
        </button>
        <SidebarContent collapsed={false} onNavigate={onClose} />
      </div>
    </div>
  )
}
