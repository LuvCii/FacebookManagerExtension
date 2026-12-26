import { createClient, type SupabaseClient } from "@supabase/supabase-js"

/**
 * Supabase client dùng chung cho toàn bộ Extension.
 *
 * CHỈ dùng URL + anon/public key. Tuyệt đối không đưa service_role hay bất kỳ
 * secret nào vào bundle chạy trong Chrome Extension.
 */

const STORAGE_KEY = "fb-manager-auth"

type StorageAdapter = {
  getItem(key: string): string | null | Promise<string | null>
  setItem(key: string, value: string): void | Promise<void>
  removeItem(key: string): void | Promise<void>
}

/**
 * MV3: session phải sống sót khi đóng/mở lại tab Extension và khi khởi động
 * lại trình duyệt.
 *
 * - Ưu tiên `chrome.storage.local`: bền vững, không bị "clear site data" của
 *   trình duyệt xoá như localStorage của origin thường, và là nơi sẽ dùng chung
 *   cho installation_id ở các bước sau.
 * - Fallback `localStorage` khi chạy `npm run dev` trên trình duyệt thường
 *   (không có `chrome.storage`), để dev không bị vỡ.
 */
function createStorageAdapter(): StorageAdapter {
  const chromeLocal =
    typeof chrome !== "undefined" ? chrome.storage?.local : undefined

  if (chromeLocal) {
    return {
      getItem: (key) =>
        chromeLocal
          .get(key)
          .then((items) => (items[key] as string | undefined) ?? null),
      setItem: (key, value) => chromeLocal.set({ [key]: value }),
      removeItem: (key) => chromeLocal.remove(key),
    }
  }

  return {
    getItem: (key) => localStorage.getItem(key),
    setItem: (key, value) => localStorage.setItem(key, value),
    removeItem: (key) => localStorage.removeItem(key),
  }
}

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as
  | string
  | undefined

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    "Thiếu cấu hình Supabase. Hãy đặt VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY trong file .env",
  )
}

export const supabase: SupabaseClient = createClient(
  supabaseUrl,
  supabaseAnonKey,
  {
    auth: {
      storage: createStorageAdapter(),
      storageKey: STORAGE_KEY,
      persistSession: true,
      autoRefreshToken: true,
      // App dùng HashRouter ('#' cho route). Phải tắt detectSessionInUrl và
      // dùng PKCE để Supabase không ghi/đọc token vào URL hash gây xung đột.
      detectSessionInUrl: false,
      flowType: "pkce",
    },
  },
)
