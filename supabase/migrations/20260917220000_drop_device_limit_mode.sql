-- ============================================================
-- BƯỚC 8 (PHẦN 2/2) — DỌN `device_limit_mode`
--
-- Migration này CHẠY SAU khi Phase 2 (Edge Functions) đã deploy xong và
-- không còn function nào đọc `licenses.device_limit_mode` nữa.
--
-- Lý do tách riêng: `device_limit_mode` vẫn được `verify-license` và
-- `list-users` (bản đang deploy) SELECT. Nếu drop cột ngay trong migration
-- tạo machine layer mà chưa deploy Phase 2 thì verify-license vỡ → chặn
-- truy cập app của toàn bộ user. Tách ra để:
--   1. Apply 20260917210000 (machine layer, GIỮ cột device_limit_mode)
--   2. Deploy Phase 2 (verify-license/list-users/register-device/list-machines)
--   3. Apply migration NÀY (drop cột không còn ai đọc)
--
-- Append-only, không reset DB, không sửa migration cũ.
-- ============================================================

-- License: drop CHECK + cột device_limit_mode
-- Tên constraint lấy từ 20260916000000_license_schema.sql:68
alter table public.licenses
  drop constraint if exists licenses_one_machine_single;
alter table public.licenses
  drop column if exists device_limit_mode;

-- Drop enum type cũ
drop type if exists public.device_limit_mode;
