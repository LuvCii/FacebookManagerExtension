import { Save } from "lucide-react"
import { useState } from "react"
import { Navigate, useParams } from "react-router-dom"
import { SectionCard } from "../../../components/common/SectionCard"
import { Button } from "../../../components/ui/Button"
import { Toggle } from "../../../components/ui/Toggle"
import { usePage } from "../../../hooks/usePages"

const inputClasses =
  "h-9 w-full rounded-lg border border-line bg-app px-3 text-sm text-foreground focus:border-primary focus:outline-none"

export function PageSettingsTab() {
  const { pageId } = useParams<{ pageId: string }>()
  const page = usePage(pageId)
  const [form, setForm] = useState({
    name: page?.name ?? "",
    category: page?.category ?? "",
  })
  const [notifications, setNotifications] = useState({
    commentAlert: true,
    autoHideSpam: false,
  })

  if (!page) return <Navigate to="/pages" replace />

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
      <SectionCard
        title="Thông tin cơ bản"
        description="Cập nhật tên và danh mục hiển thị của Page."
      >
        <div className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-muted">
              Tên Page
            </span>
            <input
              className={inputClasses}
              value={form.name}
              onChange={(event) =>
                setForm((current) => ({ ...current, name: event.target.value }))
              }
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-muted">
              Danh mục
            </span>
            <input
              className={inputClasses}
              value={form.category}
              onChange={(event) =>
                setForm((current) => ({ ...current, category: event.target.value }))
              }
            />
          </label>
          <Button icon={<Save className="h-4 w-4" />}>Lưu thay đổi</Button>
        </div>
      </SectionCard>

      <SectionCard
        title="Tùy chọn Page"
        description="Điều chỉnh cách Page xử lý bình luận và thông báo."
      >
        <div className="divide-y divide-line">
          <Toggle
            label="Thông báo bình luận mới"
            description="Nhận thông báo ngay khi có bình luận mới trên Page."
            checked={notifications.commentAlert}
            onChange={(value) =>
              setNotifications((current) => ({ ...current, commentAlert: value }))
            }
          />
          <Toggle
            label="Tự động ẩn bình luận spam"
            description="Ẩn bình luận bị nghi ngờ là spam trước khi cần duyệt."
            checked={notifications.autoHideSpam}
            onChange={(value) =>
              setNotifications((current) => ({ ...current, autoHideSpam: value }))
            }
          />
        </div>
      </SectionCard>
    </div>
  )
}
