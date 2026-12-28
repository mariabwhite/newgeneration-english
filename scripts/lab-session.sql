create schema nge_lab;
revoke all on schema nge_lab from public,anon,authenticated;
create table nge_lab.sessions(
 digest bytea primary key, student uuid references public.students on delete cascade,
 teacher uuid references auth.users on delete cascade, expires timestamptz not null,
 check(num_nonnulls(student,teacher)=1)
);
create table nge_lab.rooms(
 id uuid primary key, student uuid not null references public.students on delete cascade,
 expires timestamptz not null, closed boolean not null default false
);
create table nge_lab.events(
 id bigint generated always as identity primary key, topic text not null,
 body jsonb not null, created timestamptz not null default clock_timestamp()
);
create index on nge_lab.events(topic,id);
create table nge_lab.progress(
 student uuid references public.students on delete cascade, lesson text,
 generation integer not null default 0, answers jsonb not null default '{}',
 primary key(student,lesson)
);
create table nge_lab.tasks(
 id bigint primary key references nge_lab.events, student uuid not null references public.students on delete cascade,
 item jsonb not null, withdrawn boolean not null default false
);
create index on nge_lab.tasks(student,id);
create table nge_lab.versions(
 task bigint references nge_lab.tasks on delete cascade, version int,
 submitted timestamptz not null default now(), sections jsonb not null,
 notes jsonb not null default '{}', revision int not null default 0,
 decision text, published timestamptz, primary key(task,version)
);
create table nge_lab.answer_keys(
 lesson text not null,key_hash bytea not null, answer text not null,primary key(lesson,key_hash)
);
revoke all on all tables in schema nge_lab from anon,authenticated,public;

create function nge_lab.issue(s uuid,t uuid) returns jsonb language plpgsql set search_path='' as $$
declare
 ticket text := gen_random_uuid()::text || gen_random_uuid()::text;
 until_time timestamptz:= now()+interval '4 hours';
begin
 delete from nge_lab.sessions where expires<now();
 insert into nge_lab.sessions values(sha256(convert_to(ticket,'UTF8')),s,t,until_time);
 return jsonb_build_object('ticket',ticket,'expires',until_time,'student',(select slug from public.students where id=s));
end $$;

create function public.nge_teacher_ticket() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.profiles p join auth.users u on u.id=p.id
    where p.id=auth.uid() and p.role='teacher' and u.email_confirmed_at is not null
    and u.deleted_at is null and (u.banned_until is null or u.banned_until<now())) then
   raise insufficient_privilege;
 end if;
 return nge_lab.issue(null,auth.uid());
end $$;
revoke all on function public.nge_teacher_ticket() from public,anon;
grant execute on function public.nge_teacher_ticket() to authenticated;

create function public.nge_family_ticket(s uuid) returns jsonb language sql security definer set search_path='' as $$
 select nge_lab.issue(s,null);
$$;
revoke all on function public.nge_family_ticket(uuid) from public,anon,authenticated;
grant execute on function public.nge_family_ticket(uuid) to service_role;

create function nge_lab.emit(topic_name text,message jsonb) returns bigint language plpgsql set search_path='' as $$
declare eid bigint;
begin
 perform pg_advisory_xact_lock(hashtextextended(topic_name,42));
 insert into nge_lab.events(topic,body) values(topic_name,message||jsonb_build_object('at',clock_timestamp())) returning id into eid;
 return eid;
end $$;

create function nge_lab.task_status(aid bigint,phase text,details jsonb) returns jsonb language plpgsql set search_path='' as $$
declare item_data jsonb; change jsonb;
begin
 change:=jsonb_build_object('kind','homework-status','assignment',aid,'status',phase,'at',now())||details;
 update nge_lab.tasks set item=item||change||jsonb_build_object('history',(item->'history')||jsonb_build_array(change))
 where id=aid returning item into item_data;
 perform nge_lab.emit('local-student-materials:'||(item_data->>'student'),change);
 return change;
end $$;

create function nge_lab.snapshot(groups jsonb,module_id text,path text) returns jsonb
language plpgsql set search_path='' as $$
declare section_data jsonb;entry jsonb;clean jsonb;result jsonb:='[]';key_value text;seen text[]:='{}';
begin
 if jsonb_typeof(groups) is distinct from 'array' or jsonb_array_length(groups) not between 1 and 1000 then raise invalid_parameter_value; end if;
 for section_data in select value from jsonb_array_elements(groups) loop
  if jsonb_typeof(section_data->'index') is distinct from 'number' or (section_data->>'index') !~ '^\d+$'
    or section_data->>'index'=any(seen) or (module_id<>'all' and section_data->>'index'<>module_id)
    or jsonb_typeof(section_data->'rows') is distinct from 'array' then raise invalid_parameter_value; end if;
  seen:=array_append(seen,section_data->>'index');
  clean:='[]';
  for entry in select value from jsonb_array_elements(section_data->'rows') loop
   if jsonb_typeof(entry->'answer') is distinct from 'string' or jsonb_typeof(entry->'prompt') is distinct from 'string'
    or jsonb_typeof(entry->'type') is distinct from 'string' or jsonb_typeof(entry->'options') is distinct from 'array'
    or exists(select 1 from jsonb_array_elements(entry->'options') v where jsonb_typeof(v)<>'string') then raise invalid_parameter_value; end if;
   select answer into key_value from nge_lab.answer_keys where lesson=regexp_replace(path,'index\.html$','')
     and key_hash=sha256(convert_to(jsonb_build_array(entry->'prompt',entry->'options')::text,'UTF8'));
   clean:=clean||jsonb_build_object('answer',entry->>'answer','prompt',entry->>'prompt','type',entry->>'type','options',entry->'options',
     'automatic',jsonb_build_object('key',key_value,'result',case when key_value is null or trim(entry->>'answer')='' then null
        when lower(trim(entry->>'answer'))=lower(trim(key_value)) then 'correct' else 'error' end));
  end loop;
  result:=result||jsonb_build_object('index',section_data->'index','title',left(section_data->>'title',200),
    'context',left(section_data->>'context',30000),'rows',clean);
 end loop;
 return result;
end $$;
