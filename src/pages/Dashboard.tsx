import {
  ArrowRight,
  Building2,
  Download,
  FileText,
  Layers,
  RefreshCw,
  Wallet,
  type LucideIcon,
} from "lucide-react"
import { Link } from "react-router-dom"
import { RingMetric } from "../components/common/RingMetric"
import { StatCard } from "../components/common/StatCard"
import { ActivityFeed } from "../components/dashboard/ActivityFeed"
import { MonthlyStatsChart } from "../components/dashboard/MonthlyStatsChart"
import { Button } from "../components/ui/Button"
import { useCurrentUser } from "../hooks/useCurrentUser"
import {
  assetDistribution,
  dashboardStats,
  healthMetrics,
} from "../data/dashboard"
import type { Accent } from "../types"


const statMeta: { icon: LucideIcon; accent: Accent }[] = [
  { icon: FileText, accent: "primary" },
  { icon: Building2, accent: "success" },
  { icon: Wallet, accent: "danger" },
  { icon: Layers, accent: "violet" },
]

const distributionStyles = [
  { dot: "bg-primary", bar: "bg-primary" },
  { dot: "bg-violet", bar: "bg-violet" },
  { dot: "bg-success", bar: "bg-success" },
  { dot: "bg-warning", bar: "bg-warning" },
]

const totalAssets = assetDistribution.reduce(
  (sum, item) => sum + item.value,
  0,
)

function todayLabel(): string {
  return new Intl.DateTimeFormat("vi-VN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date())
}


export function DashboardPage() {
  const { username } = useCurrentUser()

  return (
    <div className="space-y-6">
    
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-widest text-faint uppercase">
            {todayLabel()}
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Xin chào, <span className="text-primary">{username || "bạn"}</span>
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Tổng quan toàn bộ tài sản Facebook trong workspace của bạn: Pages,
            Business Managers, tài khoản quảng cáo và tài khoản Facebook đều
            đang được theo dõi và đồng bộ.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" icon={<Download className="h-4 w-4" />}>
            Xuất báo cáo
          </Button>
          <Button icon={<RefreshCw className="h-4 w-4" />}>
            Đồng bộ tài sản
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {dashboardStats.map((stat, index) => (
          <StatCard
            key={stat.label}
            stat={stat}
            icon={statMeta[index].icon}
            accent={statMeta[index].accent}
          />
        ))}
      </div>

      <section className="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold tracking-widest text-faint uppercase">
              Tổng quan
            </p>
            <h2 className="mt-1 text-base font-semibold text-foreground">
              Phân bổ tài sản
            </h2>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
          {assetDistribution.map((item, index) => {
            const percent = Math.round((item.value / totalAssets) * 100)
            return (
              <div key={item.name}>
                <div className="flex items-center gap-2 text-sm text-muted">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${distributionStyles[index].dot}`}
                  />
                  <span className="truncate">{item.name}</span>
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-semibold tracking-tight text-foreground">
                    {item.value}
                  </span>
                  <span className="text-xs text-faint">{percent}%</span>
                </div>
                <div className="mt-3 h-1 overflow-hidden rounded-full bg-line">
                  <div
                    className={`h-full rounded-full ${distributionStyles[index].bar}`}
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </div>
            )
          })}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-line pt-5 sm:grid-cols-3">
          {healthMetrics.map((metric) => (
            <RingMetric key={metric.label} metric={metric} />
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <section className="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6 xl:col-span-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-semibold tracking-widest text-faint uppercase">
                Hiệu suất
              </p>
              <h2 className="mt-1 text-base font-semibold text-foreground">
                Thống kê theo tháng
              </h2>
            </div>
            <div className="flex items-center gap-4 text-xs text-muted">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-primary" />
                Tổng tài sản
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-violet" />
                Pages
              </span>
            </div>
          </div>
          <div className="mt-5">
            <MonthlyStatsChart />
          </div>
        </section>

        <section className="rounded-card border border-line bg-surface p-5 shadow-card sm:p-6 xl:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-semibold tracking-widest text-faint uppercase">
                Gần đây
              </p>
              <h2 className="mt-1 text-base font-semibold text-foreground">
                Hoạt động gần đây
              </h2>
            </div>
            <Link
              to="/activity-logs"
              className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:text-primary-hover"
            >
              Xem tất cả
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-4">
            <ActivityFeed />
          </div>
        </section>
      </div>
    </div>
  )
}
