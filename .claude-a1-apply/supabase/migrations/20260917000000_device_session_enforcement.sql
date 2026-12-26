-- ============================================================
-- BƯỚC 6 — Device limit + Session enforcement
--
-- KHÔNG sửa migration BƯỚC 2. File này chỉ THÊM:
--   1. Hàm atomic đăng ký device (chống race max_devices).
--   2. Hàm tạo/làm mới session (one_session: session mới thắng, revoke cũ).
--   3. Hàm heartbeat session (sliding expiry + absolute cap).
--   4. Index phụ cho lookup session theo device.
--
-- NGUYÊN TẮC:
--   * Toàn bộ enforcement nằm SERVER-SIDE. Edge Function gọi các hàm này bằng
--     service_role. Client KHÔNG có quyền execute (revoke bên dưới).
--   * Race condition: các hàm khoá row license/device/session bằng FOR UPDATE
--     nên hai request register đồng thời được tuần tự hoá — không thể vượt
--     max_devices, không thể tạo duplicate device (unique constraint BƯỚC 2
--     vẫn là chốt chặn cuối).
--   * Không lưu access/refresh token. `jti` lưu claim `session_id` của GoTrue
--     JWT (UUID phiên đăng nhập Supabase) — không phải token nguyên văn.
-- ============================================================

-- ---------- Index hỗ trợ heartbeat: tìm session active theo device ----------
create index if not exists sessions_device_active_idx
  on public.sessions (device_id)
  where revoked = false;

-- ============================================================
-- 1. register_device — atomic: tìm/tạo device + enforce max_devices
-- ============================================================
-- Trả về row devices.
-- Raise exception (message) khi:
--   * 'license_not_found'      — license_id không tồn tại
--   * 'device_limit_reached'   — vượt max_devices (device active = revoked=false)
-- active device = revoked = false (thống nhất toàn hệ thống).
create or replace function public.register_device(
  p_license_id      uuid,
  p_installation_id text,
  p_label           text
) returns public.devices
language plpgsql
security definer
set search_path = public
as $$
declare
  v_max_devices integer;
  v_device      public.devices%rowtype;
  v_active      integer;
begin
  -- Khoá row license: tuần tự hoá MỌI đăng ký device của cùng license.
  select max_devices into v_max_devices
    from public.licenses
   where id = p_license_id
   for update;

  if not found then
    raise exception 'license_not_found';
  end if;

  -- Device đã tồn tại cho (license, installation)? Chỉ làm mới last_seen_at,
  -- giữ nguyên label/first_seen_at/revoked do admin đặt.
  select * into v_device
    from public.devices
   where license_id = p_license_id
     and installation_id = p_installation_id
   for update;

  if found then
    update public.devices
       set last_seen_at = now()
     where id = v_device.id
     returning * into v_device;
    return v_device;
  end if;

  -- Device MỚI: đếm active device (đã khoá license row nên không có race).
  select count(*) into v_active
    from public.devices
   where license_id = p_license_id
     and revoked = false;

  if v_active >= v_max_devices then
    raise exception 'device_limit_reached';
  end if;

  insert into public.devices (license_id, installation_id, label)
  values (p_license_id, p_installation_id, p_label)
  returning * into v_device;

  return v_device;
end;
$$;

-- ============================================================
-- 2. start_device_session — tạo/làm mới session khi đăng ký device
-- ============================================================
-- Cơ chế one_session (đã chọn, nhất quán): SESSION MỚI THẮNG.
--   Khi session mới được tạo/làm mới, MỌI session active khác của license
--   bị revoke. Browser cũ sẽ nhận 'session_revoked' ở heartbeat/lần verify kế
--   tiếp. Lý do: phù hợp hành vi người dùng thật (đổi máy thì máy cũ tự thoát),
--   không gây "khoá cứng" khi user quên logout máy cũ.
--
-- Định danh session:
--   * p_jti = claim `session_id` của GoTrue JWT (uuid phiên đăng nhập Supabase).
--   * Cùng một phiên đăng nhập (refresh token) => cùng session_id => tái sử dụng
--     session row, KHÔNG tạo session mới mỗi lần mở extension.
--   * p_jti NULL (JWT cũ không có claim): fallback tìm session active mới nhất
--     của device.
--
-- Expiry: sliding TTL (p_ttl) nhưng KHÔNG vượt quá absolute cap
-- (created_at + p_absolute_max) — extension mở mãi cũng không giữ session
-- vô thời hạn.
--
-- Raise: 'session_revoked' | 'session_expired'
create or replace function public.start_device_session(
  p_license_id     uuid,
  p_device_id      uuid,
  p_jti            text,
  p_one_session    boolean,
  p_ttl            interval,
  p_absolute_max   interval
) returns public.sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.sessions%rowtype;
  v_expires timestamptz;
begin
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

  if found then
    -- Session của phiên đăng nhập này đã bị revoke (ví dụ one_session đá từ
    -- máy khác) => KHÔNG hồi sinh, chặn dứt điểm.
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
           device_id      = p_device_id,
           expires_at     = v_expires
     where id = v_session.id
     returning * into v_session;
  else
    insert into public.sessions (license_id, device_id, jti, expires_at)
    values (
      p_license_id,
      p_device_id,
      p_jti,
      least(now() + p_ttl, now() + p_absolute_max)
    )
    returning * into v_session;
  end if;

  -- one_session: revoke MỌI session active khác của license (session mới thắng).
  if p_one_session then
    update public.sessions
       set revoked = true
     where license_id = p_license_id
       and revoked = false
       and id <> v_session.id;
  end if;

  return v_session;
end;
$$;

-- ============================================================
-- 3. refresh_device_session — heartbeat
-- ============================================================
-- Làm mới last_active_at + sliding expires_at (chặn bởi absolute cap).
-- Raise: 'session_not_found' | 'session_revoked' | 'session_expired' |
--        'device_revoked'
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
  v_session public.sessions%rowtype;
  v_expires timestamptz;
  v_device_revoked boolean;
begin
  -- Device bị thu hồi thì session cũng chết theo.
  select revoked into v_device_revoked
    from public.devices
   where id = p_device_id
   for update;

  if not found then
    raise exception 'device_not_found';
  end if;
  if v_device_revoked then
    raise exception 'device_revoked';
  end if;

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
-- 4. QUYỀN: chỉ service_role (Edge Function) được execute
-- ============================================================
revoke execute on function public.register_device(uuid, text, text)                      from public, anon, authenticated;
revoke execute on function public.start_device_session(uuid, uuid, text, boolean, interval, interval) from public, anon, authenticated;
revoke execute on function public.refresh_device_session(uuid, text, interval, interval) from public, anon, authenticated;
