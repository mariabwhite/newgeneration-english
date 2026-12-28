create function nge_lab.review(s uuid,resource text,params jsonb,cmd jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare
 aid bigint:=coalesce((cmd->>'assignment')::bigint,(params->>'id')::bigint,0);
 taskrow nge_lab.tasks%rowtype; v nge_lab.versions%rowtype; info jsonb;
 teacher boolean:=s is null; action_name text:=cmd->>'action';
 total_count int; answered_count int; snapshot jsonb; next_version int;
 feedback jsonb:='{}'; k text; note jsonb; val jsonb; stamps jsonb;
begin
 if resource='reviews' and cmd is null and aid=0 then
  return jsonb_build_object('teacher',teacher,'items',coalesce((
    select jsonb_agg(item order by id) from nge_lab.tasks where not withdrawn and (teacher or student=s)),'[]'));
 end if;
 if cmd is null then
  select * into taskrow from nge_lab.tasks where id=aid and (teacher or student=s);
 else
  select * into taskrow from nge_lab.tasks where id=aid and (teacher or student=s) for update;
 end if;
 if not found or (taskrow.withdrawn and (not teacher or cmd is not null)) then raise insufficient_privilege; end if;
 info:=taskrow.item;
 if cmd is null then
  return jsonb_build_object('teacher',teacher,'item',info,'versions',coalesce((
    select jsonb_agg(jsonb_build_object('version',version,'submitted',submitted,'sections',sections,
     'notes',case when teacher or decision is not null then notes else '{}'::jsonb end,
     'revision',case when teacher then revision end,'decision',decision,'published',published) order by version)
     from nge_lab.versions where task=aid),'[]'));
 end if;
 select * into v from nge_lab.versions where task=aid order by version desc limit 1;
 if resource='homework-status' then
  if teacher or cmd->>'lesson' is distinct from info->>'path' or cmd->>'module' is distinct from info->>'module'
    then raise insufficient_privilege; end if;
  if cmd->>'status'='started' then
   if info->>'status'='assigned' then return nge_lab.task_status(aid,'started','{}'); end if;
   return info;
  end if;
  if cmd->>'status' is distinct from 'submitted' or info->>'status' not in ('started','revision')
    or (cmd->>'version')::int is distinct from coalesce(v.version,0) then raise serialization_failure; end if;
  next_version:=coalesce(v.version,0)+1;
  snapshot:=nge_lab.snapshot(cmd->'sections',info->>'module',info->>'path');
  insert into nge_lab.versions(task,version,sections) values(aid,next_version,snapshot);
  select count(*),count(*) filter(where trim(r->>'answer')<>'') into total_count,answered_count
   from jsonb_array_elements(snapshot) sec,jsonb_array_elements(sec->'rows') r;
  return nge_lab.task_status(aid,case when next_version=1 then 'submitted' else 'resubmitted' end,
   jsonb_build_object('version',next_version,'recorded',total_count,'answered',answered_count,'submitted',now()));
 end if;
 if not teacher then raise insufficient_privilege; end if;
 if v.version is null or v.decision is not null or (cmd->>'version')::int is distinct from v.version
    or (cmd->>'revision')::int is distinct from v.revision then raise serialization_failure; end if;
 if info->>'status' in ('submitted','resubmitted') then
  perform nge_lab.task_status(aid,'reviewing',jsonb_build_object('version',v.version));
 end if;
 if action_name='start' then return jsonb_build_object('revision',v.revision,'notes',v.notes); end if;
 if action_name is null or action_name not in ('save','revision','accepted') or jsonb_typeof(cmd->'notes') is distinct from 'object'
    then raise invalid_parameter_value; end if;
 for k,note in select * from jsonb_each(cmd->'notes') loop
  if k !~ '^(general|[0-9]+(\.[0-9]+)?)$' or jsonb_typeof(note)<>'object'
     or coalesce(note->>'mark','') not in ('','correct','error','revise','partial','missing') then raise invalid_parameter_value; end if;
  select coalesce(jsonb_agg(x),'[]') into val from jsonb_array_elements_text(coalesce(note->'comments','[]')) x where trim(x)<>'';
  select coalesce(jsonb_agg(coalesce((select v.notes->k->'dates'->(ord::int-1)
    from jsonb_array_elements_text(v.notes->k->'comments') with ordinality as old(c,ord) where c=x limit 1),to_jsonb(now()))),'[]')
    into stamps from jsonb_array_elements_text(val) x;
  val:=jsonb_build_object('mark',coalesce(note->>'mark',''),'correction',coalesce(note->>'correction',''),'comments',val);
  if val='{"mark":"","correction":"","comments":[]}' then continue; end if;
  if (v.notes->k)-'author'-'at'-'dates'=val then val:=v.notes->k;
  else val:=val||jsonb_build_object('author','Teacher','at',now(),'dates',stamps); end if;
  feedback:=feedback||jsonb_build_object(k,val);
 end loop;
 update nge_lab.versions set notes=feedback,revision=revision+1,
  decision=nullif(action_name,'save'),published=case when action_name<>'save' then now() end
  where task=aid and version=v.version;
 if action_name<>'save' then
  perform nge_lab.task_status(aid,action_name,jsonb_build_object('version',v.version,'feedback',feedback<>'{}','reviewed',now()));
 end if;
 return jsonb_build_object('revision',v.revision+1,'notes',feedback);
end $$;
