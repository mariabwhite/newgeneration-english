begin;
create role nge_device_api nologin noinherit;
create schema nge_device;
revoke all on schema nge_device from public;
create table nge_device.state (
  binding text primary key,
  record jsonb,
  starts timestamptz not null default clock_timestamp(),
  calls integer not null default 0,
  expires timestamptz not null
);
alter table nge_device.state enable row level security;
create policy backend_only on nge_device.state for all to nge_device_api using (true) with check (true);
grant usage on schema nge_device to nge_device_api;
grant select,insert,update on nge_device.state to nge_device_api;
create function nge_device.active(uid uuid,sid uuid) returns bigint
language sql stable security definer set search_path='' as $$
 select floor(extract(epoch from s.created_at)*1000)::bigint
 from auth.sessions s join auth.users u on u.id=s.user_id join public.profiles p on p.id=u.id
 where s.id=sid and u.id=uid and p.role='teacher' and u.email_confirmed_at is not null
 and u.deleted_at is null and (u.banned_until is null or u.banned_until<now())
 and (s.not_after is null or s.not_after>now())
$$;
revoke all on function nge_device.active(uuid,uuid) from public;
grant execute on function nge_device.active(uuid,uuid) to nge_device_api;
commit;
