import type { ManagedUser } from "../types"

export const mockUsers: ManagedUser[] = [
  { id: "1", name: "Admin", email: "admin@example.com", role: "Quản trị viên", status: "active", avatar: "AD", createdAt: "2023-01-10" },
  { id: "2", name: "Nguyễn Văn A", email: "nguyenvana@example.com", role: "Quản lý tài sản", status: "active", avatar: "NA", createdAt: "2023-03-22" },
  { id: "3", name: "Trần Thị B", email: "tranthib@example.com", role: "Quản lý quảng cáo", status: "active", avatar: "TB", createdAt: "2023-05-14" },
  { id: "4", name: "Lê Văn C", email: "levanc@example.com", role: "Biên tập viên", status: "restricted", avatar: "LC", createdAt: "2023-08-02" },
  { id: "5", name: "Phạm Thị D", email: "phamthid@example.com", role: "Quản lý tài sản", status: "active", avatar: "PD", createdAt: "2024-01-19" },
  { id: "6", name: "Hoàng Văn E", email: "hoangvane@example.com", role: "Xem báo cáo", status: "inactive", avatar: "HE", createdAt: "2024-04-08" },
  { id: "7", name: "Vũ Thị F", email: "vuthif@example.com", role: "Biên tập viên", status: "active", avatar: "VF", createdAt: "2024-06-27" },
  { id: "8", name: "Đặng Minh G", email: "dangminhg@example.com", role: "Quản lý quảng cáo", status: "active", avatar: "DG", createdAt: "2024-09-13" },
  { id: "9", name: "Bùi Thanh H", email: "buithanh@example.com", role: "Xem báo cáo", status: "restricted", avatar: "BH", createdAt: "2025-02-05" },
  { id: "10", name: "Ngô Quốc I", email: "ngoquoci@example.com", role: "Quản lý tài sản", status: "active", avatar: "NI", createdAt: "2025-07-21" },
]

export const mockBusinessUsers: Record<string, string[]> = {
  "1": ["1", "2"],
  "2": ["1", "3"],
  "3": ["2", "4"],
  "4": ["1", "5"],
  "5": ["3", "6"],
  "6": ["2", "7"],
  "7": ["1", "8"],
  "8": ["4", "9"],
  "9": ["2", "10"],
  "10": ["3"],
  "11": ["5", "6"],
  "12": ["1", "7"],
}
