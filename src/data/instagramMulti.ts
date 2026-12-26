import type { InstagramMultiRow, InstagramMultiSettings } from "../types"

export const mockInstagramMultiRows: InstagramMultiRow[] = [
  { id: "ig-1", name: "Đăng reel giới thiệu bộ sưu tập", accountName: "minhanh.store", type: "post", queue: 6, status: "active", lastRun: "2026-09-12 08:40" },
  { id: "ig-2", name: "Story khảo sát khách hàng", accountName: "eva.fashion", type: "story", queue: 2, status: "active", lastRun: "2026-09-12 09:15" },
  { id: "ig-3", name: "Trả lời comment bài viết mới", accountName: "smarthome.vn", type: "comment", queue: 18, status: "restricted", lastRun: "2026-09-11 16:20" },
  { id: "ig-4", name: "Gửi DM cảm ơn khách mua hàng", accountName: "lana.beauty", type: "dm", queue: 27, status: "active", lastRun: "2026-09-12 07:05" },
  { id: "ig-5", name: "Chạy minigame story", accountName: "huongviet.restaurant", type: "story", queue: 0, status: "inactive", lastRun: "2026-09-03 19:30" },
  { id: "ig-6", name: "Đăng lại ảnh khách check-in", accountName: "viettravel.tour", type: "post", queue: 9, status: "active", lastRun: "2026-09-12 06:10" },
  { id: "ig-7", name: "Quản lý bình luận tiêu cực", accountName: "edupro.edu", type: "comment", queue: 41, status: "pending", lastRun: "" },
  { id: "ig-8", name: "DM nhắc lịch hẹn tư vấn", accountName: "minhanh.store", type: "dm", queue: 5, status: "active", lastRun: "2026-09-11 10:45" },
  { id: "ig-9", name: "Story đếm ngược ra mắt", accountName: "eva.fashion", type: "story", queue: 1, status: "restricted", lastRun: "2026-09-10 21:00" },
  { id: "ig-10", name: "Đồng bộ hashtag chiến dịch", accountName: "smarthome.vn", type: "post", queue: 11, status: "active", lastRun: "2026-09-12 05:30" },
]

export const defaultInstagramMultiSettings: InstagramMultiSettings = {
  concurrency: 2,
  delaySeconds: 8,
  autoRetry: true,
  useProxy: false,
  notifyOnComplete: true,
}
