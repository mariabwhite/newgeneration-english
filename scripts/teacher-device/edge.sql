create schema nge_quick;
revoke all on schema nge_quick from public,anon,authenticated;
create table nge_quick.owner(id uuid primary key references auth.users on delete cascade);
insert into nge_quick.owner select u.id from auth.users u join public.profiles p on p.id=u.id
 where p.role='teacher' and u.email_confirmed_at is not null and u.deleted_at is null;
do $$begin if (select count(*) from nge_quick.owner)<>1 then raise exception 'expected one teacher';end if;end $$;
create table nge_quick.devices(
 id text primary key, teacher uuid not null references auth.users on delete cascade,
 sid uuid not null unique, until_at timestamptz not null, pin_mac text,
 failures integer not null default 0, unlocked timestamptz, ticket text
);
create table nge_quick.requests(
 device text references nge_quick.devices on delete cascade, nonce uuid,
 expires timestamptz not null default now()+interval '3 minutes', primary key(device,nonce)
);
create index on nge_quick.requests(expires);
revoke all on all tables in schema nge_quick from public,anon,authenticated;
create function public.nge_quick_request(device_id text,request_nonce uuid,action_name text,payload jsonb,
 verified_id uuid default null,verified_session uuid default null,verification text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare d nge_quick.devices%rowtype; active boolean; result jsonb;
begin
 if action_name='exchange' then
  perform pg_advisory_xact_lock(87861230);
  if not exists(select 1 from auth.sessions s join auth.users u on u.id=s.user_id
    join public.profiles p on p.id=u.id join nge_quick.owner o on o.id=u.id where s.id=verified_session and p.id=verified_id
    and s.created_at>now()-interval '5 minutes' and p.role='teacher' and u.email_confirmed_at is not null
    and u.deleted_at is null and (u.banned_until is null or u.banned_until<now())) then raise insufficient_privilege; end if;
  delete from nge_quick.devices x where until_at<=now() or not exists(select from auth.sessions s where s.id=x.sid);
  if (select count(*) from nge_quick.devices where id<>device_id)>=2 then return '{"error":409}'; end if;
  if exists(select from nge_quick.devices where sid=verified_session) then return '{"error":403}'; end if;
  delete from nge_quick.devices where id=device_id;
  insert into nge_quick.devices(id,teacher,sid,until_at) values(device_id,verified_id,verified_session,now()+interval '5 minutes');
  return '{}';
 end if;
 select * into d from nge_quick.devices where id=device_id for update;
 if not found or d.until_at<=now() or not exists(select from auth.sessions s join auth.users u on u.id=s.user_id
   join public.profiles p on p.id=u.id join nge_quick.owner o on o.id=u.id where s.id=d.sid and p.id=d.teacher and p.role='teacher'
   and (s.not_after is null or s.not_after>now()) and u.email_confirmed_at is not null
   and u.deleted_at is null and (u.banned_until is null or u.banned_until<now())) then return '{"error":401}'; end if;
 delete from nge_quick.requests where expires<now() and device=device_id;
 insert into nge_quick.requests(device,nonce) values(device_id,request_nonce) on conflict do nothing;
 if not found then return '{"error":403}'; end if;
 active:=coalesce(d.unlocked>now(),false);
 if action_name='status' then return jsonb_build_object('paired',d.pin_mac is not null,'enroll',d.pin_mac is null,'authorized',active); end if;
 if action_name='revoke' then delete from nge_quick.devices where id=device_id;return '{}'; end if;
 if action_name in ('lock','logout') then update nge_quick.devices set unlocked=null,ticket=null where id=device_id;return '{}';end if;
 if action_name in ('enroll','unlock') and verification is null then raise insufficient_privilege; end if;
 if action_name='enroll' and d.pin_mac is null then
  update nge_quick.devices set pin_mac=verification,until_at=now()+interval '7 days' where id=device_id;
  return '{}';
 end if;
 if action_name='unlock' and d.pin_mac is not null then
  if d.pin_mac<>verification then
   if d.failures>=4 then delete from nge_quick.devices where id=device_id;return '{"error":429}'; end if;
   update nge_quick.devices set failures=failures+1,unlocked=null,ticket=null where id=device_id;
   return '{"error":403}';
  end if;
  update nge_quick.devices set failures=0,unlocked=now()+interval '15 minutes',
   ticket=nge_lab.issue(null,d.teacher)->>'ticket' where id=device_id;
  return '{}';
 end if;
 if not active or d.ticket is null then return '{"error":403}'; end if;
 if action_name='lab' then
  if payload->>'resource'='logout' then return '{}'; end if;
  return public.nge_lab_request(d.ticket,payload->>'resource',coalesce(payload->'params','{}'),nullif(payload->'cmd','null'::jsonb));
 end if;
 perform set_config('request.jwt.claim.sub',d.teacher::text,true);
 if action_name='data' then return jsonb_build_object('lessons',public.nge_teacher_calendar('list'));end if;
 if action_name='calendar' then
  return public.nge_teacher_calendar(payload->>'operation',(payload->>'lesson_id')::uuid,
    (payload->>'expected_revision')::timestamptz,(payload->>'target_date')::date);
 end if;
 raise insufficient_privilege;
end $$;
revoke all on function public.nge_quick_request(text,uuid,text,jsonb,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.nge_quick_request(text,uuid,text,jsonb,uuid,uuid,text) to service_role;
notify pgrst,'reload schema';
