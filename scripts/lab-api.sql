create function public.nge_lab_request(ticket text,resource text,params jsonb default '{}',cmd jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 who nge_lab.sessions%rowtype; teacher boolean; s uuid; actor text;
 topic_name text:=coalesce(cmd->>'topic',params->>'topic');
 channel text:=split_part(topic_name,':',1); part text:=split_part(topic_name,':',2);
 target public.students%rowtype; room uuid; eid bigint; after_id bigint;
 kind text:=cmd->>'kind'; ev text:=cmd->>'event'; link text:=cmd->>'url';
 lesson_path text; module_id text; prog nge_lab.progress%rowtype;
begin
 select * into who from nge_lab.sessions where digest=sha256(convert_to(ticket,'UTF8')) and expires>now();
 if not found then raise insufficient_privilege; end if;
 s:=who.student; teacher:=who.teacher is not null;
 if teacher and not exists(select 1 from public.profiles p join auth.users u on p.id=u.id where p.id=who.teacher
   and p.role='teacher' and u.deleted_at is null and (u.banned_until is null or u.banned_until<now())) then raise insufficient_privilege; end if;
 actor:=case when teacher then 'teacher' else 'student' end;
 if resource='logout' then delete from nge_lab.sessions where digest=who.digest;return '{}'::jsonb;end if;
 if resource='people' and teacher then
   return jsonb_build_object('students',(select jsonb_agg(jsonb_build_object('id',slug,'name',name) order by name) from public.students));
 end if;
 if cmd is not null and (jsonb_typeof(cmd)<>'object' or octet_length(cmd::text)>case when resource in ('lesson-progress','homework-status','reviews') then 8388608 else 131072 end)
  then raise invalid_parameter_value; end if;
 if resource in ('reviews','homework-status') then
  return nge_lab.review(s,resource,params,cmd);
 end if;
 if resource='lesson-progress' and not teacher then
  lesson_path:=regexp_replace(coalesce(cmd->>'lesson',params->>'lesson'),'(/index\.html|/)$','');
  if lesson_path is null or lesson_path !~ '^/lingua-boost-lab/[^?#]+$' or length(lesson_path)>512 then raise invalid_parameter_value; end if;
  if cmd is not null then
   insert into nge_lab.progress(student,lesson) values(s,lesson_path) on conflict do nothing;
   select * into prog from nge_lab.progress where student=s and lesson=lesson_path for update;
   if (cmd->>'generation')::int is distinct from prog.generation then
    return jsonb_build_object('conflict',true,'generation',prog.generation,'state',prog.answers);
   end if;
   if cmd->'reset'='true' then
    update nge_lab.progress set generation=generation+1,answers='{}' where student=s and lesson=lesson_path;
   elsif jsonb_typeof(cmd->'changes')='object' and jsonb_typeof(cmd->'removed')='array' then
    update nge_lab.progress set answers=(answers-array(select jsonb_array_elements_text(cmd->'removed')))||(cmd->'changes')
     where student=s and lesson=lesson_path;
   else raise invalid_parameter_value;end if;
  end if;
  select * into prog from nge_lab.progress where student=s and lesson=lesson_path;
  return jsonb_build_object('generation',coalesce(prog.generation,0),'state',coalesce(prog.answers,'{}'));
 end if;
 if resource is distinct from 'events' or topic_name is null or topic_name<>channel||':'||part or part='' then raise insufficient_privilege; end if;
 if channel in ('local-cabinet-lesson','local-student-materials') then
  select * into target from public.students where slug=part and (teacher or id=s);
  if not found then raise insufficient_privilege; end if;
 elsif channel in ('lab-sync','lesson-board') then
  select id into room from nge_lab.rooms where id=part::uuid and (teacher or student=s) and not closed and expires>now() for share;
  if not found then raise insufficient_privilege;end if;
 else raise insufficient_privilege;end if;
 if cmd is null then
  if not params?'after' then
   return jsonb_build_object('events','[]'::jsonb,'last',(select coalesce(max(id),0) from nge_lab.events where topic=topic_name));
  end if;
  after_id:=(params->>'after')::bigint;
  return jsonb_build_object('events',coalesce((select jsonb_agg(jsonb_build_array(id,body) order by id) from (
   select id,body from nge_lab.events where topic=topic_name and id>after_id
    and (params->>'history' is distinct from 'chat' or body->>'event'='lesson-chat')
    and (channel<>'local-cabinet-lesson' or (body?'closed' or exists(
      select 1 from nge_lab.rooms where id=(body->>'room')::uuid and not closed and expires>now())))
    order by id limit 200) batch),'[]'));
 end if;
 if channel='local-cabinet-lesson' then
  if not teacher then raise insufficient_privilege;end if;
  if cmd?'closed' then
   update nge_lab.rooms set closed=true where id=(cmd->>'closed')::uuid and student=target.id;
   if not found then raise insufficient_privilege;end if;
  else
   if link is null or link !~ '^https://newgeneration-english\.ru/lingua-boost-lab/' or link !~ '[?&]role=student(&|$)' then raise invalid_parameter_value;end if;
   room:=substring(link from '[?&]sync=([a-f0-9-]{36})')::uuid;
   insert into nge_lab.rooms(id,student,expires) values(room,target.id,now()+interval '6 hours')
    on conflict(id) do update set expires=excluded.expires where nge_lab.rooms.student=excluded.student and not nge_lab.rooms.closed;
   if not found then raise insufficient_privilege;end if;
   cmd:=cmd||jsonb_build_object('room',room);
  end if;
 elsif channel='local-student-materials' then
  if kind='homework' and teacher then
   lesson_path:=split_part(link,'?',1);
   module_id:=substring(link from '[?&]labModule=(all|[0-9]+)(?:&|$)');
   if module_id is null or lesson_path !~ '^/lingua-boost-lab/' or lesson_path like '%..%' or link like '%#%' then raise invalid_parameter_value;end if;
   eid:=nge_lab.emit(topic_name,cmd);
   insert into nge_lab.tasks(id,student,item) values(eid,target.id,jsonb_build_object(
    'id',eid,'student',part,'name',target.name,'level',coalesce(to_jsonb(target)->>'level',''),
    'lesson',cmd->>'lesson','path',lesson_path,'query',split_part(link,'?',2),'module',module_id,
    'title',cmd->>'title','assigned',now(),'status','assigned','history','[]'::jsonb,'version',0));
   return jsonb_build_object('id',eid);
  elsif kind='withdraw' and teacher then
   update nge_lab.tasks set withdrawn=true where id=(cmd->>'assignment')::bigint and student=target.id;
   if not found then raise insufficient_privilege;end if;
  elsif kind is null or kind not in ('word','vocabulary-module') then raise insufficient_privilege;
  end if;
 elsif channel='lesson-board' then
  if ev is null or ev not in ('stroke','undo','clear') then raise invalid_parameter_value; end if;
 else
  if ev is null or (ev not in ('lesson-chat','dom-state','section-submit','scroll-to','nav-sync') and
    (not teacher or ev not in ('lesson-timer','lesson-open-board','lesson-open-chat'))) then raise insufficient_privilege;end if;
  if jsonb_typeof(cmd->'payload') is distinct from 'object' then raise invalid_parameter_value; end if;
  if ev='lesson-chat' and coalesce(length(trim(cmd#>>'{payload,text}')),0) not between 1 and 1000 then raise invalid_parameter_value;end if;
  cmd:=jsonb_set(cmd,'{payload,role}',to_jsonb(actor));
 end if;
 return jsonb_build_object('id',nge_lab.emit(topic_name,cmd));
end $$;
revoke all on all functions in schema nge_lab from public,anon,authenticated;
revoke all on function public.nge_lab_request(text,text,jsonb,jsonb) from public;
grant execute on function public.nge_lab_request(text,text,jsonb,jsonb) to anon,authenticated;
notify pgrst,'reload schema';
