-- ============================================================
-- BƯỚC 2 — Row Level Security (RLS)
--
-- NGUYÊN TẮC BẢO MẬT (đã xác nhận):
--   * Client = Chrome Extension (anon / authenticated). KHÔNG tin tưởng.
--   * service_role key CHỈ nằm ở Edge Function — role này BYPASS RLS,
--     dùng để đọc/ghi licenses/devices/sessions phía server.
--   * anon key nhúng trong extension: an toàn vì RLS chặn bên dưới.
--
-- RLS trong Supabase là DENY-BY-DEFAULT: khi bật RLS mà không có policy nào
-- áp dụng cho role hiện tại => role đó KHÔNG đọc/ghi được gì.
-- ============================================================

alter table public.licenses enable row level security;
alter table public.profiles enable row level security;
alter table public.devices  enable row level security;
alter table public.sessions enable row level security;

-- ---------- profiles ----------
-- User chỉ ĐỌC được row của chính mình. KHÔNG cho client ghi.
-- (username/license_id/status do Edge Function / trigger quản lý.)
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

-- ---------- licenses ----------
-- KHÔNG tạo policy nào cho anon/authenticated
--   => client bị chặn hoàn toàn (không đọc, không ghi).
-- Thông tin license cần hiển thị trên UI (status, expires_at, plan) sẽ do
-- Edge Function verify-license trả về, KHÔNG đọc trực tiếp bảng.
-- Lý do: tránh lộ `key` và tránh client suy luận/sửa trạng thái license.

-- ---------- devices ----------
-- KHÔNG có policy cho client => chặn hoàn toàn.
-- Việc đăng ký device, giới hạn max_devices, revoke device đều do Edge Function.

-- ---------- sessions ----------
-- KHÔNG có policy cho client => chặn hoàn toàn.
-- Tạo session, cập nhật last_active_at, revoke session đều do Edge Function.

-- ============================================================
-- TÓM TẮT QUYỀN (sau bước này)
-- ------------------------------------------------------------
-- authenticated (user đã login):
--   profiles  : SELECT (chỉ row của mình)
--   licenses  : KHÔNG có quyền
--   devices   : KHÔNG có quyền
--   sessions  : KHÔNG có quyền
-- anon (chưa login):
--   tất cả    : KHÔNG có quyền
-- service_role (CHỈ Edge Function):
--   tất cả    : toàn quyền (BYPASS RLS) — đọc/ghi license, device, session,
--               revoke, cập nhật trạng thái.
-- ============================================================
