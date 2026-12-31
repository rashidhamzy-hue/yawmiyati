-- Rollback-only test for 20270125090000_helper_one_dollar.sql: $1 a day for all five stores together, whatever each store is allowed.
begin;
do $$
declare u uuid; r jsonb; d date := (now() at time zone 'UTC')::date; s text; n int := 0; i int;
begin
 perform set_config('request.jwt.claims','{"role":"service_role"}',true);
 perform set_config('request.jwt.claim.role','service_role',true);
 if exists (select 1 from public.assistant_total where switched_on) then raise exception 'all stores: must be off'; end if;
 -- Every store on, each with $20 of its own: the limit for all stores is what stops.
 update public.shopping_assistant_policy set enabled=true, daily_budget_microusd=20000000, daily_request_cap=20000, minute_request_cap=30 where store_code in ('sa','ae','om','eg','iq');
 r:=public.assistant_reserve('sa',20000);
 if (r->>'ok')::boolean or r->>'reason'<>'disabled' then raise exception 'the switch for all stores must hold %',r; end if;
 update public.assistant_total set switched_on=true where only_row;
 for i in 1..60 loop
  foreach s in array array['sa','ae','om','eg','iq'] loop
   r:=public.assistant_reserve(s,20000,true);
   if (r->>'ok')::boolean then n:=n+1; elsif r->>'reason'<>'all_stores_spent' then raise exception 'wrong reason %',r; end if;
  end loop;
 end loop;
 if n<>50 then raise exception 'reserved % times $0.02, wanted exactly 50 for $1',n; end if;
 -- Real costs replace what was reserved; the sum still never passes $1.
 foreach s in array array['sa','ae','om','eg','iq'] loop
  for i in 1..10 loop perform public.assistant_settle(s,d,20000,3000,200,500); end loop;
 end loop;
 if (select sum(cost_microusd) from public.shopping_assistant_spend where usage_day=d)<>25000 then raise exception 'metering'; end if;
 n:=0; loop r:=public.assistant_reserve('eg',20000); exit when not (r->>'ok')::boolean; n:=n+1; perform public.assistant_settle('eg',d,20000,0,0,20000); if n>100 then raise exception 'no stop'; end if; end loop;
 if r->>'reason' not in ('all_stores_spent','request_cap') then raise exception 'stop %',r; end if;
 loop r:=public.assistant_reserve('om',20000,true); exit when not (r->>'ok')::boolean; perform public.assistant_settle('om',d,20000,0,0,20000); end loop;
 if r->>'reason'<>'all_stores_spent' then raise exception 'stop %',r; end if;
 if (select sum(cost_microusd+reserved_microusd) from public.shopping_assistant_spend where usage_day=d)>1000000 then raise exception 'more than $1'; end if;
 -- A test call is stopped by the same limit, and a call left open yesterday still counts.
 if (public.assistant_reserve('iq',20000,true)->>'reason')<>'all_stores_spent' then raise exception 'a test call went round the limit'; end if;
 delete from public.shopping_assistant_spend where usage_day=d;
 insert into public.shopping_assistant_spend(store_code,usage_day,reserved_microusd) values('sa',d-1,990000);
 if (public.assistant_reserve('iq',20000,true)->>'reason')<>'all_stores_spent' then raise exception 'an open call of yesterday was forgotten'; end if;
 -- The limit cannot be raised above $1 by anybody.
 begin update public.assistant_total set daily_microusd=1000001 where only_row; raise exception 'limit above $1'; exception when check_violation then null; end;
 select user_id into u from public.dashboard_members group by user_id having count(distinct store_code)=5 limit 1;
 if u is null then raise exception 'no owner of all stores'; end if;
 perform set_config('request.jwt.claim.role','authenticated',true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true); perform set_config('request.jwt.claim.sub',u::text,true);
 begin perform public.assistant_total_set(true,1.01); raise exception 'owner limit above $1'; exception when sqlstate '22023' then null; end;
 r:=public.assistant_total_set(false,0.5);
 if (r->>'on')::boolean or (r->>'limit_usd')::numeric<>0.5 then raise exception 'owner %',r; end if;
 begin perform public.assistant_reserve('sa',400); raise exception 'reserved by a person'; exception when sqlstate '42501' then null; end;
 perform set_config('request.jwt.claim.role','authenticated',true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',gen_random_uuid(),'role','authenticated')::text,true); perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
 begin perform public.assistant_total_set(true,1); raise exception 'a stranger switched it on'; exception when sqlstate '42501' then null; end;
 begin perform public.assistant_total_status(); raise exception 'a stranger read it'; exception when sqlstate '42501' then null; end;
 if has_function_privilege('anon','public.assistant_total_set(boolean,numeric)','execute') or has_function_privilege('anon','public.assistant_reserve(text,bigint,boolean)','execute') or has_table_privilege('authenticated','public.assistant_total','select') then raise exception 'privileges'; end if;
 raise notice 'helper dollar: all checks passed';
end $$;
rollback;
