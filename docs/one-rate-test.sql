-- Rollback-only test for 20270112100000 (docs/handoff/DOLLAR-RATE.md): one dollar rate, one way to read it.
begin;
do $$
declare v text; u uuid; r jsonb; n numeric;
begin
 -- 1. No function turns money into dollars with the rate of the prices. The functions named here only show it beside the real one.
 select string_agg(p.proname, ', ') into v from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' and p.proname not in ('owner_rates') and p.prosrc ~ 'store_commerce_facts'
   and (exists (select 1 from regexp_matches(p.prosrc, 'store_commerce_facts\s+(?:as\s+)?([a-z_]+)', 'g') a where a[1] not in ('where', 'on', 'join', 'cross', 'left', 'order', 'group', 'limit', 'set') and p.prosrc ~ ('\m' || a[1] || '\.per_usd'))
     or p.prosrc ~ '(?<![_.a-z''])(?<!as )per_usd(?![_a-z''])[^;]*store_commerce_facts');
 if v is not null then raise exception 'these functions read the rate of the prices, use public.reporting_per_usd(store): %', v; end if;
 if exists (select 1 from pg_views w where w.schemaname = 'public' and w.definition ~ 'store_commerce_facts' and w.definition ~ 'per_usd') then raise exception 'a view reads it'; end if;
 -- 2. Every store has one rate, a day and a source.
 if (select count(*) from public.reporting_rates where source is not null and as_of is not null) <> 5 then raise exception 'a store has no rate or no source'; end if;
 -- 4. The owner's rate: a typing mistake is refused, a stranger too; a payout takes the place of the public rate and is never "old".
 select user_id into u from public.dashboard_members where store_code = 'sa' limit 1; insert into public.dashboard_members(user_id, store_code) select u, s.code from public.stores s on conflict do nothing;
 perform set_config('request.jwt.claims', jsonb_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
 begin perform public.owner_rates(); raise exception 'open to a stranger'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true); perform set_config('request.jwt.claim.sub', u::text, true);
 begin perform public.owner_rate_set('eg', 5.4, current_date); raise exception 'accepted a typing mistake'; exception when invalid_parameter_value then null; end;
 perform public.owner_rate_set('eg', 60, current_date - 14); select x into r from jsonb_array_elements(public.owner_rates()) x where x->>'store' = 'eg';
 if (r->>'old')::boolean or (r->>'days')::integer <> 14 or r->>'source' <> 'Typed by the owner' then raise exception 'day 14 %', r; end if;
 perform public.owner_rate_set('eg', 60, current_date - 15); select x into r from jsonb_array_elements(public.owner_rates()) x where x->>'store' = 'eg'; if not (r->>'old')::boolean then raise exception 'day 15 %', r; end if;
 if public.reporting_per_usd('eg') <> 60 or (select per_usd from public.store_commerce_facts where store_code = 'eg') = 60 then raise exception 'the rate of the prices moved'; end if;
 perform public.owner_payout_rate_proven('iq', 1600, current_date - 40); select x into r from jsonb_array_elements(public.owner_rates()) x where x->>'store' = 'iq';
 if r->>'kind' <> 'payout' or (r->>'old')::boolean or r->>'source' <> 'Taager payout' then raise exception 'payout %', r; end if;
 if (public.public_tracking_settings()->>'iqd_per_usd')::numeric <> 1600 then raise exception 'Google reads another rate'; end if;
 -- 5. A store without a rate has no dollars.
 delete from public.reporting_rates where store_code = 'om'; if public.reporting_per_usd('om') is not null then raise exception 'fell back to the rate of the prices'; end if;
end $$;
rollback;
