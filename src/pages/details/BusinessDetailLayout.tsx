import { Building2 } from "lucide-react"
import { Navigate, useParams } from "react-router-dom"
import { AssetDetailLayout, type BreadcrumbItem } from "../../components/asset/AssetDetailLayout"
import { AssetHeader } from "../../components/asset/AssetHeader"
import { StatusBadge, VerificationBadge } from "../../components/common/StatusBadge"
import { TaskStatusBadge } from "../../components/common/TaskStatusBadge"
import { useBusiness } from "../../hooks/useBusiness"
import { resolveTaskState, useTaskStates } from "../../hooks/useTaskStates"
import type { AssetTabItem } from "../../components/asset/AssetTabs"

export function BusinessDetailLayout() {
  const { businessId } = useParams<{ businessId: string }>()
  const business = useBusiness(businessId)
  const taskStates = useTaskStates()

  if (!business) {
    return <Navigate to="/businesses" replace />
  }

  const breadcrumbs: BreadcrumbItem[] = [
    { label: "Business Managers", to: "/businesses" },
    { label: business.name },
  ]

  const tabs: AssetTabItem[] = [
    { label: "Tổng quan", to: `/businesses/${business.id}`, end: true },
    { label: "Pages", to: `/businesses/${business.id}/pages` },
    { label: "Cài đặt", to: `/businesses/${business.id}/settings` },
  ]

  const task = resolveTaskState(taskStates, "business", business)

  return (
    <AssetDetailLayout
      breadcrumbs={breadcrumbs}
      header={
        <AssetHeader
          icon={
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-success-soft text-success">
              <Building2 className="h-5 w-5" />
            </span>
          }
          name={business.name}
          subtitle={business.businessId}
          badges={
            <>
              <VerificationBadge verification={business.verification} />
              <StatusBadge status={business.status} />
              <TaskStatusBadge task={task} />
            </>
          }
        />
      }
      tabs={tabs}
    />
  )
}
