-- Product families, two corrections after the first live read (4 Dec 2026):
-- 1. The bracelet's 2-piece set was not folded: its single carries "delivery included", and the card was chosen
--    delivery-first, so the pack became the card and the single (1 piece) could not fold into it. The card is now
--    always the member with the fewest pieces. When the card's price includes delivery, a folded pack's option
--    price includes it too (pack price + the market's delivery fee): every option on that card is then compared,
--    and paid, on the same basis, and the pack's own profit is unchanged.
-- 2. "2 for 189" stood beside "3 for 179" on the Afghan cream: fewer pieces for more money. An option is never shown
--    when one for more pieces costs the same or less, and a standing deal like that is refused (same problem name,
--    dearer_per_piece_than_pack); the proposer skips it too.

drop function public.store_listing_families(text);
drop function public.store_listing_family_rows(text);
create function public.store_listing_family_rows(p_store text)
returns table(listing_id uuid, slug text, title text, description text, price_minor bigint, currency text, category text,
              image text, sku text, hidden_reason text, base_sku text, units integer, head_listing_id uuid, family_quantity integer, head_delivery_included boolean)
language sql stable security definer set search_path = '' as $$
  with s as materialized (select * from public.brain_listing_state_base(p_store)),
  m as (
    select s.listing_id, s.sku, s.price_minor,
           coalesce(bi.base, s.sku) as base_sku, coalesce(bi.q, 1) as units,
           exists (select 1 from public.store_offers o where o.store_code = p_store and o.listing_id = s.listing_id
                    and o.kind = 'delivery_included' and o.status = 'approved') as dlv
      from s
      left join public.taager_catalog t on (t.market, t.sku) = (p_store, s.sku)
      left join lateral (
        select nullif(t.detail->'variant'->'bundleItems'->0->>'sku', '') as base,
               (t.detail->'variant'->'bundleItems'->0->>'quantity')::integer as q
         where jsonb_typeof(t.detail->'variant'->'bundleItems') = 'array'
           and jsonb_array_length(case when jsonb_typeof(t.detail->'variant'->'bundleItems') = 'array' then t.detail->'variant'->'bundleItems' else '[]'::jsonb end) = 1
           and coalesce(t.detail->'variant'->'bundleItems'->0->>'quantity', '') ~ '^[0-9]{1,3}$'
           and (t.detail->'variant'->'bundleItems'->0->>'quantity')::integer >= 2) bi on bi.base is not null
     where s.hidden_reason is null and s.sku is not null
  ),
  h as (select distinct on (m.base_sku) m.base_sku, m.listing_id as head, m.units as head_units, m.dlv as head_dlv
          from m order by m.base_sku, m.units, m.price_minor, m.listing_id),
  f as (select m.listing_id, m.base_sku, m.units, h.head, m.units / h.head_units as qty, h.head_dlv
          from m join h on h.base_sku = m.base_sku
         where m.listing_id <> h.head and not m.dlv and m.units % h.head_units = 0)
  select s.listing_id, s.slug, s.title, s.description, s.price_minor, s.currency, s.category, s.image, s.sku,
         case when s.hidden_reason is null and f.listing_id is not null then 'in_family' else s.hidden_reason end,
         coalesce(f.base_sku, m.base_sku), coalesce(f.units, m.units), f.head, f.qty, f.head_dlv
    from s
    left join m on m.listing_id = s.listing_id
    left join f on f.listing_id = s.listing_id
$$;
revoke all on function public.store_listing_family_rows(text) from public, anon, authenticated;

create function public.store_listing_families(p_store text)
returns table(head_listing_id uuid, listing_id uuid, quantity integer, sku text, price_minor bigint)
language sql stable security definer set search_path = '' as $$
  select r.head_listing_id, r.listing_id, r.family_quantity, r.sku,
         r.price_minor + case when r.head_delivery_included then coalesce(f.delivery_fee_minor, 0) else 0 end
    from public.store_listing_family_rows(p_store) r
    left join public.store_commerce_facts f on f.store_code = p_store
   where r.hidden_reason = 'in_family' and r.family_quantity >= 2
$$;
revoke all on function public.store_listing_families(text) from public, anon, authenticated;

create or replace function public.store_quantity_offers(p_store text)
returns table(listing_id uuid, quantity integer, price_minor bigint, free_delivery boolean, sku text)
language sql stable security definer set search_path = '' as $$
  with x as (
    select o.listing_id, o.quantity, o.price_minor, o.free_delivery_eligible as free_delivery, null::text as sku
      from public.store_offer_state(p_store) o where o.kind = 'quantity' and o.status = 'approved' and o.problem is null
    union all
    select d.listing_id, d.quantity, d.price_minor, false, null::text from public.store_daily_live(p_store) d where d.quantity > 1
    union all
    select p.head_listing_id, p.quantity, p.price_minor, false, p.sku
      from public.store_listing_families(p_store) p
      join public.brain_listings h on (h.store_code, h.listing_id) = (p_store, p.head_listing_id)
     where p.price_minor < p.quantity * h.price_minor
  ),
  d as materialized (select distinct on (x.listing_id, x.quantity) x.* from x order by x.listing_id, x.quantity, x.price_minor, (x.sku is null))
  select d.listing_id, d.quantity, d.price_minor, d.free_delivery, d.sku from d
   where not exists (select 1 from d s where s.listing_id = d.listing_id and s.quantity < d.quantity
                       and d.price_minor * s.quantity > s.price_minor * d.quantity)
     and not exists (select 1 from d s where s.listing_id = d.listing_id and s.quantity > d.quantity and s.price_minor <= d.price_minor)
$$;

do $$
declare s text := pg_get_functiondef('public.store_offer_state(text)'::regprocedure); n text;
begin
  n := replace(s, '                                  and q0.price_minor * pk.quantity > pk.price_minor * q0.quantity) then ''dearer_per_piece_than_pack''',
    '                                  and ((pk.quantity <= q0.quantity and q0.price_minor * pk.quantity > pk.price_minor * q0.quantity)' || chr(10) ||
    '                                       or (pk.quantity > q0.quantity and pk.price_minor <= q0.price_minor))) then ''dearer_per_piece_than_pack''');
  n := replace(n, 'when exists (select 1 from pk where pk.head_listing_id = q0.listing_id and pk.quantity <= q0.quantity',
                  'when exists (select 1 from pk where pk.head_listing_id = q0.listing_id');
  if n = s or position('pk.price_minor <= q0.price_minor' in n) = 0 then raise exception 'store_offer_state patch did not apply'; end if;
  execute n;
end $$;
