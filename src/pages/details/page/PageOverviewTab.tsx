import { Navigate, useParams } from "react-router-dom"
import { SectionCard } from "../../../components/common/SectionCard"
import { usePage } from "../../../hooks/usePages"

function formatNumber(value: number): string {
  return new Intl.NumberFormat("vi-VN").format(value)
}

export function PageOverviewTab() {
  const { pageId } = useParams<{ pageId: string }>()
  const page = usePage(pageId)

  if (!page) return <Navigate to="/pages" replace />

  const stats = [
    { label: "Followers", value: formatNumber(page.followers) },
    { label: "Trạng thái", value: page.status },
    { label: "Danh mục", value: page.category },
  ]

  return (
    <SectionCard title="Tổng quan Page" description="Thông tin từ Page đã tải qua Facebook Graph API.">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-card border border-line bg-app px-4 py-3">
            <div className="text-xs text-muted">{stat.label}</div>
            <div className="mt-1 text-xl font-semibold tracking-tight text-foreground">{stat.value}</div>
          </div>
        ))}
      </div>
    </SectionCard>
  )
}
