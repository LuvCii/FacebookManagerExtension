import {
  Building2,
  Clock,
  FileText,
  LayoutDashboard,
  ListTodo,
  ScanFace,
  Settings,
  Wallet,
  type LucideIcon,
} from "lucide-react"

export type NavGroupKey = "assets" | "multi" | "system"
export type Plan = "pro" | "multi" | "manager" | null | string

export interface NavItem {
  label: string
  to: string
  icon: LucideIcon
  group?: NavGroupKey
}

export interface NavGroup {
  title: string
  key: NavGroupKey
  items: NavItem[]
}

const planGroups: Record<string, NavGroupKey[]> = {
  pro: ["assets", "multi", "system"],
  multi: ["multi", "system"],
  manager: ["assets", "system"],
}

export const primaryItems: NavItem[] = [
  { label: "Tổng quan", to: "/", icon: LayoutDashboard },
]

export const navGroups: NavGroup[] = [
  {
    key: "assets",
    title: "Quản lý tài sản",
    items: [
      { label: "Business Managers", to: "/businesses", icon: Building2, group: "assets" },
      { label: "Pages", to: "/pages", icon: FileText, group: "assets" },
      { label: "Ad Accounts", to: "/ad-accounts", icon: Wallet, group: "assets" },
      { label: "Facebook Accounts", to: "/facebook-accounts", icon: ScanFace, group: "assets" },
    ],
  },
  {
    key: "multi",
    title: "Multi Thread",
    items: [
      { label: "Facebook", to: "/facebookmulti", icon: ListTodo, group: "multi" },
      { label: "Instagram", to: "/instagrammulti", icon: ListTodo, group: "multi" },
    ],
  },
  {
    key: "system",
    title: "Hệ thống",
    items: [
      { label: "Activity Logs", to: "/activity-logs", icon: Clock, group: "system" },
      { label: "Settings", to: "/settings", icon: Settings, group: "system" },
    ],
  },
]

export function allowedGroupsForPlan(plan: Plan): NavGroupKey[] {
  return planGroups[plan ?? ""] ?? ["system"]
}

export function isGroupAllowed(plan: Plan, group: NavGroupKey): boolean {
  return allowedGroupsForPlan(plan).includes(group)
}

export function getNavGroupsForPlan(plan: Plan): NavGroup[] {
  const allowed = allowedGroupsForPlan(plan)
  return navGroups.filter((group) => allowed.includes(group.key))
}

export function getRestrictedGroup(path: string): NavGroupKey | null {
  const item = navGroups
    .flatMap((group) => group.items)
    .find((candidate) => path === candidate.to || path.startsWith(`${candidate.to}/`))
  return item?.group ?? null
}

export function findNavLabel(path: string): string | null {
  const all = [...primaryItems, ...navGroups.flatMap((group) => group.items)]
  const found =
    all.find((item) => item.to === path) ??
    all.find((item) => item.to !== "/" && path.startsWith(`${item.to}/`))
  return found?.label ?? null
}
