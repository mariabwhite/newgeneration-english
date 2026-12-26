-- Restore the original triggers as part of a full rollback.
-- This does not restore student data or reverse post-release activity.
begin;
drop function public.nge_teacher_calendar(text,uuid,timestamptz,date);
drop function public.nge_lesson_transition(uuid,timestamptz,text,date);
drop trigger nge_usage_delta on public.lessons;
alter table public.lessons enable trigger lessons_sync_used_counter;
alter table public.lessons enable trigger trg_recalc_sub_used;
drop function public.nge_lesson_usage_delta();
commit;
