-- ============================================================
-- BƯỚC 7A — Server-side admin role
--
-- Thêm `profiles.role`: 'user' (mặc định) | 'admin'.
--
-- NGUYÊN TẮC BẢO MẬT:
--   * Role được xác định CHỈ ở server-side theo chuỗi:
--       JWT → auth.getUser() → auth.users.id → profiles.id → profiles.role
--     (xem requireAdmin() trong supabase/functions/_shared/admin.ts).
--   * KHÔNG bao giờ tin role do client gửi (body/header/custom claim).
--   * RLS của profiles (file 20260916000100_license_rls.sql) CHỈ có policy
--     "profiles_select_own" (SELECT). Không có policy INSERT/UPDATE/DELETE
--     cho anon/authenticated → user thường KHÔNG thể tự nâng role qua
--     PostgREST. Chỉ service_role (bypass RLS, dùng trong Edge Function
--     admin) mới ghi được cột role.
--   * Trigger handle_new_user chỉ insert (id, username) → mọi user mới
--     tự động nhận role = 'user' nhờ DEFAULT của cột. Không có cơ chế
--     frontend nào tự đăng ký admin.
--
-- Vì sao text + CHECK thay vì native enum: an toàn tương đương (CHECK
-- enforce ngay tại DB), dễ mở rộng về sau tanpa ALTER TYPE.
--
-- Migration này KHÔNG mất dữ liệu: chỉ thêm cột có default + constraint.
-- ============================================================

alter table public.profiles
  add column if not exists role text not null default 'user';

alter table public.profiles
  drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check check (role in ('user', 'admin'));

-- Không thêm index mới:
--   * requireAdmin() lookup theo profiles.id (đã có PK index).
--   * Bootstrap admin lookup theo username (đã có profiles_username_unique).

-- ============================================================
-- BOOTSTRAP ADMIN ĐẦU TIÊN (thủ công, một lần, an toàn):
--
-- 1. Tạo tài khoản admin tương lai bằng luồng đăng nhập hiện có
--    (hoặc Edge Function create-user sau khi deploy BƯỚC 7A).
-- 2. Chạy MỘT LẦN trong Supabase SQL Editor (đổi 'your_username'):
--
--      update public.profiles
--         set role = 'admin'
--       where username = lower('your_username');
--
-- 3. Xác minh:
--
--      select id, username, role, status
--        from public.profiles
--       where role = 'admin';
--
-- TUYỆT ĐỐI: không hard-code username/password admin trong source,
-- không tạo endpoint cho phép tự nhận admin từ client.
-- ============================================================
