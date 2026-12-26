import type { FacebookMultiRow, FacebookMultiSettings } from "../types"

export const mockFacebookMultiRows: FacebookMultiRow[] = [
  { id: "fb-1", name: "Chiến dịch ra mắt sản phẩm mới", pageName: "Cửa hàng Minh Anh", type: "post", queue: 12, status: "active", lastRun: "2026-09-12 08:15" },
  { id: "fb-2", name: "Phản hồi bình luận khách hàng", pageName: "Thời trang Eva", type: "comment", queue: 45, status: "active", lastRun: "2026-09-12 09:02" },
  { id: "fb-3", name: "Trả lời tin nhắn inbox", pageName: "Đồ gia dụng SmartHome", type: "message", queue: 8, status: "restricted", lastRun: "2026-09-11 17:40" },
  { id: "fb-4", name: "Đăng bài khuyến mãi cuối tuần", pageName: "Mỹ phẩm Lana Beauty", type: "post", queue: 3, status: "active", lastRun: "2026-09-12 07:30" },
  { id: "fb-5", name: "Chăm sóc khách hàng cũ", pageName: "Nhà hàng Hương Việt", type: "message", queue: 20, status: "inactive", lastRun: "2026-09-05 14:22" },
  { id: "fb-6", name: "Seeding hội nhóm du lịch", pageName: "Du lịch Việt Travel", type: "comment", queue: 33, status: "active", lastRun: "2026-09-12 06:45" },
  { id: "fb-7", name: "Thông báo lịch khai giảng", pageName: "Giáo dục EduPro", type: "post", queue: 5, status: "pending", lastRun: "" },
  { id: "fb-8", name: "Xử lý khiếu nại đơn hàng", pageName: "Cửa hàng Minh Anh", type: "message", queue: 14, status: "restricted", lastRun: "2026-09-10 11:05" },
  { id: "fb-9", name: "Mini game tăng tương tác", pageName: "Thời trang Eva", type: "post", queue: 0, status: "active", lastRun: "2026-09-09 20:11" },
  { id: "fb-10", name: "Quét bình luận spam", pageName: "Đồ gia dụng SmartHome", type: "comment", queue: 62, status: "active", lastRun: "2026-09-12 05:59" },
]

export const defaultFacebookMultiSettings: FacebookMultiSettings = {
  concurrency: 3,
  delaySeconds: 5,
  autoRetry: true,
  stopOnError: false,
  notifyOnComplete: true,
}
