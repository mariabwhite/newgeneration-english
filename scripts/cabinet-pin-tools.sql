create function nge_quick.pin_calendar(operation text,lesson_id uuid,expected_revision timestamptz,target_date date) returns jsonb language plpgsql set search_path='' as $calendar$
declare items jsonb;
begin
  if operation='list' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id',l.id,'student',s.slug,'name',s.name,'topic',l.topic,'date',l.lesson_date,
      'revision',l.updated_at,'linked',l.subscription_id is not null
    ) order by l.lesson_date,s.name,l.id),'[]'::jsonb)
    into items from public.lessons l join public.students s on s.id=l.student_id
    where l.status='planned';
    return items;
  end if;
  return public.nge_lesson_transition(lesson_id,expected_revision,operation,target_date);
end;
$calendar$;
revoke all on function nge_quick.pin_calendar(text,uuid,timestamptz,date) from public,anon,authenticated;
do $migration$
declare original text:=pg_get_functiondef('public.nge_lab_request(text,text,jsonb,jsonb)'::regprocedure);
needle text:=$needle$ select * into who from nge_lab.sessions where digest=sha256(convert_to(ticket,'UTF8')) and expires>now();
 if not found then raise insufficient_privilege; end if;
 s:=who.student; teacher:=who.teacher is not null;
 if teacher and not exists(select 1 from public.profiles p join auth.users u on p.id=u.id where p.id=who.teacher
   and p.role='teacher' and u.deleted_at is null and (u.banned_until is null or u.banned_until<now())) then raise insufficient_privilege; end if;
$needle$;
begin
 if position(needle in original)=0 then raise exception 'Unexpected lab session logic'; end if;
 execute replace(original,needle,$pin$
 if ticket ~ '^ct_[0-9a-f]{64}$' then
   if not exists(select 1 from nge_quick.cabinet_sessions where token_hash=encode(sha256(convert_to(ticket,'UTF8')),'hex') and expires>now()) then
     raise insufficient_privilege;
   end if;
   if resource='logout' then
     delete from nge_quick.cabinet_sessions where token_hash=encode(sha256(convert_to(ticket,'UTF8')),'hex');
     return '{}'::jsonb;
   end if;
   if resource='calendar' then
     return nge_quick.pin_calendar(cmd->>'operation',(cmd->>'lesson_id')::uuid,(cmd->>'expected_revision')::timestamptz,(cmd->>'target_date')::date);
   end if;
   teacher:=true;
 else
$pin$||needle||' end if; ');
end
$migration$;
