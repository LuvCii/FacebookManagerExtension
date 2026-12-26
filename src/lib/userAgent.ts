/**
 * Parse User-Agent thành thông tin đọc được cho Settings (BƯỚC 7E).
 *
 * CHỈ để hiển thị "phiên này đến từ browser/OS nào". KHÔNG phải fingerprint:
 *   * không sinh id, không hash, không kết hợp nhiều nguồn tín hiệu;
 *   * không đọc canvas / font / plugin / hardware;
 *   * dữ liệu đầu vào là `sessions.user_agent` do Edge Function ghi lúc tạo
 *     session — frontend KHÔNG tự đọc `navigator.userAgent`.
 *
 * Nhận diện theo UA-String cổ điển (Chrome/Edge/Firefox/Safari). UA lạ hoặc
 * thiếu → trả `null` để UI hiển thị "—" thay vì đoán sai.
 */

export interface UserAgentInfo {
  /** "Chrome 126", "Edge 126", "Firefox 127", "Safari 17"… */
  browser: string
  /** "Windows", "macOS", "Android", "iOS", "Linux", "ChromeOS" */
  os: string
  /** Chuỗi ghép sẵn cho UI: "Chrome · Windows". */
  label: string
}

/**
 * Thứ tự quan trọng: mọi browser nhân Chromium đều tự khai `Chrome/…` và
 * `Safari/…`, nên phải kiểm tra Edge/Opera TRƯỚC Chrome, và Chrome TRƯỚC Safari.
 */
const BROWSER_PATTERNS: { name: string; pattern: RegExp }[] = [
  { name: "Edge", pattern: /(?:Edg|Edge)\/(\d+)/ },
  { name: "Opera", pattern: /(?:OPR|Opera)\/(\d+)/ },
  { name: "Samsung Internet", pattern: /SamsungBrowser\/(\d+)/ },
  { name: "Chrome", pattern: /(?:Chrome|CriOS)\/(\d+)/ },
  { name: "Firefox", pattern: /(?:Firefox|FxiOS)\/(\d+)/ },
  { name: "Safari", pattern: /Version\/(\d+)[\d.]*\s+Safari/ },
]

const OS_PATTERNS: { name: string; pattern: RegExp }[] = [
  // Phải đứng trước Android: UA Android cũng chứa "Linux".
  { name: "Android", pattern: /Android [\d.]+/ },
  { name: "ChromeOS", pattern: /CrOS/ },
  { name: "iOS", pattern: /(?:iPhone|iPad|iPod)/ },
  { name: "macOS", pattern: /Mac OS X|Macintosh/ },
  { name: "Windows", pattern: /Windows NT/ },
  { name: "Linux", pattern: /Linux/ },
]

function detect(
  ua: string,
  patterns: { name: string; pattern: RegExp }[],
): string | null {
  for (const { name, pattern } of patterns) {
    const match = ua.match(pattern)
    if (!match) continue
    // Nhóm bắt phiên bản (nếu có) → "Chrome 126"; không có nhóm → chỉ tên OS.
    return match[1] ? `${name} ${match[1]}` : name
  }
  return null
}

/** `null` khi UA rỗng hoặc không nhận diện được — UI phải hiển thị "—". */
export function parseUserAgent(
  userAgent: string | null | undefined,
): UserAgentInfo | null {
  const ua = userAgent?.trim()
  if (!ua) return null

  const browser = detect(ua, BROWSER_PATTERNS)
  const os = detect(ua, OS_PATTERNS)
  if (!browser && !os) return null

  return {
    browser: browser ?? "Trình duyệt khác",
    os: os ?? "Hệ điều hành khác",
    label: [browser, os].filter(Boolean).join(" · ") || "Không xác định",
  }
}
