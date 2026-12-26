/**
 * Helper định dạng ngày/giờ dùng chung (BƯỚC 7D).
 *
 * Tách ra `lib` vì cả Settings (user) và AdminPanel (admin) đều cần, và
 * `pages/admin/shared.tsx` là chỗ riêng của admin — không nên import chéo.
 */

/** Ngày không giờ: 17/10/2026 */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleDateString("vi-VN")
}

/** Ngày + giờ: 17/10/2026, 08:30 */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleString("vi-VN", { hour12: false })
}

/**
 * "Không giới hạn" khi `expires_at = null` (schema: null = license vô thời hạn).
 */
export function formatExpiry(iso: string | null | undefined): string {
  if (!iso) return "Không giới hạn"
  return formatDate(iso)
}

/**
 * Thời gian tương đối ngắn gọn cho "Hoạt động lần cuối".
 *   < 10s   → "vừa xong"
 *   < 60s   → "N giây trước"
 *   < 60m   → "N phút trước"
 *   < 24h   → "N giờ trước"
 *   < 30d   → "N ngày trước"
 *   xa hơn  → ngày cụ thể
 *
 * Nhận `now` làm tham số để dễ test và để một lần render nhất quán.
 */
export function formatRelativeTime(
  iso: string | null | undefined,
  now: number = Date.now(),
): string {
  if (!iso) return "—"
  const time = new Date(iso).getTime()
  if (Number.isNaN(time)) return "—"

  const diffSec = Math.max(0, Math.round((now - time) / 1000))
  if (diffSec < 10) return "vừa xong"
  if (diffSec < 60) return `${diffSec} giây trước`

  const diffMin = Math.round(diffSec / 60)
  if (diffMin < 60) return `${diffMin} phút trước`

  const diffHour = Math.round(diffMin / 60)
  if (diffHour < 24) return `${diffHour} giờ trước`

  const diffDay = Math.round(diffHour / 24)
  if (diffDay < 30) return `${diffDay} ngày trước`

  return formatDate(iso)
}

/** Số ngày còn lại tới `expires_at` (âm nếu đã quá hạn). */
export function daysUntil(
  iso: string | null | undefined,
  now: number = Date.now(),
): number | null {
  if (!iso) return null
  const time = new Date(iso).getTime()
  if (Number.isNaN(time)) return null
  return Math.floor((time - now) / 86_400_000)
}

/**
 * Rút gọn một UUID thành dạng đọc/đối chiếu được: `DEVICE_A7F2…91BC`.
 *
 * CHỈ để hiển thị. Giá trị ĐẦY ĐỦ vẫn được đưa vào clipboard khi bấm copy, và
 * vào thuộc tính `title` khi hover — người dùng cần đối chiếu chính xác vẫn làm
 * được mà không phải nhìn một chuỗi 36 ký tự.
 *
 * `null`/rỗng → "—" (session tạo trước khi có metadata), KHÔNG suy diễn.
 */
export function shortId(
  value: string | null | undefined,
  prefix: string,
  head = 4,
  tail = 4,
): string {
  const id = value?.trim()
  if (!id) return "—"
  const compact = id.replace(/-/g, "").toUpperCase()
  if (compact.length <= head + tail + 1) return `${prefix}_${compact}`
  return `${prefix}_${compact.slice(0, head)}…${compact.slice(-tail)}`
}
