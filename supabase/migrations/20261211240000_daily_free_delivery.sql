-- 5 Dec 2026: Sunday's Saudi daily offers came out at 2 (the home section needs 4). Our prices sit on average 7.6% above
-- Taager's minimum price, and a daily offer must save at least 15% without going under it: a one-day price cut fits 1
-- product of 104. A new kind fills the day honestly: free delivery for the day (kind 'free_delivery'). The product keeps its
-- usual price; the usual price of the offer is that price plus the market's delivery fee (what she pays on any other day);
-- the same 15% saving rule applies to that door total, and the profit is counted after we pay the delivery ourselves, so it
-- must still clear the market's floor and the band's minimum. Never under Taager's minimum: the price is not cut.
-- On the day, the product counts as delivery-included for orders, tiles and its page (store_listing_perks), exactly like a
-- product priced with delivery inside. The storefront (PR #366) shows it as «توصيل مجاني اليوم».

alter table public.store_daily_offers drop constraint if exists store_daily_offers_kind_check;
alter table public.store_daily_offers add constraint store_daily_offers_kind_check
  check (kind = any (array['taager_sale', 'quantity', 'markdown', 'free_delivery']));

-- The checks of every daily offer, with the new kind.
do $patch$
declare d text; n text;
  r text[][] := array[
    array[$a$f.margin_floor_minor as floor_profit, f.margin_min_bps as min_bps$a$,
          $a$f.margin_floor_minor as floor_profit, f.margin_min_bps as min_bps, f.delivery_fee_minor as fee$a$],
    array[$a$least(d0.quantity * d0.unit_now, coalesce(d0.standing_quantity, d0.quantity * d0.unit_now)) as regular,$a$,
          $a$case when d0.kind = 'free_delivery' then d0.unit_now + coalesce(d0.fee, 0)
                else least(d0.quantity * d0.unit_now, coalesce(d0.standing_quantity, d0.quantity * d0.unit_now)) end as regular,$a$],
    array[$a$d0.vat) - d0.undelivered as p_full,$a$,
          $a$d0.vat) - d0.undelivered - case when d0.kind = 'free_delivery' then coalesce(d0.fee, 0) else 0 end as p_full,$a$],
    array[$a$d0.vat) - d0.undelivered) as p_taager$a$,
          $a$d0.vat) - d0.undelivered) - case when d0.kind = 'free_delivery' then coalesce(d0.fee, 0) else 0 end as p_taager$a$],
    array[$a$case when d.price_since <= d.day_start - interval '1 day'$a$,
          $a$case when d.kind <> 'free_delivery' and d.price_since <= d.day_start - interval '1 day'$a$],
    array[$a$then 'delivery_is_included_in_its_price'$a$,
          $a$then 'delivery_is_included_in_its_price'
              when d.kind = 'free_delivery' and coalesce(d.fee, 0) <= 0 then 'no_delivery_fee'
              when d.kind = 'free_delivery' and d.price_minor <> d.unit_now then 'price_changed'$a$]];
  i int;
begin
  d := pg_get_functiondef('public.store_daily_offer_state(text,date,date)'::regprocedure);
  n := d;
  for i in 1 .. array_length(r, 1) loop
    if position(r[i][1] in n) = 0 then raise exception 'store_daily_offer_state patch % did not apply', i; end if;
    n := replace(n, r[i][1], r[i][2]);
  end loop;
  execute n;
end $patch$;

-- On its day the product is delivery-included for everything that reads the perks (orders, tiles, its page); its price
-- is not a sale price.
create or replace function public.store_listing_perks(p_store text)
returns table(listing_id uuid, sale_price_minor bigint, sale_ends_at timestamp with time zone, was_price_minor bigint, free_delivery boolean, delivery_included boolean, is_new boolean, trending boolean)
language sql stable security definer set search_path to '' as $function$
  with k as (select * from public.store_listing_perks_standing(p_store)),
  d as (select * from public.store_daily_live(p_store) x where x.quantity = 1 and x.kind <> 'free_delivery'),
  fd as (select x.listing_id from public.store_daily_live(p_store) x where x.kind = 'free_delivery'),
  rule as (select coalesce(nullif(o.meta->>'min_margin_bps', '')::integer, 10000) as min_bps
             from public.store_offer_state(p_store) o where o.kind = 'free_delivery' and o.status = 'approved' and o.problem is null limit 1)
  select k.listing_id,
         case when d.id is not null and d.price_minor < coalesce(k.sale_price_minor, d.price_minor + 1) then d.price_minor else k.sale_price_minor end,
         case when d.id is not null and d.price_minor < coalesce(k.sale_price_minor, d.price_minor + 1) then d.ends_at else k.sale_ends_at end,
         case when d.id is not null and d.price_minor < coalesce(k.sale_price_minor, d.price_minor + 1) then d.was_price_minor else k.was_price_minor end,
         -- At the day's price the product counts toward free delivery only if it still clears the rule's margin at that price.
         case when d.id is not null and d.price_minor < coalesce(k.sale_price_minor, d.price_minor + 1)
              then coalesce((select d.profit_minor * 10000 >= r.min_bps::bigint * d.price_minor from rule r), false) else k.free_delivery end,
         k.delivery_included or exists (select 1 from fd where fd.listing_id = k.listing_id),
         k.is_new, k.trending
  from k left join d on d.listing_id = k.listing_id
$function$;

-- What visitors read: the kind the storefront knows ("delivery" for a free-delivery day).
do $patch$
declare d text; n text;
begin
  d := pg_get_functiondef('public.public_daily_offers_live(text)'::regprocedure);
  n := replace(d, $a$case when l.kind = 'quantity' then 'quantity' else 'price' end$a$,
                  $a$case l.kind when 'quantity' then 'quantity' when 'free_delivery' then 'delivery' else 'price' end$a$);
  if n = d then raise exception 'public_daily_offers_live patch did not apply'; end if;
  execute n;
end $patch$;

-- The proposer reads the market's delivery fee.
do $patch$
declare f text; d text; n text;
begin
  foreach f in array array['public.brain_daily_offer_inputs(text)', 'public.brain_daily_offer_inputs_day(text,date)'] loop
    d := pg_get_functiondef(f::regprocedure);
    n := replace(d, $a$'time_zone', f.time_zone)$a$, $a$'time_zone', f.time_zone, 'delivery_fee_minor', f.delivery_fee_minor)$a$);
    if n = d then raise exception '% patch did not apply', f; end if;
    execute n;
  end loop;
end $patch$;
