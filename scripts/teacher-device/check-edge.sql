do $$
declare uid uuid; s uuid; r jsonb; n uuid:=gen_random_uuid(); i int;
begin
 if inet_server_addr() is distinct from '127.0.0.1'::inet then raise exception 'local only';end if;
 if has_function_privilege('anon','public.nge_quick_request(text,uuid,text,jsonb,uuid,uuid,text)','execute') or
 has_function_privilege('authenticated','public.nge_quick_request(text,uuid,text,jsonb,uuid,uuid,text)','execute') then raise exception 'grants';end if;
 select id into strict uid from nge_quick.owner;
 for i in 1..3 loop
  s:=gen_random_uuid();
  insert into auth.sessions(id,user_id,created_at,updated_at) values(s,uid,now(),now());
  r:=public.nge_quick_request(i::text,gen_random_uuid(),'exchange','{}',uid,s);
  if r is distinct from (case when i=3 then '{"error":409}'::jsonb else '{}'::jsonb end) then raise exception 'capacity';end if;
 end loop;
 perform public.nge_quick_request('1',gen_random_uuid(),'enroll','{}',null,null,'demo');
 if public.nge_quick_request('1',gen_random_uuid(),'data','{}')->>'error' is distinct from '403' then raise exception 'locked';end if;
 perform public.nge_quick_request('1',n,'unlock','{}',null,null,'demo');
 if public.nge_quick_request('1',n,'unlock','{}',null,null,'demo')->>'error' is distinct from '403' then raise exception 'replay';end if;
 if not (public.nge_quick_request('1',gen_random_uuid(),'data','{}') ? 'lessons') then raise exception 'calendar';end if;
 if not (public.nge_quick_request('1',gen_random_uuid(),'lab','{"resource":"people"}') ? 'students') then raise exception 'people';end if;
 perform public.nge_quick_request('1',gen_random_uuid(),'logout','{}');
 for i in 1..5 loop
 r:=public.nge_quick_request('1',gen_random_uuid(),'unlock','{}',null,null,'wrong');
 end loop;
 if r->>'error' is distinct from '429' then raise exception 'lockout';end if;
end $$;
