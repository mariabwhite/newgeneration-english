create table nge_lab.program_tasks(
 student uuid not null references public.students on delete cascade,
 lesson uuid not null, material text not null,
 task bigint unique not null references nge_lab.tasks on delete cascade,
 primary key(student,lesson,material)
);
revoke all on nge_lab.program_tasks from anon,authenticated,public;
create function public.nge_open_program_work(ticket text,lesson_day date,material_url text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 sid uuid; person public.students%rowtype; l public.lessons%rowtype;
 aid bigint; p text; label text; q text;
begin
 select student into sid from nge_lab.sessions where digest=sha256(convert_to(ticket,'UTF8')) and expires>now();
 if sid is null then raise insufficient_privilege; end if;
 if material_url is null or length(material_url)>1600 or material_url !~ '^https://newgeneration-english\.ru/lingua-boost-lab/[^?#]+'
    or material_url like '%..%' then raise invalid_parameter_value; end if;
 select * into l from public.lessons where student_id=sid and lesson_date=lesson_day
 and (homework_module_url=material_url or homework_extra_modules::jsonb @> jsonb_build_array(jsonb_build_object('url',material_url)))
 order by id limit 1;
 if not found then raise insufficient_privilege;end if;
 select * into strict person from public.students where id=sid;
 perform pg_advisory_xact_lock(hashtextextended(l.id::text,65));
 select task into aid from nge_lab.program_tasks where student=sid and lesson=l.id and material=material_url;
 if aid is null then
   p:=split_part(split_part(replace(material_url,'https://newgeneration-english.ru',''),'#',1),'?',1);
   q:=split_part(split_part(material_url,'#',1),'?',2);
   label:=coalesce(nullif(l.homework_module_title,''),l.topic,'Homework');
   aid:=nge_lab.emit('program-work:'||sid::text,jsonb_build_object('source',l.id));
   insert into nge_lab.tasks(id,student,item) values(aid,sid,jsonb_build_object(
    'id',aid,'student',person.slug,'name',person.name,'level',person.level,
    'lesson',coalesce(l.topic,label),'path',p,'query',concat_ws('&',nullif(q,''),'labModule=all'),
    'module','all','title',label,'assigned',lesson_day,'status','assigned','history','[]'::jsonb,'version',0));
   insert into nge_lab.program_tasks values(sid,l.id,material_url,aid);
 end if;
 return (select jsonb_build_object('id',aid,'status',item->>'status') from nge_lab.tasks where id=aid);
end $$;
revoke all on function public.nge_open_program_work(text,date,text) from public;
grant execute on function public.nge_open_program_work(text,date,text) to anon,authenticated;
notify pgrst,'reload schema';
