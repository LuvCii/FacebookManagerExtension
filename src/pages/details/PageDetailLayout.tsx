import { FileText } from "lucide-react"
import { Navigate, useParams } from "react-router-dom"
import { AssetDetailLayout, type BreadcrumbItem } from "../../components/asset/AssetDetailLayout"
import { AssetHeader } from "../../components/asset/AssetHeader"
import { StatusBadge } from "../../components/common/StatusBadge"
import { TaskStatusBadge } from "../../components/common/TaskStatusBadge"
import { usePage } from "../../hooks/usePages"
import { resolveTaskState, useTaskStates } from "../../hooks/useTaskStates"
import type { AssetTabItem } from "../../components/asset/AssetTabs"

export function PageDetailLayout() {
  const { pageId } = useParams<{ pageId: string }>()
  const page = usePage(pageId)
  const taskStates = useTaskStates()

  if (!page) {
    return <Navigate to="/pages" replace />
  }

  const breadcrumbs: BreadcrumbItem[] = [
    { label: "Pages", to: "/pages" },
    { label: page.name },
  ]

  const tabs: AssetTabItem[] = [
    { label: "Tổng quan", to: `/pages/${page.id}`, end: true },
    { label: "Cài đặt", to: `/pages/${page.id}/settings` },
  ]

  const task = resolveTaskState(taskStates, "page", page)

  return (
    <AssetDetailLayout
      breadcrumbs={breadcrumbs}
      header={
        <AssetHeader
          icon={
            <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary-soft">
              {page.avatar ? (
                <img
                  src={page.avatar}
                  alt={page.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <FileText className="h-5 w-5 text-primary" />
              )}
            </span>
          }
          name={page.name}
          subtitle={page.pageId}
          badges={
            <>
              <StatusBadge status={page.status} />
              <TaskStatusBadge task={task} />
            </>
          }
        />
      }
      tabs={tabs}
    />
  )
}
