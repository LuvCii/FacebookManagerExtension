-- ============================================================
-- BƯỚC 7E — Dedupe + one-active-per-device + revoke RPCs
--
-- VẤN ĐỀ:
--   * `one_session` chỉ chạy khi device_limit_mode='one_session' — không license
--     nào dùng mode này → mỗi login tạo 1 session mới theo jti mới, session cũ
--     vẫn active. Production hiện có 4 active session cùng 1 device.
--   * Logout không revoke application session.
--   * Chưa có RPC revoke cho "đăng xuất mọi thiết bị" / revoke từng session.
--
-- GIẢI PHÁP:
--   1. Dedupe: expired → revoked; mỗi device chỉ giữ 1 active mới nhất.
--   2. Unique partial index: 1 active session / device (chốt chặn DB).
--   3. Sửa start_device_session: LUÔN enforce 1 active / device, không phụ
--      thuộc device_limit_mode. Giữ nguyên one_session revoke toàn license.
--   4. 3 RPC revoke: current session, other sessions, single session.
-- ============================================================

-- ---------- 1. Dedupe: expired → revoked ----------
update public.sessions set revoked = true
 where revoked = false
   and expires_at is not null
   and expires_at <= now();

-- ---------- 2. Dedupe: mỗi device chỉ giữ 1 active mới nhất ----------
with ranked as (
  select id, row_number() over (
           partition by device_id
           order by last_active_at desc, created_at desc, id desc) as rn
    from public.sessions
   where revoked = false and device_id is not null
)
update public.sessions s set revoked = true
  from ranked r
 where s.id = r.id and r.rn > 1;

-- ---------- 3. Chốt chặn DB ----------
create unique index if not exists sessions_one_active_per_device
  on public.sessions (device_id)
  where revoked = false and device_id is not null;

-- ============================================================
-- 4. Sửa start_device_session — luôn enforce 1 active / device
-- ============================================================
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
  -- Khoá row device TRƯỚC khi đọc/ghi session. Hai request register đồng thời
  -- của cùng một installation (extension khởi động gọi trùng) được tuần tự hoá:
  -- request sau thấy session request trước vừa tạo và revoke nó, thay vì cả hai
  -- cùng INSERT rồi một bên chết vì unique index `sessions_one_active_per_device`.
  perform 1 from public.devices where id = p_device_id for update;
  if not found then
    raise exception 'device_not_found';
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

  if found then
    if v_session.revoked then
      raise exception 'session_revoked';
    end if;

    v_expires := least(now() + p_ttl, v_session.created_at + p_absolute_max);
    if v_expires <= now() then
      update public.sessions set revoked = true where id = v_session.id;
      raise exception 'session_expired';
    end if;

    -- Enforce 1 active / device: revoke session active khác của CÙNG device
    -- (trường hợp jti mới trên cùng installationId — chính là bug duplicate).
    update public.sessions
       set revoked = true
     where device_id = p_device_id
       and revoked = false
       and id <> v_session.id;

    update public.sessions
       set last_active_at = now(),
           device_id      = p_device_id,
           expires_at     = v_expires
     where id = v_session.id
     returning * into v_session;
  else
    -- Chưa có session cho jti này: revoke session active cũ của device trước khi insert
    update public.sessions
       set revoked = true
     where device_id = p_device_id
       and revoked = false;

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

revoke execute on function public.start_device_session(uuid, uuid, text, boolean, interval, interval) from public, anon, authenticated;

-- ============================================================
-- 5. RPC: revoke_current_session — logout 1 device
-- ============================================================
create or replace function public.revoke_current_session(
  p_jti       text,
  p_device_id uuid default null
) returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer := 0;
begin
  if p_jti is not null then
    update public.sessions set revoked = true
     where jti = p_jti and revoked = false;
    get diagnostics v_count = row_count;
    if v_count > 0 then return v_count; end if;
  end if;

  if p_device_id is not null then
    update public.sessions set revoked = true
     where device_id = p_device_id and revoked = false;
    get diagnostics v_count = row_count;
  end if;

  return v_count;
end;
$$;

revoke execute on function public.revoke_current_session(text, uuid) from public, anon, authenticated;

-- ============================================================
-- 6. RPC: revoke_other_sessions — đăng xuất mọi thiết bị khác
-- ============================================================
create or replace function public.revoke_other_sessions(
  p_license_id uuid,
  p_keep_jti   text default null,
  p_keep_device_id uuid default null
) returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer := 0;
begin
  update public.sessions set revoked = true
   where license_id = p_license_id
     and revoked = false
     and (p_keep_jti is null or coalesce(jti, '') <> p_keep_jti)
     and (p_keep_device_id is null or device_id is distinct from p_keep_device_id);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on function public.revoke_other_sessions(uuid, text, uuid) from public, anon, authenticated;

-- ============================================================
-- 7. RPC: revoke_single_session — revoke 1 session theo id
-- ============================================================
-- `p_license_id` là chốt ownership: session của license khác KHÔNG bao giờ khớp
-- điều kiện WHERE, nên không có đường nào revoke phiên của user khác.
-- `p_keep_device_id` loại trừ thiết bị hiện tại — chống tự khoá chính mình.
create or replace function public.revoke_single_session(
  p_license_id     uuid,
  p_session_id     uuid,
  p_keep_device_id uuid default null
) returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer := 0;
begin
  update public.sessions set revoked = true
   where id = p_session_id
     and license_id = p_license_id
     and revoked = false
     and (p_keep_device_id is null or device_id is distinct from p_keep_device_id);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on function public.revoke_single_session(uuid, uuid, uuid) from public, anon, authenticated;

-- ============================================================
-- 8. RPC: set_session_origin — ghi IP / User-Agent lúc TẠO session
-- ============================================================
-- Vì sao là RPC riêng thay vì thêm tham số vào start_device_session:
--   Postgres coi hàm khác số tham số là OVERLOAD mới, không phải replace.
--   Hai overload cùng khớp một lời gọi named-args → "ambiguous function call".
--
-- `coalesce` là chủ ý: CHỈ ghi khi cột còn NULL. Nhờ vậy heartbeat gọi lại
-- (nếu sau này cần) cũng KHÔNG đè IP/User-Agent thời điểm tạo session.
create or replace function public.set_session_origin(
  p_session_id uuid,
  p_ip         inet,
  p_user_agent text
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.sessions
     set ip         = coalesce(ip, p_ip),
         user_agent = coalesce(user_agent, p_user_agent)
   where id = p_session_id;
end;
$$;

revoke execute on function public.set_session_origin(uuid, inet, text) from public, anon, authenticated;
