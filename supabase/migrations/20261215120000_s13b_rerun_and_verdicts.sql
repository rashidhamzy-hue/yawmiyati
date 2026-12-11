-- Session 13b (11 Dec 2026).
--  1. brain_daily_rerun(store): starts the nightly loop for ONE store by hand, exactly as the scheduler does, so a
--     session can prove a new nightly check without waiting for 03:20 UTC. It refuses to start inside the nightly
--     window (03:15-04:05 UTC). brain_daily_rerun_all(first) plans the five stores four minutes apart as one-off
--     scheduler jobs that remove themselves (one store at a time, like the nightly loop).
--  2. Two pairs the duplicate check raised after this session's own changes (a retitled cabinet, a section move)
--     were looked at side by side: different products, recorded.
create or replace function public.brain_daily_rerun(p_store text) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_url text; v_secret text; t time := (now() at time zone 'utc')::time;
begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'cron' and p.proname = 'unschedule') then
    begin execute 'select cron.unschedule($1)' using 'yawmiyati-rerun-' || p_store; exception when others then null; end;
  end if;
  if p_store not in ('sa', 'ae', 'om', 'eg', 'iq') then return 0; end if;
  if t >= time '03:15' and t <= time '04:05' then return 0; end if;
  begin
    select decrypted_secret into v_url from vault.decrypted_secrets where name = 'yawmiyati_daily_url';
    select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'yawmiyati_cron_secret';
  exception when undefined_table or invalid_schema_name or insufficient_privilege then return 0; end;
  if v_url is null or v_secret is null or v_url !~ '^https://' then return 0; end if;
  begin
    perform net.http_post(url := v_url, headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', v_secret),
                          body := jsonb_build_object('store', p_store, 'action', 'run'), timeout_milliseconds := 150000);
  exception when undefined_function or invalid_schema_name then return 0; end;
  return 1;
end $$;
revoke all on function public.brain_daily_rerun(text) from public, anon, authenticated;

create or replace function public.brain_daily_rerun_all(p_first timestamptz) returns integer
language plpgsql security definer set search_path = '' as $$
declare s text; i integer := 0; at_utc timestamp;
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'cron' and p.proname = 'schedule') then return 0; end if;
  foreach s in array array['sa', 'ae', 'om', 'eg', 'iq'] loop
    at_utc := (p_first + make_interval(mins => 4 * i)) at time zone 'utc';
    execute 'select cron.schedule($1, $2, $3)' using 'yawmiyati-rerun-' || s,
      format('%s %s %s %s *', extract(minute from at_utc)::int, extract(hour from at_utc)::int, extract(day from at_utc)::int, extract(month from at_utc)::int),
      format('select public.brain_daily_rerun(%L);', s);
    i := i + 1;
  end loop;
  return i;
end $$;
revoke all on function public.brain_daily_rerun_all(timestamptz) from public, anon, authenticated;

insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason)
select 'sa', least(a, b), greatest(a, b), 'different', r from (values
  ('820c1b70-e0e8-4289-a7c0-0d77bec626d3'::uuid, 'de581a03-abe1-4477-8cc4-6e5dcae3875b'::uuid, 'Session 13b: a 7-drawer cabinet 180 cm tall against a 3-tier cabinet; another size and count.'),
  ('0175fca7-d7af-4b65-891b-845185475459'::uuid, '5e142192-6d92-4aa1-b8ad-d7982cc2240d'::uuid, 'Session 13b: a two-lamp solar light with a ground spike against a panel light with a grid of LEDs; another model.')
) as t(a, b, r)
where exists (select 1 from public.brain_listings x where x.store_code = 'sa' and x.listing_id = t.a)
  and exists (select 1 from public.brain_listings x where x.store_code = 'sa' and x.listing_id = t.b)
on conflict do nothing;
