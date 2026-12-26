import type { AssetType } from "../types"
import { makeTaskKey, updateTaskState } from "./taskStateService"

const runningMessages: Record<AssetType, string> = {
  page: "Đang lấy thông tin Page...",
  business: "Đang lấy danh sách Business Manager...",
  adAccount: "Đang kiểm tra Ad Account...",
  facebookAccount: "Đang đăng nhập Facebook...",
}

export function runSyncDemo(assetType: AssetType, assetIds: string[]): void {
  assetIds.forEach((assetId, index) => {
    const key = makeTaskKey(assetType, assetId)
    const startDelay = index * 400

    window.setTimeout(() => {
      updateTaskState(key, {
        status: "running",
        message: runningMessages[assetType],
        updatedAt: new Date().toISOString(),
      })
    }, startDelay)

    window.setTimeout(() => {
      const hasWarning = index % 4 === 3
      updateTaskState(key, {
        status: hasWarning ? "warning" : "success",
        message: hasWarning
          ? "Đã hoàn thành nhưng có cảnh báo"
          : "Đã hoàn thành",
        updatedAt: new Date().toISOString(),
      })
    }, startDelay + 2200)
  })
}
