-- Session 9, part 2 (7 Dec 2026). Owner's decisions:
--  1. No product in any store earns under US$3 per delivered order (Saudi keeps US$5).
--  2. A price that becomes delivery-included takes that product's day offers off by itself.
--  3. The price audit judges the day offers a shopper can see, not ones the store already hides.
--  4. Two products that are one product in two colours can be made one card by hand.

-- 1. The floor, in each store's own money (US$3 x per_usd, in minor units). The pricing code's default is US$3 too.
update public.store_commerce_facts f
   set margin_floor_minor = round(3 * f.per_usd * power(10, s.minor_digits))::bigint
  from public.stores s
 where s.code = f.store_code and f.store_code in ('ae', 'om', 'eg', 'iq')
   and f.margin_floor_minor < round(3 * f.per_usd * power(10, s.minor_digits))::bigint;

-- 2. On 6 Dec the daily run approved "free delivery today" for products one second before the same run made their
--    price delivery-included. The store hid those offers (store_daily_offer_state: delivery_is_included_in_its_price)
--    but they stayed approved: they blocked the product from a real offer for 7 days and were counted by the audit.
create or replace function public.store_offers_included_clears_daily() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.kind = 'delivery_included' and new.status = 'approved' and new.listing_id is not null
     and (tg_op = 'INSERT' or old.status is distinct from 'approved') then
    update public.store_daily_offers d
       set status = 'rejected', decided_at = now(), decided_via = 'rules',
           meta = coalesce(d.meta, '{}'::jsonb) || jsonb_build_object('rejected_reason', 'delivery is now included in the product''s price')
     where d.store_code = new.store_code and d.listing_id = new.listing_id
       and d.offer_day >= public.store_day(new.store_code) and d.status in ('approved', 'proposed');
  end if;
  return null;
end $$;
drop trigger if exists store_offers_included_clears_daily on public.store_offers;
create trigger store_offers_included_clears_daily after insert or update of status on public.store_offers
  for each row execute function public.store_offers_included_clears_daily();

-- 3. The audit's day offers: only those live for the shopper (no problem in store_daily_offer_state).
do $$
declare f regprocedure := 'public.price_audit_input_core(text)'::regprocedure; d text;
  old_line constant text := 'where o.store_code = p_store and o.status = ''approved'' and o.offer_day >= public.store_day(p_store)';
  new_line constant text := 'where o.store_code = p_store and o.status = ''approved'' and o.offer_day >= public.store_day(p_store) and w.id is not null and w.problem is null';
begin
  d := pg_get_functiondef(f);
  if position(new_line in d) > 0 then return; end if;
  if (length(d) - length(replace(d, old_line, ''))) / length(old_line) <> 1 then raise exception 's9: price_audit_input_core anchor not found once'; end if;
  execute replace(d, old_line, new_line);
end $$;

-- 4. Colour twins set by hand. Taager usually names a colour in the SKU's ending (…BLACK / …WHITE: store_colour_rows);
--    some colour pairs have unrelated SKUs (UAE nano sprayers 04NA0002 / 04NA0006). A row here puts a listing in a
--    colour group by name. The title must still name the colour, as for the automatic groups.
create table if not exists public.store_colour_groups (
  store_code text not null references public.stores(code),
  listing_id uuid not null,
  stem text not null check (length(btrim(stem)) > 0),
  colour text not null check (colour in ('white','black','red','blue','pink','grey','beige','brown','green','gold','silver','purple','navy')),
  created_at timestamptz not null default now(),
  primary key (store_code, listing_id)
);
alter table public.store_colour_groups enable row level security;
revoke all on public.store_colour_groups from public, anon, authenticated;

create or replace function public.store_colour_rows(p_store text)
returns table(head_listing_id uuid, listing_id uuid, slug text, colour text, price_minor bigint)
language sql stable security definer set search_path = '' as $$
  with ls as materialized (select st.listing_id, st.slug, st.price_minor, st.sku, st.title from public.brain_listing_state(p_store) st where st.hidden_reason is null),
  s as materialized (
    select ls.listing_id, ls.slug, ls.price_minor, m[1] as stem, case lower(m[2]) when 'gray' then 'grey' else lower(m[2]) end as colour
      from ls cross join lateral regexp_match(ls.sku, '^(.+?)(WHITE|BLACK|RED|BLUE|PINK|GREY|GRAY|BEIGE|BROWN|GREEN|GOLD|SILVER|PURPLE|NAVY)$') m
     where m is not null
       and not exists (select 1 from public.store_colour_groups g where (g.store_code, g.listing_id) = (p_store, ls.listing_id))
       and public.colour_in_title(case lower(m[2]) when 'gray' then 'grey' else lower(m[2]) end, ls.title)
    union all
    select ls.listing_id, ls.slug, ls.price_minor, 'by hand: ' || g.stem, g.colour
      from ls join public.store_colour_groups g on (g.store_code, g.listing_id) = (p_store, ls.listing_id)
     where public.colour_in_title(g.colour, ls.title)),
  g as (select s.stem from s group by s.stem having count(*) >= 2 and count(distinct s.colour) = count(*))
  select first_value(s.listing_id) over (partition by s.stem order by s.price_minor, s.slug), s.listing_id, s.slug, s.colour, s.price_minor
    from s join g on g.stem = s.stem
$$;
