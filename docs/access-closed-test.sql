-- A stranger who signs up (a signed-in user who is no member of any store) gets nothing from the owner's functions, no visitor can call
-- a trigger's function, no table or sequence is open to visitors, and a table made from now on starts closed. Rolled back.
begin;
insert into auth.users(id) values ('99999999-9999-4999-8999-999999999999');
select set_config('request.jwt.claims','{"sub":"99999999-9999-4999-8999-999999999999","role":"authenticated"}',true), set_config('request.jwt.claim.sub','99999999-9999-4999-8999-999999999999',true);
create temp table res(fn text, outcome text); grant all on res to public;
create temp table fns as select p.oid::regprocedure::text f, p.oid::regproc::text n, proargtypes::oid[] a, proretset from pg_proc p where pronamespace='public'::regnamespace and has_function_privilege('authenticated',p.oid,'execute') and not has_function_privilege('anon',p.oid,'execute') and prorettype<>'trigger'::regtype;
grant all on fns to public;
set role authenticated;
do $$ declare r record; v text; args text; m text; begin
 for r in select * from fns loop
  select coalesce(string_agg(case format_type(t,null) when 'text' then '''sa''::text' when 'uuid' then 'gen_random_uuid()' when 'integer' then '1' when 'bigint' then '1::bigint' when 'boolean' then 'false' when 'jsonb' then '''{}''::jsonb' when 'date' then 'current_date' else 'null::'||format_type(t,null) end, ',' order by o),'') into args from unnest(r.a) with ordinality x(t,o);
  begin execute format('select left(string_agg(x::text,'';''),200) from %s(%s) x', r.n, args) into v; insert into res values (r.f,'RETURNED '||coalesce(v,'<null>'));
  exception when others then get stacked diagnostics m = message_text; insert into res values (r.f, 'error '||sqlstate||' '||left(m,60)); end;
 end loop; end $$;
reset role;
do $$ declare v text; n integer; begin
  select count(*) into n from res; if n < 100 then raise exception 'only % functions were tried', n; end if;
  -- Allowed to answer: their answer says nothing (no member, nothing to show, whether the AI is paused).
  select string_agg(fn || ' -> ' || outcome, E'\n') into v from res where outcome not like 'error 42501%'
     and not (fn = 'owner_editorial_page(text,uuid)' and outcome = 'RETURNED <null>') and not (fn = 'owner_sync_state()' and outcome = 'RETURNED []')
     and not (fn = 'brain_is_member(text)' and outcome = 'RETURNED false') and fn <> 'brain_ai_paused()'
     and not (fn = 'order_test_owner(text)' and outcome like '%"owner": false%' and outcome like '%"user_id": null%');
  if v is not null then raise exception 'a stranger is answered by: %', v; end if;
  select string_agg(p.oid::regprocedure::text, ', ') into v from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prorettype = 'trigger'::regtype
     and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'));
  if v is not null then raise exception 'visitors can call trigger functions: %', v; end if;
  select string_agg(c.relname, ', ') into v from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm')
     and (has_table_privilege('anon', c.oid, 'select,insert,update,delete') or has_table_privilege('authenticated', c.oid, 'select,insert,update,delete') or (c.relkind in ('r', 'p') and not c.relrowsecurity));
  if v is not null then raise exception 'tables open to visitors: %', v; end if;
end $$;
create table public.made_tomorrow(id bigserial primary key);
do $$ begin
  if has_table_privilege('anon', 'public.made_tomorrow', 'select') or has_table_privilege('authenticated', 'public.made_tomorrow', 'insert') then raise exception 'a new table starts open'; end if;
end $$;
rollback;
