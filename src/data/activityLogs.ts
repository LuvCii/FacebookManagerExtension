import type { Activity } from "../types"

export const mockActivityLogs: Activity[] = [
  { id: "1", user: "Admin", action: "Đã đồng bộ", target: "3 Pages mới", result: "success", time: "2026-09-12 08:30" },
  { id: "2", user: "Hệ thống", action: "Cảnh báo", target: "Ad account act_900112237 bị hạn chế", result: "warning", time: "2026-09-12 05:12" },
  { id: "3", user: "Admin", action: "Đã thêm", target: "Business Manager An Cư Land", result: "success", time: "2026-09-11 17:45" },
  { id: "4", user: "Hệ thống", action: "Đồng bộ thất bại", target: "2 tài khoản Facebook", result: "error", time: "2026-09-11 16:20" },
  { id: "5", user: "Nguyễn Văn A", action: "Đã cập nhật", target: "Thông tin 4 Pages", result: "success", time: "2026-09-11 14:02" },
  { id: "6", user: "Trần Thị B", action: "Đã mời", target: "Người dùng mới buithanh@example.com", result: "success", time: "2026-09-11 10:38" },
  { id: "7", user: "Hệ thống", action: "Cảnh báo", target: "Số dư ad account act_900112242 bằng 0", result: "warning", time: "2026-09-10 21:15" },
  { id: "8", user: "Lê Văn C", action: "Đã xóa", target: "Page Bất động sản An Cư khỏi workspace", result: "warning", time: "2026-09-10 15:47" },
  { id: "9", user: "Admin", action: "Đã xác minh", target: "Business Manager TechZone Media", result: "success", time: "2026-09-10 09:26" },
  { id: "10", user: "Hệ thống", action: "Đăng nhập thất bại", target: "Tài khoản hoangvane@example.com", result: "error", time: "2026-09-09 22:58" },
  { id: "11", user: "Phạm Thị D", action: "Đã thêm", target: "Ad account Lana - Retargeting", result: "success", time: "2026-09-09 14:33" },
  { id: "12", user: "Admin", action: "Đã đổi vai trò", target: "Đặng Minh G thành Quản lý quảng cáo", result: "success", time: "2026-09-09 08:11" },
  { id: "13", user: "Hệ thống", action: "Cảnh báo", target: "Page SportHub bị hạn chế quảng cáo", result: "warning", time: "2026-09-08 19:04" },
  { id: "14", user: "Vũ Thị F", action: "Đã đồng bộ", target: "Business Manager EduPro Academy", result: "success", time: "2026-09-08 11:29" },
  { id: "15", user: "Hệ thống", action: "Đồng bộ thất bại", target: "Business Manager VitaCare Health", result: "error", time: "2026-09-07 23:41" },
  { id: "16", user: "Admin", action: "Đã bật", target: "Xác thực 2 lớp cho toàn bộ quản trị viên", result: "success", time: "2026-09-07 09:00" },
]
