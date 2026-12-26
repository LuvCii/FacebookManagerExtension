import { MultiThreadLayout } from "./MultiThreadLayout"
import type { AssetTabItem } from "../../components/asset/AssetTabs"

const tabs: AssetTabItem[] = [
  { label: "Tổng quan", to: "/instagrammulti", end: true },
  { label: "Cài đặt", to: "/instagrammulti/settings" },
]

export function InstagramMultiPage() {
  return (
    <MultiThreadLayout
      title="Instagram"
      description="Quản lý các luồng xử lý Instagram đang chạy."
      tabs={tabs}
    />
  )
}
