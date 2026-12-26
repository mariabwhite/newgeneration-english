-- Only the backend may call this function, after checking teacher credentials.
create function public.nge_lesson_transition(
  lesson_id uuid, expected_revision timestamptz, operation text, target_date date default null
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  item public.lessons%rowtype;
begin
  select * into item from public.lessons where id=lesson_id for update;
  if not found then raise exception 'Lesson not found' using errcode='P0002'; end if;
  if expected_revision is null or expected_revision is distinct from item.updated_at
    or item.status <> 'planned' then
    raise exception 'Refresh the calendar' using errcode='40001';
  end if;
  if operation='move' and target_date is not null and isfinite(target_date) then
    update public.lessons set lesson_date=target_date where id=lesson_id returning * into item;
  elsif operation in ('completed','cancelled','missed') and target_date is null then
    update public.lessons set status=operation::public.lesson_status_t
      where id=lesson_id returning * into item;
  else
    raise exception 'Invalid lesson transition' using errcode='22023';
  end if;
  return jsonb_build_object('id',item.id,'revision',item.updated_at,'status',item.status,
    'date',item.lesson_date,'warning',case when item.status='completed'
      and item.subscription_id is null then 'NO_SUBSCRIPTION' end);
end;
$$;
revoke all on function public.nge_lesson_transition(uuid,timestamptz,text,date) from public,anon,authenticated;
grant execute on function public.nge_lesson_transition(uuid,timestamptz,text,date) to service_role;
