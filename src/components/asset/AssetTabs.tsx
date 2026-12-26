import { NavLink } from "react-router-dom"

export interface AssetTabItem {
  label: string
  to: string
  end?: boolean
}

export function AssetTabs({ tabs }: { tabs: AssetTabItem[] }) {
  return (
    <nav
      aria-label="Tab quản lý tài sản"
      className="flex gap-1 overflow-x-auto border-b border-line"
    >
      {tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.end}
          className={({ isActive }) =>
            `whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              isActive
                ? "border-primary text-primary"
                : "border-transparent text-muted hover:text-foreground"
            }`
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  )
}
