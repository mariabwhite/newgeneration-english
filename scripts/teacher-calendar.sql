-- Caller identity comes from the verified Supabase Auth JWT, never from the cabinet role.
create function public.nge_teacher_calendar(
  operation text, lesson_id uuid default null, expected_revision timestamptz default null,
  target_date date default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  items jsonb;
begin
  if not exists (
    select 1 from public.profiles p join auth.users u on p.id=u.id
    where p.id=auth.uid() and p.role='teacher' and u.email_confirmed_at is not null
      and u.deleted_at is null and (u.banned_until is null or u.banned_until < now())
  ) then
    raise exception 'Teacher login required' using errcode='42501';
  end if;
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
$$;
revoke all on function public.nge_teacher_calendar(text,uuid,timestamptz,date) from public,anon;
grant execute on function public.nge_teacher_calendar(text,uuid,timestamptz,date) to authenticated;
notify pgrst, 'reload schema';
