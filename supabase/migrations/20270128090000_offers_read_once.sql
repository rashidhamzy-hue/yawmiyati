-- The quantity prices are worked out from one reading of the store (session 38, 31 December 2026; docs/handoff/LIGHT-NIGHT.md).
-- One call of store_quantity_offers read all products of the store ten times: the offers ask for costs and packs, the day's offers ask for
-- both and for the offers again, and every one of them started from nothing. Now the first question works out the products, the costs and
-- the offers and keeps them for as long as it runs; the rest read what it kept. It is the way one order already works (order_basket,
-- 20270110090000): the same store for "parts", and here without a basket, so for the whole store.
-- No rule, no figure and no row changes: every "_compute" function that decides something stays word for word as it was.
-- Undo: docs/handoff/undo/offers-read-once-undo.sql. Test: docs/offers-read-once-test.sql.

-- What every store answers before this change. The end of this file asks again: one different row, price or place in the list, and nothing is applied.
create temp table offers_before on commit drop as
  select st.code, (select jsonb_build_object('n', count(*), 'h', md5(string_agg(q::text, '|'))) from public.store_quantity_offers(st.code) q) as quantity,
         (select jsonb_build_object('n', count(*), 'h', md5(string_agg(o::text, '|'))) from public.store_offer_state(st.code) o) as offers,
         (select jsonb_build_object('n', count(*), 'h', md5(string_agg(d::text, '|'))) from public.store_daily_live(st.code) d) as day
    from public.stores st;

-- No basket is "every product", also when the setting is there and empty.
create or replace function public.order_scope(p_store text) returns uuid[] language sql stable set search_path = '' as $$
  select case when current_setting('yawmiyati.order_store', true) = p_store then nullif(current_setting('yawmiyati.order_scope', true), '')::uuid[] end $$;

-- Opens the store's parts for the question that is being answered; false when somebody has opened them already (an order, a rebuild, an
-- outer question): then nothing is touched and nothing may be closed. STABLE on purpose: it reads the same moment as whoever asks.
create function public.store_parts_open(p_store text, p_offers boolean default false) returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if p_store is null or public.snapshot_building(p_store) or coalesce(current_setting('yawmiyati.order_store', true), '') <> '' then return false; end if;
  perform set_config('yawmiyati.order_scope', '', true), set_config('yawmiyati.order_state', '', true), set_config('yawmiyati.order_costs', '', true),
          set_config('yawmiyati.order_offers', '', true), set_config('yawmiyati.order_daily', '', true);
  perform set_config('yawmiyati.order_state', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.store_listing_family_rows_compute(p_store) x)::text, true);
  perform set_config('yawmiyati.order_store', p_store, true);
  perform set_config('yawmiyati.order_costs', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.store_listing_costs_compute(p_store) x)::text, true);
  if p_offers then
    perform set_config('yawmiyati.order_offers', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from public.store_offer_state_compute(p_store) x)::text, true);
  end if;
  return true;
end $$;
create function public.store_parts_close() returns void language plpgsql stable security definer set search_path = '' as $$
begin
  perform set_config('yawmiyati.order_store', '', true), set_config('yawmiyati.order_scope', '', true), set_config('yawmiyati.order_state', '', true),
          set_config('yawmiyati.order_costs', '', true), set_config('yawmiyati.order_offers', '', true), set_config('yawmiyati.order_daily', '', true);
end $$;
revoke all on function public.store_parts_open(text, boolean), public.store_parts_close() from public, anon, authenticated;

create or replace function public.store_quantity_offers(p_store text)
 returns table(listing_id uuid, quantity integer, price_minor bigint, sku text) language plpgsql stable security definer set search_path = '' as $$
declare v_mine boolean;
begin
  if public.snapshot_building(p_store) then
    return query select w.listing_id, w.quantity, w.price_minor, w.sku from public.snapshot_work_quantity w where w.store_code = p_store;
  else
    v_mine := public.store_parts_open(p_store, true);
    return query select * from public.store_quantity_offers_compute(p_store);
    if v_mine then perform public.store_parts_close(); end if;
  end if;
end $$;

-- One offer list, one day of offers and one list for the offers' proposals ask for costs and packs two to five times each: they open the parts too.
create or replace function public.store_offer_state(p_store text)
 returns table(id uuid, kind text, status text, listing_id uuid, quantity integer, price_minor bigint, slug text, title text, items jsonb, profit_minor bigint, profit_if_split_minor bigint, separate_minor bigint, problem text, detail text, profit_full_minor bigint, profit_taager_minor bigint, starts_at timestamptz, ends_at timestamptz, meta jsonb)
 language plpgsql stable security definer set search_path = '' as $$
declare v_mine boolean;
begin
  if public.snapshot_building(p_store) then
    return query select w.id, w.kind, w.status, w.listing_id, w.quantity, w.price_minor, w.slug, w.title, w.items, w.profit_minor, w.profit_if_split_minor, w.separate_minor, w.problem, w.detail, w.profit_full_minor, w.profit_taager_minor, w.starts_at, w.ends_at, w.meta from public.snapshot_work_offers w where w.store_code = p_store order by w.n;
  elsif public.order_part(p_store, 'offers') is not null then
    return query select w.id, w.kind, w.status, w.listing_id, w.quantity, w.price_minor, w.slug, w.title, w.items, w.profit_minor, w.profit_if_split_minor, w.separate_minor, w.problem, w.detail, w.profit_full_minor, w.profit_taager_minor, w.starts_at, w.ends_at, w.meta
                   from jsonb_populate_recordset(null::public.snapshot_work_offers, public.order_part(p_store, 'offers')) w;
  else
    v_mine := public.store_parts_open(p_store);
    return query select * from public.store_offer_state_compute(p_store);
    if v_mine then perform public.store_parts_close(); end if;
  end if;
end $$;

alter function public.store_daily_offer_state(text, date, date) rename to store_daily_offer_state_compute;
create function public.store_daily_offer_state(p_store text, p_from date, p_to date)
 returns table(id uuid, offer_day date, kind text, status text, listing_id uuid, quantity integer, price_minor bigint, "position" integer, slug text, title text, category text, image text, regular_minor bigint, profit_minor bigint, profit_full_minor bigint, profit_taager_minor bigint, required_minor bigint, was_price_minor bigint, starts_at timestamptz, ends_at timestamptz, problem text, meta jsonb, decided_via text)
 language plpgsql stable security definer set search_path = '' as $$
declare v_mine boolean := false;
begin
  -- A day with no offer has nothing to work out.
  if exists (select 1 from public.store_daily_offers o where o.store_code = p_store and o.offer_day between p_from and p_to) then v_mine := public.store_parts_open(p_store); end if;
  return query select * from public.store_daily_offer_state_compute(p_store, p_from, p_to);
  if v_mine then perform public.store_parts_close(); end if;
end $$;
revoke all on function public.store_daily_offer_state(text, date, date) from public, anon, authenticated;

alter function public.brain_offer_inputs_core(text) rename to brain_offer_inputs_compute;
create function public.brain_offer_inputs_core(p_store text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_mine boolean := public.store_parts_open(p_store); v jsonb;
begin
  v := public.brain_offer_inputs_compute(p_store);
  if v_mine then perform public.store_parts_close(); end if;
  return v;
end $$;
revoke all on function public.brain_offer_inputs_core(text) from public, anon, authenticated;
grant execute on function public.brain_offer_inputs_core(text) to service_role;

-- Each piece of text is {as it was, how often it must be there, as it becomes}; a function that reads otherwise than expected stops the migration.
create function pg_temp.swap(p_function regprocedure, p_pieces text[]) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_function); w text[]; n integer;
begin
  foreach w slice 1 in array p_pieces loop
    n := (length(d) - length(replace(d, w[1], ''))) / length(w[1]);
    if n <> w[2]::integer then raise exception '%: "%" found % times, not %', p_function, left(w[1], 60), n, w[2]; end if;
    d := replace(d, w[1], w[3]);
  end loop;
  execute d;
end $$;

-- Is there a kept part? Asked without opening it.
create function public.order_part_kept(p_store text, p_part text) returns boolean language sql stable set search_path = '' as $$
  select coalesce(current_setting('yawmiyati.order_store', true) = p_store and current_setting('yawmiyati.order_' || p_part, true) <> '', false) $$;
revoke all on function public.order_part_kept(text, text) from public, anon, authenticated;
select pg_temp.swap(x.fn::regprocedure, array[[format('public.order_part(p_store, %L) is not null', x.part), '1', format('public.order_part_kept(p_store, %L)', x.part)]])
  from (values ('public.store_listing_family_rows(text)', 'state'), ('public.store_listing_costs(text)', 'costs'), ('public.store_offer_state(text)', 'offers'), ('public.store_daily_live(text)', 'daily')) x(fn, part);

-- The questions of the night that are answered together (store_read_once) never ask for "new" and "in demand" (store_listing_perks): not worked out for them any more.
select pg_temp.swap('public.store_read_once(text, text[])', array[[$a$  insert into public.snapshot_work_perks select p_store, x.* from public.store_listing_perks_compute(p_store) x;
$a$, '1', '']]);

-- The daily offers asked for every product through the pieces of every set. The pieces are now opened once, in the same order; the costs and
-- the offers they ask for are kept while they work.
select pg_temp.swap('public.brain_daily_offer_inputs_day(text, date)', array[
  [$a$  v as (select * from public.taager_stock_velocity(p_store))
$a$, '1', $a$  sets as materialized (select row_number() over () as n, s.price_minor, s.separate_minor, s.items from st s where s.kind = 'bundle'),
  in_set as materialized (
    select w.piece, jsonb_agg(jsonb_build_object('price_minor', w.price_minor, 'separate_minor', w.separate_minor, 'quantity', w.quantity) order by w.n) as sets
      from (select distinct on (s.n, i.value->>'listing_id') s.n, s.price_minor, s.separate_minor, (i.value->>'listing_id')::uuid as piece, greatest((i.value->>'quantity')::integer, 1) as quantity
              from sets s, jsonb_array_elements(s.items) with ordinality i(value, at) order by s.n, i.value->>'listing_id', i.at) w
     group by w.piece),
  v as (select * from public.taager_stock_velocity(p_store))
$a$],
  [$a$'in_sets', coalesce((select jsonb_agg(jsonb_build_object('price_minor', s.price_minor, 'separate_minor', s.separate_minor,
                                'quantity', (select greatest((i.value->>'quantity')::integer, 1) from jsonb_array_elements(s.items) i where (i.value->>'listing_id')::uuid = c.listing_id limit 1)))
                               from st s where s.kind = 'bundle' and exists (select 1 from jsonb_array_elements(s.items) i where (i.value->>'listing_id')::uuid = c.listing_id)), '[]'::jsonb)$a$, '1',
   $a$'in_sets', coalesce(si.sets, '[]'::jsonb)$a$],
  [$a$left join v on v.sku = c.sku where$a$, '1', $a$left join v on v.sku = c.sku left join in_set si on si.piece = c.listing_id where$a$]]);

-- Look-alikes: every rule below asks for the same first picture or the same section, so only such pairs are compared word by word.
select pg_temp.swap('public.store_twin_candidates(text)', array[
  [$a$on x.listing_id < y.listing_id and x.head <> y.head
$a$, '1', $a$on x.listing_id < y.listing_id and x.head <> y.head and (x.pic = y.pic or x.category = y.category)
$a$]]);
alter function public.brain_daily_offer_inputs_day(text, date) rename to brain_daily_offer_inputs_day_compute;
create function public.brain_daily_offer_inputs_day(p_store text, p_day date) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_mine boolean := public.store_parts_open(p_store, true); v jsonb;
begin
  v := public.brain_daily_offer_inputs_day_compute(p_store, p_day);
  if v_mine then perform public.store_parts_close(); end if;
  return v;
end $$;
revoke all on function public.brain_daily_offer_inputs_day(text, date) from public, anon, authenticated;
grant execute on function public.brain_daily_offer_inputs_day(text, date) to service_role;

drop function pg_temp.swap(regprocedure, text[]);

-- Two small sums are asked 80,000 times in one reading of Saudi Arabia: an amount in the smallest coin, and what a sale leaves. Word for word as
-- they were; without a search path of their own the database works them out in place (a quarter less time for every reading). They name nothing
-- but built-in functions, and every function that asks them has its own fixed search path.
alter function public.taager_minor(jsonb, smallint) reset search_path;
alter function public.store_profit(bigint, bigint, bigint, integer) reset search_path;

do $$
declare b record; v jsonb;
begin
  for b in select * from offers_before order by code loop
    select jsonb_build_object('n', count(*), 'h', md5(string_agg(q::text, '|'))) into v from public.store_quantity_offers(b.code) q;
    if v is distinct from b.quantity then raise exception 'NOT APPLIED: the quantity prices of % differ (% rows before, % after)', b.code, b.quantity->>'n', v->>'n'; end if;
    select jsonb_build_object('n', count(*), 'h', md5(string_agg(o::text, '|'))) into v from public.store_offer_state(b.code) o;
    if v is distinct from b.offers then raise exception 'NOT APPLIED: the offers of % differ (% rows before, % after)', b.code, b.offers->>'n', v->>'n'; end if;
    select jsonb_build_object('n', count(*), 'h', md5(string_agg(d::text, '|'))) into v from public.store_daily_live(b.code) d;
    if v is distinct from b.day then raise exception 'NOT APPLIED: the daily offers of % differ (% rows before, % after)', b.code, b.day->>'n', v->>'n'; end if;
    raise notice '%: % quantity prices, % offers, % daily offers, all equal', b.code, b.quantity->>'n', b.offers->>'n', b.day->>'n';
  end loop;
end $$;
