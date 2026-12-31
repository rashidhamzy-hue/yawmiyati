-- 20270128090000_offers_read_once.sql changes no price: the quantity prices, the offers and the days of offers of every store, before and after, row
-- by row and in the same order. "Before" is the same code with the kept parts switched off. Rollback only. The daily offers' figures and the
-- look-alikes: offers-read-once-day-test.sql. Every size and every kind of store: scripts/local-db/offers-same.sh.
begin;
create temp table answers (age text, what text, store text, at bigint, line text);
create function pg_temp.ask(p_age text) returns void language sql as $$
  insert into answers select p_age, 'quantity prices', s.code, x.ordinality, to_jsonb(x)::text from public.stores s, public.store_quantity_offers(s.code) with ordinality x;
  insert into answers select p_age, 'offers', s.code, x.ordinality, to_jsonb(x)::text from public.stores s, public.store_offer_state(s.code) with ordinality x;
  insert into answers select p_age, 'daily offers', s.code, x.ordinality, to_jsonb(x)::text from public.stores s, public.store_daily_offer_state(s.code, public.store_day(s.code) - 1, public.store_day(s.code) + 7) with ordinality x $$;
create function pg_temp.same(p_what text) returns void language plpgsql as $$
declare r record; n integer;
begin
  -- Row by row, each at its own place in the list: a missing, a different and a moved row all count.
  select a.store, a.at, a.line as before, b.line as after into r from (select * from answers where what = p_what and age = 'old') a full join (select * from answers where what = p_what and age = 'new') b on b.store = a.store and b.at = a.at
   where a.line is distinct from b.line order by 1, 2 limit 1;
  if found then raise exception 'NOT THE SAME: %, store %, row %', p_what, r.store, r.at; end if;
  select count(*) into n from answers where what = p_what and age = 'old'; raise notice 'SAME: % rows of %', n, p_what;
end $$;
select pg_temp.ask('new');
do $$
declare s text; f text; a jsonb; b jsonb;
begin
  -- Nothing stays open, so the next question reads the store afresh.
  foreach f in array array['store', 'scope', 'state', 'costs', 'offers', 'daily'] loop
    if coalesce(current_setting('yawmiyati.order_' || f, true), '') <> '' then raise exception 'the part % stays open', f; end if; end loop;
  -- After an error in the middle nothing stays open either.
  begin perform public.store_parts_open('sa', true); if not public.order_part_kept('sa', 'costs') then raise exception 'the parts were not kept'; end if; raise exception 'stop here' using errcode = 'P0099'; exception when sqlstate 'P0099' then null; end;
  if coalesce(current_setting('yawmiyati.order_store', true), '') <> '' then raise exception 'an error leaves the parts open'; end if;
  -- Inside an open question nothing is opened again and nothing is closed; another store is answered by itself.
  perform public.store_parts_open('ae', true); if public.store_parts_open('ae') or public.store_parts_open('sa') then raise exception 'opened twice'; end if;
  perform count(*) from public.store_quantity_offers('ae'); if not public.order_part_kept('ae', 'costs') or public.order_part_kept('sa', 'costs') then raise exception 'closed by somebody else'; end if;
  select coalesce(jsonb_agg(to_jsonb(q)), '[]') into a from public.store_quantity_offers('om') q;
  perform public.store_parts_close(); select coalesce(jsonb_agg(to_jsonb(q)), '[]') into b from public.store_quantity_offers('om') q; if a is distinct from b then raise exception 'another store was mixed in'; end if;
  -- A change between two questions is seen by the second.
  select x.store into s from answers x where x.what = 'quantity prices' group by 1 order by count(*), 1 limit 1; -- the smallest store that has any
  if s is not null then
    select to_jsonb(count(*)) into a from public.store_quantity_offers(s); update public.brain_listings set paused = '{"kind":"test"}' where store_code = s and listing_id = (select (x.line::jsonb->>'listing_id')::uuid from answers x where x.what = 'quantity prices' and x.store = s limit 1);
    select to_jsonb(count(*)) into b from public.store_quantity_offers(s); if a = b then raise exception 'an old answer was given again'; end if;
    update public.brain_listings set paused = null where store_code = s and paused = '{"kind":"test"}';
  end if;
  -- The night's shared reading leaves out "new" and "in demand": none of its questions may reach them.
  if exists (with recursive calls as (
       select p.oid, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('price_audit_input_core', 'brain_daily_offer_inputs', 'brain_deal_inputs', 'brain_bundle_inputs', 'brain_offer_inputs_core', 'brain_daily_offers_brief', 'store_check_core')
       union select n.oid, n.proname from calls c join pg_proc x on x.oid = c.oid join pg_proc n on n.pronamespace = 'public'::regnamespace and x.prosrc ~ ('\m' || n.proname || '\s*\('))
     select 1 from calls where proname like 'store_listing_perks%') then raise exception 'a question of the night asks for "new" and "in demand"'; end if;
  foreach f in array array['store_parts_open(text, boolean)', 'store_parts_close()', 'order_part_kept(text, text)', 'store_daily_offer_state(text, date, date)', 'store_daily_offer_state_compute(text, date, date)', 'brain_offer_inputs_core(text)', 'brain_offer_inputs_compute(text)', 'brain_daily_offer_inputs_day(text, date)', 'brain_daily_offer_inputs_day_compute(text, date)', 'store_quantity_offers(text)', 'store_offer_state(text)'] loop
    if has_function_privilege('anon', 'public.' || f, 'execute') or has_function_privilege('authenticated', 'public.' || f, 'execute') then raise exception 'open to strangers: %', f; end if; end loop;
end $$;
-- As it was: nothing is kept between two questions.
create or replace function public.store_parts_open(p_store text, p_offers boolean default false) returns boolean language plpgsql stable security definer set search_path = '' as $f$ begin return false; end $f$;
select pg_temp.ask('old');
select pg_temp.same('quantity prices'), pg_temp.same('offers'), pg_temp.same('daily offers');
-- The comparison itself notices one moved figure and two rows that changed places.
insert into answers values ('old', 'itself', 'sa', 1, 'a'), ('old', 'itself', 'sa', 2, 'b'), ('new', 'itself', 'sa', 1, 'b'), ('new', 'itself', 'sa', 2, 'a');
do $$ begin begin perform pg_temp.same('itself'); exception when others then if sqlerrm like 'NOT THE SAME%' then return; end if; raise; end; raise exception 'the comparison sees nothing'; end $$;
rollback;
