import type { Activity } from "../../types"

export const activityResultLabels: Record<Activity["result"], string> = {
  success: "Thành công",
  warning: "Cảnh báo",
  error: "Lỗi",
}

export function activityResultLabel(result: Activity["result"]): string {
  return activityResultLabels[result]
}
