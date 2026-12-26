import { ChevronRight } from "lucide-react"
import type { ReactNode } from "react"
import { Link, Outlet, useLocation } from "react-router-dom"
import { AssetTabs, type AssetTabItem } from "./AssetTabs"

export interface BreadcrumbItem {
  label: string
  to?: string
}

interface AssetDetailLayoutProps {
  breadcrumbs: BreadcrumbItem[]
  header: ReactNode
  tabs: AssetTabItem[]
}

export function AssetDetailLayout({
  breadcrumbs,
  header,
  tabs,
}: AssetDetailLayoutProps) {
  const { pathname } = useLocation()
  const activeTab =
    tabs.find((tab) => pathname === tab.to) ??
    tabs.find((tab) => pathname.startsWith(`${tab.to}/`))

  return (
    <div className="space-y-5">
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-1.5 text-sm"
      >
        <Link to="/" className="text-muted hover:text-foreground">
          Dashboard
        </Link>
        {breadcrumbs.map((item) => (
          <span key={item.label} className="flex items-center gap-1.5">
            <ChevronRight className="h-3.5 w-3.5 text-faint" />
            {item.to ? (
              <Link to={item.to} className="text-muted hover:text-foreground">
                {item.label}
              </Link>
            ) : (
              <span className="font-medium text-foreground">{item.label}</span>
            )}
          </span>
        ))}
        {activeTab && (
          <span className="flex items-center gap-1.5">
            <ChevronRight className="h-3.5 w-3.5 text-faint" />
            <span className="font-medium text-foreground">
              {activeTab.label}
            </span>
          </span>
        )}
      </nav>

      {header}
      <AssetTabs tabs={tabs} />
      <Outlet />
    </div>
  )
}
