-- ============================================================
-- BƯỚC 8 — MACHINE LAYER (License → Machine → Browser Installation)
--
-- VẤN ĐỀ:
--   * `devices` hiện đang gánh hai nghĩa cùng lúc: "máy" và "browser
--     installation". `device_limit_mode` (one_machine / one_machine_multi_browser
--     / one_session) mô tả giới hạn bằng enum cứng, không mở rộng được và không
--     diễn đạt được "bao nhiêu browser trên mỗi máy".
--
-- GIẢI PHÁP (theo DESIGN FINAL đã được duyệt):
--   1. Thêm tầng `machines` — Machine ID là LOGICAL UUID do DB sinh.
--      KHÔNG hardware fingerprint, KHÔNG MAC/WebGL/Canvas/font, KHÔNG Native
--      Messaging. User tự xác nhận "browser này thuộc máy nào" (user-assisted).
--   2. `devices` giữ nguyên vai trò Browser Installation, thêm `machine_id`.
--   3. `licenses.max_devices` ĐỔI NGHĨA = số Machine tối đa.
--      Thêm `max_browsers_per_device` = số Browser Installation tối đa / Machine.
--   4. Thay `device_limit_mode` bằng `session_mode` ('per_installation' |
--      'per_license').
--   5. RPC `register_installation` thay `register_device`: enforce cả hai quota
--      atomic trong cùng transaction, lock row license bằng FOR UPDATE.
--      Server KHÔNG BAO GIỜ tự chọn máy: `p_machine_id IS NULL` nghĩa là user
--      YÊU CẦU TẠO MÁY MỚI (tường minh), không phải "server tự gán".
--
-- NGUYÊN TẮC APPEND-ONLY:
--   * KHÔNG sửa bất kỳ migration production cũ nào.
--   * KHÔNG reset database. Toàn bộ là ALTER/CREATE + backfill chạy 1 lần.
--
-- ⚠ ĐÂY LÀ MIGRATION A1 (không phải Migration A nguyên khối).
--   A1 KHÔNG drop `register_device`, KHÔNG siết `machine_id` NOT NULL →
--   Edge Function `register-device` BẢN CŨ vẫn chạy bình thường sau A1.
--   Zero-downtime: A1 → deploy Phase 2 → A2 → B.
--
--   * A1 tạo machines, thêm devices.machine_id NULLABLE, thêm
--     max_browsers_per_device (default 3 cho license MỚI — OD3=3) + session_mode,
--     backfill license cũ, tạo `register_installation`, GIỮ `register_device`.
--   * A1 cũng REPLACE `refresh_device_session` (thêm check machine.revoked —
--     OD2=B) và thêm `revoke_machine` atomic (OD5=A).
--   * `licenses.device_limit_mode` + CHECK + enum GIỮ LẠI (verify-license /
--     list-users bản đang deploy còn SELECT). Drop ở Migration B.
--
-- THỨ TỰ ROLLOUT (zero-downtime):
--   1. Apply A1 (migration này).
--   2. Deploy Phase 2 Edge Functions (register-device gọi register_installation,
--      revoke-machine, session-heartbeat, ...).
--   3. Apply A2 (20260917215000_machine_layer_finalize.sql):
--      backfill device NULL machine_id còn sót → machine_id NOT NULL → drop
--      register_device.
--   4. Apply B (20260917220000_drop_device_limit_mode.sql): drop device_limit_mode.
-- ============================================================

-- ============================================================
-- 1. TABLE `machines`
-- ============================================================
create table public.machines (
  id            uuid        primary key default gen_random_uuid(),
  license_id    uuid        not null references public.licenses (id) on delete cascade,
  name          text        not null default 'Máy mới',
  revoked       boolean     not null default false,
  first_seen_at timestamptz not null default now(),
  last_seen_at  timestamptz not null default now(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Không unique theo (license_id, name): trùng tên vẫn phân biệt được bằng id.
create index machines_license_id_idx on public.machines (license_id);

create trigger machines_set_updated_at before update on public.machines
  for each row execute function public.set_updated_at();

-- ============================================================
-- 2. `devices.machine_id` — thêm NULL trước, NOT NULL sau backfill
-- ============================================================
alter table public.devices
  add column machine_id uuid references public.machines (id) on delete cascade;

create index devices_machine_id_idx on public.devices (machine_id);

-- ============================================================
-- 3. `licenses` — hai giới hạn mới + session_mode
-- ============================================================
alter table public.licenses
  add column max_browsers_per_device integer not null default 3;

alter table public.licenses
  add constraint licenses_max_browsers_per_device_pos
  check (max_browsers_per_device >= 1);

alter table public.licenses
  add column session_mode text not null default 'per_installation';

alter table public.licenses
  add constraint licenses_session_mode_check
  check (session_mode in ('per_installation', 'per_license'));

comment on column public.licenses.max_devices is
  'Số MACHINE tối đa của license (từ BƯỚC 8). Trước BƯỚC 8 cột này đếm số device/browser.';
comment on column public.licenses.max_browsers_per_device is
  'Số BROWSER INSTALLATION (devices) tối đa trên mỗi machine của license.';
comment on column public.licenses.session_mode is
  'per_installation = 1 session active / browser installation. per_license = 1 session active / toàn license (thay cho device_limit_mode = one_session cũ).';

-- ============================================================
-- 4. BACKFILL DỮ LIỆU CŨ (chạy 1 lần, theo DESIGN FINAL mục G)
-- ============================================================
-- Với MỖI license:
--   a) tạo đúng 1 machine tên 'Máy hiện tại';
--   b) gán MỌI device của license vào machine đó — kể cả device revoked=true,
--      vì FK machine_id sẽ NOT NULL (device revoked vẫn phải thuộc một máy);
--   c) max_browsers_per_device = GREATEST(số browser ACTIVE thực tế, 1)
--      → bảo toàn đúng số browser đang dùng, KHÔNG cấp thêm browser slot;
--   d) session_mode: one_session → per_license, còn lại → per_installation;
--   e) max_devices GIỮ NGUYÊN giá trị cũ → khách cũ được phép thêm máy
--      (không khoá ai), nhưng số browser/máy vẫn đúng bằng số đang dùng.
--
-- Ví dụ: license cũ max_devices=5, 3 browser active
--   → 1 machine, cả 3 browser vào machine đó,
--     max_browsers_per_device = 3 (không phải 5), max_devices = 5.

-- a) + b)
with created as (
  insert into public.machines (license_id, name)
  select l.id, 'Máy hiện tại'
    from public.licenses l
  returning id, license_id
)
update public.devices d
   set machine_id = created.id
  from created
 where d.license_id = created.license_id;

-- c) + d)   (max_devices — mục e — giữ nguyên, không đụng tới)
update public.licenses l
   set max_browsers_per_device = greatest(
         (select count(*)
            from public.devices d
           where d.license_id = l.id
             and d.revoked = false), 1),
       session_mode = case
         when l.device_limit_mode = 'one_session' then 'per_license'
         else 'per_installation'
       end;

-- ============================================================
-- 5. (ĐÃ CHUYỂN SANG A2) SIẾT machine_id NOT NULL
-- ============================================================
-- A1 GIỮ machine_id NULLABLE để zero-downtime: trong cửa sổ A1 → deploy
-- Phase 2, Edge Function `register-device` BẢN CŨ vẫn gọi `register_device`
-- (INSERT không cấp machine_id). Nếu siết NOT NULL ngay ở A1 thì các device
-- đăng ký trong cửa sổ đó sẽ vỡ. NOT NULL + drop register_device nằm ở A2
-- (20260917215000_machine_layer_finalize.sql), chạy SAU khi Phase 2 deploy.

-- ============================================================
-- 6. RPC `register_installation` (thay `register_device`)
-- ============================================================
-- p_license_id      : LUÔN do Edge Function suy ra từ JWT → profile.license_id.
--                     Không bao giờ tin license_id từ body.
-- p_installation_id : id ổn định do client sinh (chrome.storage.local).
-- p_machine_id      : máy do USER chọn. NULL = user YÊU CẦU TẠO MÁY MỚI.
--                     Server không tự suy ra máy trong bất kỳ trường hợp nào.
-- p_machine_name    : tên máy khi tạo mới; NULL/rỗng → 'Máy mới'.
-- p_label           : nhãn browser installation (optional, giữ hành vi cũ).
--
-- Raise exception (message) khi:
--   'license_not_found'             — license_id không tồn tại
--   'machine_not_found'             — p_machine_id không thuộc license này
--   'machine_revoked'               — machine đã bị revoke
--   'machine_limit_reached'         — vượt max_devices (số machine active)
--   'browser_limit_reached'         — vượt max_browsers_per_device trên machine đó
--   'installation_machine_mismatch' — installation ĐÃ thuộc machine khác.
--                                     OD1=A / OD4=A: KHÔNG auto-move, KHÔNG ghi
--                                     thay đổi DB. Move (nếu cần) là feature riêng
--                                     ở phase sau.
--
-- active = revoked = false (thống nhất toàn hệ thống).
-- Mọi phép đếm quota nằm TRONG CÙNG transaction với FOR UPDATE trên row
-- license → atomic, không race.
create or replace function public.register_installation(
  p_license_id      uuid,
  p_installation_id text,
  p_machine_id      uuid,
  p_machine_name    text,
  p_label           text default null
) returns public.devices
language plpgsql
security definer
set search_path = public
as $$
declare
  v_max_devices             integer;
  v_max_browsers_per_device integer;
  v_machine                 public.machines%rowtype;
  v_device                  public.devices%rowtype;
  v_count                   integer;
begin
  -- Khoá row license: tuần tự hoá MỌI đăng ký của cùng một license.
  select max_devices, max_browsers_per_device
    into v_max_devices, v_max_browsers_per_device
    from public.licenses
   where id = p_license_id
   for update;

  if not found then
    raise exception 'license_not_found';
  end if;

  -- ---------- RESOLVE MACHINE (2 nhánh tường minh) ----------
  if p_machine_id is not null then
    -- NHÁNH A: user CHỌN máy có sẵn → verify máy thuộc license của JWT.
    select * into v_machine
      from public.machines
     where id = p_machine_id
       and license_id = p_license_id
     for update;

    if not found then
      raise exception 'machine_not_found';
    end if;

    if v_machine.revoked then
      raise exception 'machine_revoked';
    end if;
  else
    -- NHÁNH B: user YÊU CẦU TẠO MÁY MỚI → kiểm tra max_devices trước.
    select count(*) into v_count
      from public.machines
     where license_id = p_license_id
       and revoked = false;

    if v_count >= v_max_devices then
      raise exception 'machine_limit_reached';
    end if;

    insert into public.machines (license_id, name)
    values (p_license_id, coalesce(nullif(btrim(p_machine_name), ''), 'Máy mới'))
    returning * into v_machine;
  end if;

  -- ---------- RESOLVE INSTALLATION ----------
  select * into v_device
    from public.devices
   where license_id = p_license_id
     and installation_id = p_installation_id
   for update;

  if found then
    if v_device.machine_id = v_machine.id then
      -- (a) Đã thuộc đúng máy này: chỉ làm mới last_seen_at, giữ label/revoked.
      update public.devices
         set last_seen_at = now()
       where id = v_device.id
       returning * into v_device;
    else
      -- (b) OD1=A / OD4=A: Browser installation ĐÃ thuộc một machine KHÁC.
      --     KHÔNG tự động move, KHÔNG ghi thay đổi DB. Báo mismatch để client
      --     biết installation này đã bị "khoá" vào máy cũ (muốn đổi phải là
      --     một operation move riêng ở phase sau, hoặc admin can thiệp).
      --     RAISE làm ROLLBACK toàn bộ transaction → nếu nhánh B (p_machine_id
      --     IS NULL) vừa tạo machine mới thì machine đó cũng bị hoàn tác,
      --     không để lại rác.
      raise exception 'installation_machine_mismatch';
    end if;
  else
    -- (c) Browser installation MỚI trên máy này.
    select count(*) into v_count
      from public.devices
     where machine_id = v_machine.id
       and revoked = false;

    if v_count >= v_max_browsers_per_device then
      raise exception 'browser_limit_reached';
    end if;

    insert into public.devices (license_id, installation_id, machine_id, label)
    values (p_license_id, p_installation_id, v_machine.id, p_label)
    returning * into v_device;
  end if;

  update public.machines
     set last_seen_at = now()
   where id = v_machine.id;

  return v_device;
end;
$$;

-- ============================================================
-- 7. RLS cho `machines`
-- ============================================================
-- Deny-by-default, nhất quán với devices/sessions: enable RLS và KHÔNG tạo
-- policy nào cho anon/authenticated → client bị chặn hoàn toàn.
-- Mọi đọc/ghi machine đi qua Edge Function (service_role, BYPASS RLS).
alter table public.machines enable row level security;

-- ============================================================
-- 8. GRANT / REVOKE
-- ============================================================
-- Theo design: chỉ service_role được execute; public/anon/authenticated bị chặn.
grant execute on function public.register_installation(uuid, text, uuid, text, text) to service_role;
revoke execute on function public.register_installation(uuid, text, uuid, text, text) from public, anon, authenticated;

-- ============================================================
-- 9. (ĐÃ CHUYỂN SANG A2) DROP `register_device`
-- ============================================================
-- A1 GIỮ `register_device` để Edge Function `register-device` BẢN CŨ vẫn chạy
-- trong cửa sổ A1 → deploy Phase 2 (zero-downtime). `register_device` và
-- `machine_id NOT NULL` được dọn/siết ở A2
-- (20260917215000_machine_layer_finalize.sql), chạy SAU khi Phase 2 deploy.
--
-- `licenses.device_limit_mode` + CHECK `licenses_one_machine_single` + enum type
-- `device_limit_mode` vẫn GIỮ ở A1 (verify-license / list-users bản đang deploy
-- còn SELECT). Drop ở Migration B (20260917220000_drop_device_limit_mode.sql),
-- chạy SAU A2.

-- ============================================================
-- 10. REPLACE `refresh_device_session` — OD2=B
-- ============================================================
-- Bản cũ (20260917000000) chỉ check device.revoked rồi tới session, KHÔNG đi
-- qua license/machine. OD2=B yêu cầu chain đầy đủ:
--     license → machine → browser installation (device) → session
-- và lock order nhất quán: license → machine → device → session
-- (khớp register_installation và revoke_machine → tránh deadlock).
--
-- Nếu machine đã revoked thì heartbeat PHẢI fail với 'machine_revoked' —
-- không được để session-heartbeat tiếp tục hợp lệ sau khi machine revoke.
--
-- GIỮ NGUYÊN signature (p_device_id, p_jti, p_ttl, p_absolute_max) để Edge
-- Function session-heartbeat không phải đổi cách gọi. license_id/machine_id
-- được SUY RA từ device row (không tin client gửi).
--
-- CREATE OR REPLACE bảo toàn grant cũ (service_role-only). Ta vẫn re-assert
-- grant/revoke bên dưới cho tường minh.
create or replace function public.refresh_device_session(
  p_device_id    uuid,
  p_jti          text,
  p_ttl          interval,
  p_absolute_max interval
) returns public.sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session        public.sessions%rowtype;
  v_expires        timestamptz;
  v_license_id     uuid;
  v_machine_id     uuid;
  v_license_status public.license_status;
  v_machine_revoked boolean;
  v_device_revoked  boolean;
begin
  -- (0) Đọc device KHÔNG khoá để lấy license_id/machine_id (resolve chain).
  select license_id, machine_id, revoked
    into v_license_id, v_machine_id, v_device_revoked
    from public.devices
   where id = p_device_id;

  if not found then
    raise exception 'device_not_found';
  end if;

  -- (1) LOCK LICENSE trước tiên (lock order: license → machine → device → session).
  select status into v_license_status
    from public.licenses
   where id = v_license_id
   for update;

  if not found then
    raise exception 'license_not_found';
  end if;

  -- License đã revoked thì session không được phép sống tiếp.
  -- (disabled/expired do verify-license xử lý; ở đây chỉ chặn 'revoked' để
  --  không đổi hành vi expiry hiện có — xem ghi chú review.)
  if v_license_status = 'revoked' then
    raise exception 'license_revoked';
  end if;

  -- (2) LOCK MACHINE + check machine.revoked (OD2=B).
  --     A1: machine_id còn nullable (device do register_device CŨ tạo trong
  --     cửa sổ A1→Phase2 có thể NULL). Guard để không vỡ; sau A2 luôn NOT NULL.
  if v_machine_id is not null then
    select revoked into v_machine_revoked
      from public.machines
     where id = v_machine_id
     for update;

    if not found then
      raise exception 'machine_not_found';
    end if;

    if v_machine_revoked then
      raise exception 'machine_revoked';
    end if;
  end if;

  -- (3) LOCK DEVICE (sau license+machine) + check device.revoked.
  select revoked into v_device_revoked
    from public.devices
   where id = p_device_id
   for update;

  if v_device_revoked then
    raise exception 'device_revoked';
  end if;

  -- (4) SESSION (logic giữ nguyên từ bản cũ).
  if p_jti is not null then
    select * into v_session from public.sessions where jti = p_jti for update;
  else
    select * into v_session
      from public.sessions
     where device_id = p_device_id
       and revoked = false
     order by created_at desc
     limit 1
     for update;
  end if;

  if not found then
    raise exception 'session_not_found';
  end if;

  if v_session.revoked then
    raise exception 'session_revoked';
  end if;

  v_expires := least(now() + p_ttl, v_session.created_at + p_absolute_max);
  if v_expires <= now() then
    update public.sessions set revoked = true where id = v_session.id;
    raise exception 'session_expired';
  end if;

  update public.sessions
     set last_active_at = now(),
         expires_at     = v_expires
   where id = v_session.id
   returning * into v_session;

  return v_session;
end;
$$;

-- ============================================================
-- 11. RPC `revoke_machine` — OD5=A (atomic cascade)
-- ============================================================
-- Revoke MỘT machine và cascade trong CÙNG transaction:
--   Machine            → revoked = true
--   Browser Installations (devices) thuộc machine → revoked = true
--   Sessions thuộc các browser đó                 → revoked = true
--
-- Machine bị revoke KHÔNG còn tính vào active machine quota (register_installation
-- đếm machines revoked=false). Session-heartbeat sau đó fail: 'machine_revoked'
-- (chain ở mục 10) hoặc 'session_revoked' (session đã bị cascade) — không đường
-- nào tiếp tục hợp lệ.
--
-- p_license_id : do Edge Function suy ra từ JWT/admin context. KHÔNG tin client.
-- p_machine_id : machine cần revoke; PHẢI thuộc p_license_id (verify server-side).
--
-- Lock order: license → machine → device → session (khớp các RPC khác).
-- Idempotent: machine đã revoked → trả về nguyên trạng, không lỗi.
create or replace function public.revoke_machine(
  p_license_id uuid,
  p_machine_id uuid
) returns public.machines
language plpgsql
security definer
set search_path = public
as $$
declare
  v_machine public.machines%rowtype;
begin
  -- (1) Khoá license trước (lock order). Verify license tồn tại.
  perform 1
     from public.licenses
    where id = p_license_id
    for update;

  if not found then
    raise exception 'license_not_found';
  end if;

  -- (2) Khoá machine, verify THUỘC license này (không tin client machine_id).
  select * into v_machine
    from public.machines
   where id = p_machine_id
     and license_id = p_license_id
   for update;

  if not found then
    raise exception 'machine_not_found';
  end if;

  -- Idempotent: đã revoked thì không làm gì thêm.
  if v_machine.revoked then
    return v_machine;
  end if;

  -- (3) Machine → revoked.
  update public.machines
     set revoked = true
   where id = v_machine.id
   returning * into v_machine;

  -- (4) Browser installations thuộc machine → revoked.
  update public.devices
     set revoked = true
   where machine_id = v_machine.id
     and revoked = false;

  -- (5) Sessions thuộc các browser đó → revoked.
  update public.sessions
     set revoked = true
   where device_id in (
           select id from public.devices where machine_id = v_machine.id
         )
     and revoked = false;

  return v_machine;
end;
$$;

-- ============================================================
-- 12. GRANT / REVOKE cho các RPC mới / được replace
-- ============================================================
-- refresh_device_session: CREATE OR REPLACE bảo toàn grant cũ; re-assert cho rõ.
grant execute on function public.refresh_device_session(uuid, text, interval, interval) to service_role;
revoke execute on function public.refresh_device_session(uuid, text, interval, interval) from public, anon, authenticated;

-- revoke_machine: RPC mới, chỉ service_role (Edge Function revoke-machine).
grant execute on function public.revoke_machine(uuid, uuid) to service_role;
revoke execute on function public.revoke_machine(uuid, uuid) from public, anon, authenticated;
