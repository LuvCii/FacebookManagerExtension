import type { ReactNode } from "react"
import { Outlet } from "react-router-dom"
import { AssetTabs, type AssetTabItem } from "../../components/asset/AssetTabs"
import { PageHeader } from "../../components/common/PageHeader"

interface MultiThreadLayoutProps {
  title: string
  description: string
  tabs: AssetTabItem[]
  actions?: ReactNode
}

export function MultiThreadLayout({
  title,
  description,
  tabs,
  actions,
}: MultiThreadLayoutProps) {
  return (
    <div className="space-y-5">
      <PageHeader title={title} description={description} actions={actions} />
      <AssetTabs tabs={tabs} />
      <Outlet />
    </div>
  )
}
