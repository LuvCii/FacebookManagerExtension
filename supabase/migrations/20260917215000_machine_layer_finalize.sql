-- ============================================================
-- BƯỚC 8 — MIGRATION A2: FINALIZE MACHINE LAYER
--
-- Chạy SAU khi Phase 2 (Edge Functions) đã deploy xong. Đây là nửa sau của
-- Migration A nguyên khối cũ, được tách ra để zero-downtime:
--
--   A1 (20260917210000)  : tạo machines, devices.machine_id NULLABLE,
--                          max_browsers_per_device, session_mode, backfill,
--                          register_installation, GIỮ register_device.
--   → deploy Phase 2     : register-device gọi register_installation;
--                          revoke-machine; session-heartbeat; ...
--   A2 (file NÀY)        : backfill device NULL machine_id còn sót →
--                          machine_id NOT NULL → drop register_device.
--   B  (20260917220000)  : drop device_limit_mode + CHECK + enum.
--
-- VÌ SAO CẦN BACKFILL Ở A2:
--   Trong cửa sổ A1 → deploy Phase 2, Edge Function `register-device` BẢN CŨ
--   vẫn gọi `register_device` (INSERT KHÔNG cấp machine_id, hợp lệ vì A1 để
--   NULLABLE). Những device đó có machine_id = NULL. Nếu siết NOT NULL ngay
--   sẽ vỡ. A2 backfill chúng vào machine của license TRƯỚC, rồi mới NOT NULL.
--   Sau Phase 2 deploy, register_device không còn được gọi → không sinh thêm
--   row NULL; backfill ở đây chỉ là chốt chặn an toàn, idempotent.
--
-- NGUYÊN TẮC: append-only, không reset DB, không sửa migration cũ.
-- ============================================================

-- ============================================================
-- 1. BACKFILL device còn NULL machine_id (an toàn, idempotent)
-- ============================================================
-- 1a. License nào có device NULL machine_id mà CHƯA có machine nào → tạo
--     'Máy hiện tại' cho license đó (khớp quy ước backfill ở A1).
insert into public.machines (license_id, name)
select distinct d.license_id, 'Máy hiện tại'
  from public.devices d
 where d.machine_id is null
   and not exists (
         select 1 from public.machines m where m.license_id = d.license_id
       );

-- 1b. Gán MỌI device NULL machine_id vào machine sớm nhất của license đó.
--     (Sau 1a, license nào có device NULL cũng đã có ít nhất 1 machine.)
update public.devices d
   set machine_id = (
         select m.id
           from public.machines m
          where m.license_id = d.license_id
          order by m.created_at
          limit 1
       )
 where d.machine_id is null;

-- ============================================================
-- 2. SIẾT machine_id NOT NULL (giờ không còn row NULL nào)
-- ============================================================
alter table public.devices
  alter column machine_id set not null;

-- ============================================================
-- 3. DROP `register_device` (không còn ai gọi sau Phase 2)
-- ============================================================
-- register_device INSERT không cấp machine_id → không thể chạy với NOT NULL.
-- Edge Function register-device bản mới đã gọi register_installation.
drop function if exists public.register_device(uuid, text, text);

-- LƯU Ý: `licenses.device_limit_mode` + CHECK `licenses_one_machine_single` +
-- enum type `device_limit_mode` VẪN GIỮ ở A2. Chúng chỉ bị drop ở Migration B
-- (20260917220000_drop_device_limit_mode.sql), chạy SAU A2, khi verify-license
-- / list-users bản mới không còn SELECT cột đó.
