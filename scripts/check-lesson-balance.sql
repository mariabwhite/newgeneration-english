\set ON_ERROR_STOP on
-- Only run against a disposable local restore.
select inet_server_addr() = '127.0.0.1'::inet as local_test \gset
\if :local_test
begin;
 create temp table baseline as select id,lessons_used,lessons_offset from public.subscriptions;
 \ir lesson-balance.sql
 \ir lesson-transition.sql
 \ir teacher-calendar.sql
 savepoint roles;
 do $$
 declare
   planned jsonb;
   target jsonb;
 begin
   if has_function_privilege('anon','public.nge_teacher_calendar(text,uuid,timestamptz,date)','execute')
     or not has_function_privilege('authenticated','public.nge_teacher_calendar(text,uuid,timestamptz,date)','execute')
   then raise exception 'Unexpected calendar privileges'; end if;
   perform set_config('request.jwt.claim.sub',(select id::text from public.profiles where role='student' limit 1),true);
   begin
     perform public.nge_teacher_calendar('list');
     raise exception 'Student can read teacher calendar';
   exception when insufficient_privilege then null;
   end;
   begin
     perform public.nge_teacher_calendar('completed',gen_random_uuid(),now());
     raise exception 'Student can change lessons';
   exception when insufficient_privilege then null;
   end;
   perform set_config('request.jwt.claim.sub',(select id::text from public.profiles where role='teacher' limit 1),true);
   planned:=public.nge_teacher_calendar('list');
   if jsonb_array_length(planned) <> (select count(*) from public.lessons where status='planned')
   then raise exception 'Calendar mismatch'; end if;
   target:=planned->0;
   perform public.nge_teacher_calendar('move',(target->>'id')::uuid,(target->>'revision')::timestamptz,(target->>'date')::date+1);
   begin
     perform public.nge_teacher_calendar('completed',(target->>'id')::uuid,(target->>'revision')::timestamptz);
     raise exception 'Stale update accepted';
   exception when serialization_failure then null;
   end;
 end $$;
 rollback to roles;
 savepoint transitions;
 do $$
 declare
   row_data record;
   result jsonb;
 begin
   if has_function_privilege('anon','public.nge_lesson_transition(uuid,timestamptz,text,date)','execute')
     or has_function_privilege('authenticated','public.nge_lesson_transition(uuid,timestamptz,text,date)','execute')
   then raise exception 'Unexpected client privileges'; end if;
   for row_data in select * from public.lessons where status='planned' loop
     result:=public.nge_lesson_transition(row_data.id,row_data.updated_at,'completed');
     if (result->>'warning') is distinct from (case when row_data.subscription_id is null then 'NO_SUBSCRIPTION' end)
     then raise exception 'Incorrect warning'; end if;
     begin
       perform public.nge_lesson_transition(row_data.id,row_data.updated_at,'completed');
       raise exception 'Duplicate transition accepted';
     exception when serialization_failure then null;
     end;
   end loop;
 end $$;
 rollback to transitions;
 create temp table valid as select id from public.lessons where (homework_module_url is null or homework_module_title is not null) and (interactive_url is null or interactive_title is not null) and ((interactive_url is null and homework_module_url is null) or btrim(topic)<>'');
 update public.lessons set lesson_date=lesson_date where id in (select id from valid);
 update public.lessons set status=status where id in (select id from valid);
 do $$ begin if exists(select 1 from public.subscriptions s join baseline b using(id) where s.lessons_used is distinct from b.lessons_used) then raise exception 'Unexpected balance'; end if; end $$;
 create temp table planned as select id,subscription_id from public.lessons where status='planned';
 update public.lessons set status='completed' where id in (select id from planned);
 update public.lessons set status='completed' where id in (select id from planned);
 do $$ begin if exists(select 1 from public.subscriptions s join baseline b using(id) where s.lessons_used is distinct from b.lessons_used+(select count(*) from planned p where p.subscription_id=s.id)) then raise exception 'Unexpected balance'; end if; end $$;
 update public.lessons set status='planned' where id in (select id from planned);
 do $$ begin if exists(select 1 from public.subscriptions s join baseline b using(id) where s.lessons_used is distinct from b.lessons_used or s.lessons_offset is distinct from b.lessons_offset) then raise exception 'Unexpected balance'; end if; end $$;
 rollback;
\else
\echo Local restore required
\quit
\endif
