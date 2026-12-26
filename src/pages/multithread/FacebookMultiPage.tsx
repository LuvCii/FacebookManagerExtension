import { MultiThreadLayout } from "./MultiThreadLayout"
import type { AssetTabItem } from "../../components/asset/AssetTabs"

const tabs: AssetTabItem[] = [
  { label: "Tổng quan", to: "/facebookmulti", end: true },
  { label: "Cài đặt", to: "/facebookmulti/settings" },
]

export function FacebookMultiPage() {
  return (
    <MultiThreadLayout
      title="Facebook"
      description="Quản lý các luồng xử lý Facebook đang chạy."
      tabs={tabs}
    />
  )
}
