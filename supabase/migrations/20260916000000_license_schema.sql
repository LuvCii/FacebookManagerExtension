-- ============================================================
-- BƯỚC 2 — Schema License / Auth (Supabase / Postgres)
-- Project: Chrome Extension "Facebook Manager"
--
-- PHẠM VI BƯỚC NÀY: CHỈ database schema.
--   - CHƯA có Login UI.
--   - CHƯA sửa AppRoutes / Dashboard / StartupGate / Facebook auth.
--   - CHƯA viết device fingerprint.
--   - CHƯA viết Edge Function verify-license.
--
-- MÔ HÌNH DEVICE (Phương án A — đã xác nhận):
--   1 "device" = 1 cài đặt extension / 1 browser profile.
--   installation_id do client sinh và lưu ổn định trong chrome.storage.local.
--   KHÔNG dùng fingerprint phần cứng / fuzzy fingerprint.
--
-- BẢO MẬT:
--   * service_role key CHỈ dùng ở Edge Function (server) — xem file RLS.
--   * Mọi ghi vào licenses/devices/sessions do Edge Function thực hiện.
-- ============================================================

-- pgcrypto cung cấp gen_random_uuid() (Supabase thường bật sẵn; dòng này an toàn).
create extension if not exists pgcrypto;

-- ============================================================
-- 1. ENUMS
-- ============================================================

create type public.profile_status as enum ('active', 'disabled');

create type public.license_status as enum ('active', 'disabled', 'expired', 'revoked');

-- Ý nghĩa từng chế độ:
--   one_machine               : chỉ 1 device (max_devices = 1).
--   one_machine_multi_browser : CẢNH BÁO — Chrome Extension KHÔNG thể xác định
--                               nhiều browser profile có cùng nằm trên 1 máy vật
--                               lý hay không (đã chấp nhận). Chế độ này được
--                               enforce đơn giản là "tối đa max_devices device",
--                               KHÔNG phân biệt cùng-máy / khác-máy.
--   one_session               : chỉ 1 session active tại một thời điểm; login mới
--                               sẽ revoke session cũ (logic nằm ở Edge Function).
create type public.device_limit_mode as enum (
  'one_machine',
  'one_machine_multi_browser',
  'one_session'
);

-- ============================================================
-- 2. TABLES
-- ============================================================

-- ---------- licenses ----------
-- Một license/key: có thời hạn, trạng thái, giới hạn device/session.
create table public.licenses (
  id                uuid        primary key default gen_random_uuid(),
  key               text        not null,
  plan              text,
  device_limit_mode public.device_limit_mode not null default 'one_machine',
  max_devices       integer     not null default 1,
  status            public.license_status    not null default 'active',
  expires_at        timestamptz,                 -- null = không hết hạn
  notes             text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),

  constraint licenses_key_unique       unique (key),
  constraint licenses_max_devices_pos  check (max_devices >= 1),
  -- chế độ one_machine thì bắt buộc chỉ 1 device
  constraint licenses_one_machine_single check (
    device_limit_mode <> 'one_machine' or max_devices = 1
  )
);

comment on column public.licenses.key is
  'Mã license cấp cho khách. KHÔNG trả về client qua RLS; chỉ Edge Function đọc.';

-- ---------- profiles ----------
-- Mở rộng auth.users: gắn username (người dùng nhìn thấy) + license.
--
-- USERNAME → EMAIL: Supabase Auth đăng nhập bằng email. Chiến lược dự kiến
-- (xử lý ở bước Login, KHÔNG phải bước này): dùng email tất định dạng
-- <username>@<domain-nội-bộ> khi sign-up. Bảng này lưu username gốc (duy nhất,
-- chữ thường) để tra cứu ngược. Người dùng cuối chỉ thấy username/password.
create table public.profiles (
  id          uuid        primary key references auth.users (id) on delete cascade,
  username    text        not null,
  license_id  uuid        references public.licenses (id) on delete set null,
  status      public.profile_status not null default 'active',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  constraint profiles_username_lowercase check (username = lower(username)),
  constraint profiles_username_unique    unique (username)
);

create index profiles_license_id_idx on public.profiles (license_id);

-- ---------- devices ----------
-- Mỗi installation/profile đã đăng ký cho một license.
create table public.devices (
  id              uuid        primary key default gen_random_uuid(),
  license_id      uuid        not null references public.licenses (id) on delete cascade,
  installation_id text        not null,   -- id ổn định do client sinh (chrome.storage.local)
  label           text,                   -- mô tả do người dùng/admin đặt
  first_seen_at   timestamptz not null default now(),
  last_seen_at    timestamptz not null default now(),
  revoked         boolean     not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  -- một installation chỉ được đăng ký 1 lần cho mỗi license
  constraint devices_unique_per_license unique (license_id, installation_id)
);

create index devices_license_id_idx on public.devices (license_id);

-- ---------- sessions ----------
-- Mỗi lần verify-license thành công sẽ tạo/cập nhật một session.
create table public.sessions (
  id             uuid        primary key default gen_random_uuid(),
  license_id     uuid        not null references public.licenses (id) on delete cascade,
  device_id      uuid        references public.devices (id) on delete cascade,
  jti            text,                    -- id của Supabase JWT, để revoke theo token
  ip             inet,
  user_agent     text,
  created_at     timestamptz not null default now(),
  last_active_at timestamptz not null default now(),
  expires_at     timestamptz,
  revoked        boolean     not null default false
);

create index sessions_license_id_idx on public.sessions (license_id);
create index sessions_device_id_idx  on public.sessions (device_id);

-- các session đang hoạt động của một license (phục vụ kiểm tra one_session)
create index sessions_active_idx on public.sessions (license_id)
  where revoked = false;

-- jti duy nhất (khi có) để map JWT ↔ session
create unique index sessions_jti_unique on public.sessions (jti)
  where jti is not null;

-- ============================================================
-- 3. TRIGGERS
-- ============================================================

-- updated_at tự động
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger licenses_set_updated_at before update on public.licenses
  for each row execute function public.set_updated_at();
create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger devices_set_updated_at  before update on public.devices
  for each row execute function public.set_updated_at();
-- sessions không có updated_at; last_active_at do Edge Function cập nhật.

-- Tự tạo profile khi có user mới sign-up.
-- SECURITY DEFINER để ghi được vào profiles bất kể RLS (RLS siết ở file sau).
-- LƯU Ý: username phải duy nhất. Việc kiểm tra trùng username nên làm ở luồng
-- sign-up (bước Login) trước khi gọi auth.signUp; nếu trigger này lỗi vì trùng
-- username thì giao dịch sign-up sẽ rollback (đây là hành vi an toàn).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_username text;
begin
  v_username := lower(coalesce(new.raw_user_meta_data ->> 'username', ''));

  if v_username = '' then
    -- fallback: phần trước @ của email
    v_username := lower(split_part(new.email, '@', 1));
  end if;

  insert into public.profiles (id, username)
  values (new.id, v_username)
  on conflict (id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
