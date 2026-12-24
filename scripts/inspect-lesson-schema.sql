-- Metadata only. No student records, default values, function bodies or credentials.
begin transaction read only;
set local statement_timeout = '10s';
select n.nspname as schema_name, c.relname as relation_name,
       c.relkind, c.relrowsecurity as rls, c.relforcerowsecurity as force_rls,
       a.attname as column_name, format_type(a.atttypid, a.atttypmod) as column_type,
       a.attnotnull as required, a.atthasdef as has_default, a.attidentity as identity_kind
from pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
join pg_catalog.pg_attribute a on a.attrelid = c.oid
where n.nspname in ('public','private') and c.relkind in ('r','p','v','m')
  and a.attnum > 0 and not a.attisdropped
order by n.nspname, c.relname, a.attnum;

select k.conrelid::regclass as relation_name, k.contype, k.conname,
       pg_get_constraintdef(k.oid) as key_definition
from pg_catalog.pg_constraint k
join pg_catalog.pg_namespace n on n.oid = k.connamespace
where n.nspname in ('public','private') and k.contype in ('p','u','f')
order by 1, 2, 3;

select schemaname, tablename, policyname, permissive, roles, cmd
from pg_catalog.pg_policies where schemaname in ('public','private')
order by 1, 2, 3;

select event_object_schema, event_object_table, trigger_name, event_manipulation, action_timing
from information_schema.triggers where event_object_schema in ('public','private')
order by 1, 2, 3, 4;
rollback;
