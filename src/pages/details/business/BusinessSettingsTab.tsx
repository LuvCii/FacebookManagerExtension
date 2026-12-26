import { Save } from "lucide-react"
import { useState } from "react"
import { Navigate, useParams } from "react-router-dom"
import { SectionCard } from "../../../components/common/SectionCard"
import { Button } from "../../../components/ui/Button"
import { Toggle } from "../../../components/ui/Toggle"
import { useBusiness } from "../../../hooks/useBusiness"

const inputClasses =
  "h-9 w-full rounded-lg border border-line bg-app px-3 text-sm text-foreground focus:border-primary focus:outline-none"

export function BusinessSettingsTab() {
  const { businessId } = useParams<{ businessId: string }>()
  const business = useBusiness(businessId)
  const [form, setForm] = useState({ name: business?.name ?? "" })
  const [options, setOptions] = useState({
    autoApprovePartner: false,
    notifyNewAsset: true,
  })

  if (!business) return <Navigate to="/businesses" replace />

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
      <SectionCard title="Thông tin Business" description="Cập nhật tên hiển thị của Business Manager.">
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-muted">Tên Business</span>
            <input
              className={inputClasses}
              value={form.name}
              onChange={(event) => setForm({ name: event.target.value })}
            />
          </label>
          <Button icon={<Save className="h-4 w-4" />}>Lưu thay đổi</Button>
        </div>
      </SectionCard>

      <SectionCard title="Tùy chọn Business" description="Điều chỉnh cách Business xử lý yêu cầu và thông báo.">
        <div className="divide-y divide-line">
          <Toggle
            label="Tự động duyệt yêu cầu đối tác"
            description="Chấp nhận ngay các yêu cầu kết nối đối tác mà không cần duyệt thủ công."
            checked={options.autoApprovePartner}
            onChange={(value) => setOptions((current) => ({ ...current, autoApprovePartner: value }))}
          />
          <Toggle
            label="Thông báo khi có tài sản mới"
            description="Gửi thông báo mỗi khi Business nhận thêm Page hoặc Ad Account."
            checked={options.notifyNewAsset}
            onChange={(value) => setOptions((current) => ({ ...current, notifyNewAsset: value }))}
          />
        </div>
      </SectionCard>
    </div>
  )
}
