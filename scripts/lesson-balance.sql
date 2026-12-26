-- Preserve existing balances, including historical manual corrections.
-- Run in a transaction. Do not backfill from the current lesson count.
create function public.nge_lesson_usage_delta() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  prior_id uuid;
  next_id uuid;
begin
  if tg_op <> 'INSERT' and old.status = 'completed' then
    prior_id := old.subscription_id;
  end if;
  if tg_op <> 'DELETE' and new.status = 'completed' then
    next_id := new.subscription_id;
  end if;
  if prior_id is not distinct from next_id then return null; end if;
  perform 1 from public.subscriptions where id in (prior_id,next_id) order by id for update;
  if prior_id is not null and exists (
    select 1 from public.subscriptions where id=prior_id and lessons_used <= 0
  ) then raise exception 'Check the manual balance before reversing this lesson'; end if;
  if next_id is not null and not exists (
    select 1 from public.subscriptions where id=next_id and student_id=new.student_id
  ) then raise exception 'Subscription belongs to another student'; end if;
  update public.subscriptions
    set lessons_used = lessons_used + case when id=next_id then 1 else -1 end,
        updated_at = now()
    where id in (prior_id,next_id);
  return null;
end;
$$;
revoke all on function public.nge_lesson_usage_delta() from public, anon, authenticated;
alter table public.lessons disable trigger lessons_sync_used_counter;
alter table public.lessons disable trigger trg_recalc_sub_used;
create trigger nge_usage_delta after insert or delete or update of status, subscription_id
on public.lessons for each row execute function public.nge_lesson_usage_delta();
