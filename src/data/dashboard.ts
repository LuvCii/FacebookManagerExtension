import type { Activity, HealthMetric, MonthlyPoint, StatItem } from "../types"

export const dashboardStats: StatItem[] = [
  {
    label: "Tổng Pages",
    value: "42",
    delta: "+8%",
    deltaType: "up",
    comparison: "tăng so với 39 tháng trước",
  },
  {
    label: "Business Managers",
    value: "7",
    delta: "+1",
    deltaType: "up",
    comparison: "tăng so với 6 tháng trước",
  },
  {
    label: "Tài khoản quảng cáo",
    value: "28",
    delta: "-3%",
    deltaType: "down",
    comparison: "giảm so với 29 tháng trước",
  },
  {
    label: "Tổng tài sản",
    value: "128",
    delta: "+12%",
    deltaType: "up",
    comparison: "tăng so với 114 tháng trước",
  },
]

export const monthlyStats: MonthlyPoint[] = [
  { month: "01", assets: 92, pages: 30 },
  { month: "02", assets: 95, pages: 31 },
  { month: "03", assets: 94, pages: 32 },
  { month: "04", assets: 100, pages: 34 },
  { month: "05", assets: 108, pages: 36 },
  { month: "06", assets: 105, pages: 37 },
  { month: "07", assets: 118, pages: 39 },
  { month: "08", assets: 115, pages: 40 },
  { month: "09", assets: 128, pages: 42 },
]

export const recentActivities: Activity[] = [
  {
    id: "1",
    user: "Admin",
    action: "Đã đồng bộ",
    target: "3 Pages mới",
    result: "success",
    time: "2 giờ trước",
  },
  {
    id: "2",
    user: "Hệ thống",
    action: "Cảnh báo",
    target: "Ad account bị hạn chế",
    result: "warning",
    time: "5 giờ trước",
  },
  {
    id: "3",
    user: "Admin",
    action: "Đã thêm",
    target: "Business Manager mới",
    result: "success",
    time: "Hôm qua",
  },
  {
    id: "4",
    user: "Hệ thống",
    action: "Đồng bộ thất bại",
    target: "2 tài khoản",
    result: "error",
    time: "Hôm qua",
  },
  {
    id: "5",
    user: "Admin",
    action: "Đã cập nhật",
    target: "Thông tin 4 Pages",
    result: "success",
    time: "2 ngày trước",
  },
]

export const assetDistribution = [
  { name: "Pages", value: 42, color: "#2563eb" },
  { name: "Ad Accounts", value: 28, color: "#7c3aed" },
  { name: "Businesses", value: 7, color: "#16a34a" },
  { name: "Facebook Accounts", value: 51, color: "#d97706" },
]

export const healthMetrics: HealthMetric[] = [
  {
    label: "Tài sản hoạt động",
    sub: "trên tổng 128 tài sản",
    value: 98,
    percent: 77,
    accent: "success",
  },
  {
    label: "Pages đã xác minh",
    sub: "trên tổng 42 Pages",
    value: 27,
    percent: 64,
    accent: "primary",
  },
  {
    label: "Ad account bị hạn chế",
    sub: "trên 28 tài khoản quảng cáo",
    value: 4,
    percent: 14,
    accent: "warning",
  },
]
