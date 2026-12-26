import type { Partner } from "../types"

export const mockPartners: Partner[] = [
  { id: "pt1", name: "Agency MediaPro", type: "Agency", access: "Quản lý quảng cáo", status: "accepted", addedAt: "2024-01-18" },
  { id: "pt2", name: "Đối tác vận chuyển Nhanh Express", type: "Vendor", access: "Chỉ xem", status: "accepted", addedAt: "2024-03-02" },
  { id: "pt3", name: "Studio Ảnh Sáng Tạo", type: "Vendor", access: "Chỉ xem", status: "pending", addedAt: "2024-05-11" },
  { id: "pt4", name: "Khách hàng thân thiết - Chuỗi bán lẻ ABC", type: "Khách hàng", access: "Chỉ xem", status: "accepted", addedAt: "2023-11-27" },
  { id: "pt5", name: "Agency Tăng Trưởng Xanh", type: "Agency", access: "Toàn quyền", status: "revoked", addedAt: "2023-08-14" },
  { id: "pt6", name: "Đối tác logistics Toàn Phát", type: "Vendor", access: "Chỉ xem", status: "accepted", addedAt: "2024-06-20" },
  { id: "pt7", name: "Agency Digital Wave", type: "Agency", access: "Quản lý quảng cáo", status: "accepted", addedAt: "2024-02-05" },
  { id: "pt8", name: "Khách hàng doanh nghiệp - XYZ Corp", type: "Khách hàng", access: "Chỉ xem", status: "pending", addedAt: "2024-07-09" },
]

export const mockBusinessPartners: Record<string, string[]> = {
  "1": ["pt1", "pt2", "pt3"],
  "2": ["pt4", "pt7"],
  "3": ["pt5"],
  "4": ["pt6", "pt8"],
  "5": ["pt1"],
  "6": ["pt2"],
  "7": ["pt3", "pt7"],
  "8": ["pt4"],
  "9": ["pt5"],
  "10": ["pt6"],
  "11": ["pt7"],
  "12": ["pt8"],
}
