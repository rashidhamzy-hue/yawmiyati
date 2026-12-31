-- Takes 20270128090000_offers_read_once.sql back: every function reads again as before it.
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

drop function public.brain_daily_offer_inputs_day(text, date);
alter function public.brain_daily_offer_inputs_day_compute(text, date) rename to brain_daily_offer_inputs_day;
drop function public.brain_offer_inputs_core(text);
alter function public.brain_offer_inputs_compute(text) rename to brain_offer_inputs_core;
drop function public.store_daily_offer_state(text, date, date);
alter function public.store_daily_offer_state_compute(text, date, date) rename to store_daily_offer_state;
select pg_temp.swap('public.brain_daily_offer_inputs_day(text, date)', array[
  [$a$  sets as materialized (select row_number() over () as n, s.price_minor, s.separate_minor, s.items from st s where s.kind = 'bundle'),
  in_set as materialized (
    select w.piece, jsonb_agg(jsonb_build_object('price_minor', w.price_minor, 'separate_minor', w.separate_minor, 'quantity', w.quantity) order by w.n) as sets
      from (select distinct on (s.n, i.value->>'listing_id') s.n, s.price_minor, s.separate_minor, (i.value->>'listing_id')::uuid as piece, greatest((i.value->>'quantity')::integer, 1) as quantity
              from sets s, jsonb_array_elements(s.items) with ordinality i(value, at) order by s.n, i.value->>'listing_id', i.at) w
     group by w.piece),
  v as (select * from public.taager_stock_velocity(p_store))
$a$, '1', $a$  v as (select * from public.taager_stock_velocity(p_store))
$a$],
  [$a$'in_sets', coalesce(si.sets, '[]'::jsonb)$a$, '1', $a$'in_sets', coalesce((select jsonb_agg(jsonb_build_object('price_minor', s.price_minor, 'separate_minor', s.separate_minor,
                                'quantity', (select greatest((i.value->>'quantity')::integer, 1) from jsonb_array_elements(s.items) i where (i.value->>'listing_id')::uuid = c.listing_id limit 1)))
                               from st s where s.kind = 'bundle' and exists (select 1 from jsonb_array_elements(s.items) i where (i.value->>'listing_id')::uuid = c.listing_id)), '[]'::jsonb)$a$],
  [$a$left join v on v.sku = c.sku left join in_set si on si.piece = c.listing_id where$a$, '1', $a$left join v on v.sku = c.sku where$a$]]);
select pg_temp.swap('public.store_twin_candidates(text)', array[
  [$a$on x.listing_id < y.listing_id and x.head <> y.head and (x.pic = y.pic or x.category = y.category)
$a$, '1', $a$on x.listing_id < y.listing_id and x.head <> y.head
$a$]]);
select pg_temp.swap('public.store_read_once(text, text[])', array[[$a$  insert into public.snapshot_work_daily select p_store, row_number() over (), x.* from public.store_daily_live_compute(p_store) x;
$a$, '1', $a$  insert into public.snapshot_work_daily select p_store, row_number() over (), x.* from public.store_daily_live_compute(p_store) x;
  insert into public.snapshot_work_perks select p_store, x.* from public.store_listing_perks_compute(p_store) x;
$a$]]);
select pg_temp.swap(x.fn::regprocedure, array[[format('public.order_part_kept(p_store, %L)', x.part), '1', format('public.order_part(p_store, %L) is not null', x.part)]])
  from (values ('public.store_listing_family_rows(text)', 'state'), ('public.store_listing_costs(text)', 'costs'), ('public.store_offer_state(text)', 'offers'), ('public.store_daily_live(text)', 'daily')) x(fn, part);
CREATE OR REPLACE FUNCTION public.store_quantity_offers(p_store text)
 RETURNS TABLE(listing_id uuid, quantity integer, price_minor bigint, sku text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if public.snapshot_building(p_store) then
    return query select w.listing_id, w.quantity, w.price_minor, w.sku from public.snapshot_work_quantity w where w.store_code = p_store;
  else
    return query select * from public.store_quantity_offers_compute(p_store);
  end if;
end $function$;
CREATE OR REPLACE FUNCTION public.store_offer_state(p_store text)
 RETURNS TABLE(id uuid, kind text, status text, listing_id uuid, quantity integer, price_minor bigint, slug text, title text, items jsonb, profit_minor bigint, profit_if_split_minor bigint, separate_minor bigint, problem text, detail text, profit_full_minor bigint, profit_taager_minor bigint, starts_at timestamp with time zone, ends_at timestamp with time zone, meta jsonb)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if public.snapshot_building(p_store) then
    return query select w.id, w.kind, w.status, w.listing_id, w.quantity, w.price_minor, w.slug, w.title, w.items, w.profit_minor, w.profit_if_split_minor, w.separate_minor, w.problem, w.detail, w.profit_full_minor, w.profit_taager_minor, w.starts_at, w.ends_at, w.meta from public.snapshot_work_offers w where w.store_code = p_store order by w.n;
  elsif public.order_part(p_store, 'offers') is not null then
    return query select w.id, w.kind, w.status, w.listing_id, w.quantity, w.price_minor, w.slug, w.title, w.items, w.profit_minor, w.profit_if_split_minor, w.separate_minor, w.problem, w.detail, w.profit_full_minor, w.profit_taager_minor, w.starts_at, w.ends_at, w.meta
                   from jsonb_populate_recordset(null::public.snapshot_work_offers, public.order_part(p_store, 'offers')) w;
  else
    return query select * from public.store_offer_state_compute(p_store);
  end if;
end $function$;
CREATE OR REPLACE FUNCTION public.order_scope(p_store text)
 RETURNS uuid[]
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select case when current_setting('yawmiyati.order_store', true) = p_store then current_setting('yawmiyati.order_scope', true)::uuid[] end $function$;
drop function public.order_part_kept(text, text);
drop function public.store_parts_open(text, boolean);
drop function public.store_parts_close();
drop function pg_temp.swap(regprocedure, text[]);
alter function public.taager_minor(jsonb, smallint) set search_path = '';
alter function public.store_profit(bigint, bigint, bigint, integer) set search_path = '';
