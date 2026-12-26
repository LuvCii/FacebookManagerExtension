import { useState } from "react"
import { SectionCard } from "../../components/common/SectionCard"
import { Button } from "../../components/ui/Button"
import { Toggle } from "../../components/ui/Toggle"
import { defaultInstagramMultiSettings } from "../../data/instagramMulti"
import type { InstagramMultiSettings } from "../../types"

const inputClasses =
  "h-9 w-full rounded-lg border border-line bg-app px-3 text-sm text-foreground focus:border-primary focus:outline-none"

export function InstagramSettingsTab() {
  const [settings, setSettings] = useState<InstagramMultiSettings>(
    defaultInstagramMultiSettings,
  )
  const [saved, setSaved] = useState(false)

  const update = <K extends keyof InstagramMultiSettings>(
    key: K,
    value: InstagramMultiSettings[K],
  ) => {
    setSettings((current) => ({ ...current, [key]: value }))
    setSaved(false)
  }

  return (
    <SectionCard
      title="Cài đặt Instagram"
      description="Cấu hình cách các luồng Instagram trong tab Tổng quan được chạy và xử lý."
    >
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-muted">
              Số luồng chạy song song
            </span>
            <input
              type="number"
              min={1}
              max={20}
              className={inputClasses}
              value={settings.concurrency}
              onChange={(event) =>
                update("concurrency", Number(event.target.value))
              }
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-muted">
              Độ trễ giữa các hành động (giây)
            </span>
            <input
              type="number"
              min={0}
              max={300}
              className={inputClasses}
              value={settings.delaySeconds}
              onChange={(event) =>
                update("delaySeconds", Number(event.target.value))
              }
            />
          </label>
        </div>

        <div className="divide-y divide-line border-y border-line">
          <Toggle
            checked={settings.autoRetry}
            onChange={(value) => update("autoRetry", value)}
            label="Tự động thử lại khi lỗi"
            description="Luồng sẽ chạy lại hành động thất bại trước khi dừng hẳn."
          />
          <Toggle
            checked={settings.useProxy}
            onChange={(value) => update("useProxy", value)}
            label="Dùng proxy khi gửi tin nhắn"
            description="Giảm rủi ro bị giới hạn khi gửi DM số lượng lớn."
          />
          <Toggle
            checked={settings.notifyOnComplete}
            onChange={(value) => update("notifyOnComplete", value)}
            label="Thông báo khi hoàn thành"
            description="Gửi thông báo khi toàn bộ hàng đợi của luồng đã xử lý xong."
          />
        </div>

        <div className="flex items-center gap-2">
          <Button onClick={() => setSaved(true)}>Lưu thay đổi</Button>
          {saved && (
            <span className="text-sm text-success">
              Đã lưu cấu hình Instagram.
            </span>
          )}
        </div>
      </div>
    </SectionCard>
  )
}
