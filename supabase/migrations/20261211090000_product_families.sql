-- One product, one card (owner, 4 Dec 2026: "why do we have 2 listings for this?" — Afghan hair cream 109 SAR and
-- "Afghan hair cream, 3 jars" 179 SAR were two separate products on the Saudi store).
--
-- Taager sells some products as their own pack SKU: a bundle whose only item is N pieces of another SKU
-- (SA04050400AFGH003 = 3 x SA04030400AFGH00). The brain priced and published both, so the shopper saw the same thing
-- twice. From now on every live listing belongs to a FAMILY keyed by the SKU it is made of (its own SKU, or the one
-- SKU inside a pack). Per family one listing is the card — the one with the fewest pieces — and every other member
-- whose piece count is a whole multiple of it is folded into that card:
--   * it is hidden everywhere (hidden reason 'in_family', so it leaves the catalogue, search, sections, offers,
--     sitemap and its own page), but it keeps its own price, re-priced by the daily loop like any product;
--   * its price shows on the card as "N for X" (store_quantity_offers), but only while it is cheaper than N singles;
--   * an order for N pieces ships Taager's pack SKU (order_catalog carries the SKU; price-order.ts swaps it in).
-- The same rule hides a second listing of the very same SKU (a family member with the same piece count).
-- A pack priced with delivery inside its price is NOT folded (its price only makes sense with free delivery): it stays
-- its own product and the store check reports the pair as 'duplicate_on_store' so it is seen.
-- Deals: a standing "N for X" on the card that is dearer per piece than a folded pack of N or fewer is refused
-- ('dearer_per_piece_than_pack'); what the shopper sees never lists a deal dearer per piece than a smaller one.
-- Sets: a set whose every piece is on the store must cost less than buying those pieces ('set_dearer_than_its_pieces').

-- 1. The current rules become the base; the public name adds the family rule on top.
alter function public.brain_listing_state(text) rename to brain_listing_state_base;

create or replace function public.store_listing_family_rows(p_store text)
returns table(listing_id uuid, slug text, title text, description text, price_minor bigint, currency text, category text,
              image text, sku text, hidden_reason text, base_sku text, units integer, head_listing_id uuid, family_quantity integer)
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
  h as (select distinct on (m.base_sku) m.base_sku, m.listing_id as head, m.units as head_units
          from m order by m.base_sku, m.dlv, m.units, m.price_minor, m.listing_id),
  f as (select m.listing_id, m.base_sku, m.units, h.head, m.units / h.head_units as qty
          from m join h on h.base_sku = m.base_sku
         where m.listing_id <> h.head and not m.dlv and m.units % h.head_units = 0)
  select s.listing_id, s.slug, s.title, s.description, s.price_minor, s.currency, s.category, s.image, s.sku,
         case when s.hidden_reason is null and f.listing_id is not null then 'in_family' else s.hidden_reason end,
         coalesce(f.base_sku, m.base_sku), coalesce(f.units, m.units), f.head, f.qty
    from s
    left join m on m.listing_id = s.listing_id
    left join f on f.listing_id = s.listing_id
$$;
revoke all on function public.store_listing_family_rows(text) from public, anon, authenticated;

create or replace function public.brain_listing_state(p_store text)
returns table(listing_id uuid, slug text, title text, description text, price_minor bigint, currency text, category text, image text, sku text, hidden_reason text)
language sql stable security definer set search_path = '' as $$
  select r.listing_id, r.slug, r.title, r.description, r.price_minor, r.currency, r.category, r.image, r.sku, r.hidden_reason
    from public.store_listing_family_rows(p_store) r
$$;
revoke all on function public.brain_listing_state(text) from public, anon, authenticated;

-- 2. Folded packs, as options of their card: N pieces for the pack's own price, shipped as the pack's SKU.
create or replace function public.store_listing_families(p_store text)
returns table(head_listing_id uuid, listing_id uuid, quantity integer, sku text, price_minor bigint)
language sql stable security definer set search_path = '' as $$
  select r.head_listing_id, r.listing_id, r.family_quantity, r.sku, r.price_minor
    from public.store_listing_family_rows(p_store) r
   where r.hidden_reason = 'in_family' and r.family_quantity >= 2
$$;
revoke all on function public.store_listing_families(text) from public, anon, authenticated;

-- 3. What the card offers for several pieces: approved deals, today's deals and folded packs; the cheapest per count
--    (a pack wins a tie: Taager's pack costs us less), and never one dearer per piece than a smaller option.
drop function public.store_quantity_offers(text);
create function public.store_quantity_offers(p_store text)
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
$$;
revoke all on function public.store_quantity_offers(text) from public, anon, authenticated;

-- 4. Orders: each option carries the SKU that ships (null = N of the product's own SKU).
create or replace function public.order_catalog(p_store text, p_listing_ids uuid[])
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'listing_id', c.listing_id, 'slug', c.slug, 'sku', b.sku, 'list_price_minor', c.price_minor::bigint,
    'sale_price_minor', case when k.sale_price_minor is not null and k.sale_price_minor < c.price_minor::bigint and k.sale_ends_at > now() then k.sale_price_minor end,
    'free_delivery', coalesce(k.free_delivery, false), 'delivery_included', coalesce(k.delivery_included, false),
    'quantity_offers', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('quantity', o.quantity, 'price_minor', o.price_minor, 'free_delivery', o.free_delivery, 'sku', o.sku)) order by o.quantity)
        from public.store_quantity_offers(p_store) o where o.listing_id = c.listing_id), '[]'::jsonb))), '[]'::jsonb)
  from public.current_catalog_release(p_store) c
  join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, c.listing_id)
  left join public.store_listing_perks(p_store) k on k.listing_id = c.listing_id
  where c.listing_id = any(p_listing_ids)
$$;
revoke all on function public.order_catalog(text, uuid[]) from public, anon, authenticated;
grant execute on function public.order_catalog(text, uuid[]) to service_role;

-- 5. Patches to existing functions (text replacements that must each apply exactly once).
do $$
declare s text; n text;
begin
  -- 5a. Standing deals: refused when a folded pack gives the same pieces cheaper per piece.
  s := pg_get_functiondef('public.store_offer_state(text)'::regprocedure);
  n := replace(s, '  c as (select * from public.store_listing_costs(p_store)),',
    '  c as (select * from public.store_listing_costs(p_store)),' || chr(10) ||
    '  pk as materialized (select * from public.store_listing_families(p_store)),');
  n := replace(n, 'then ''dearer_per_piece_than_smaller_deal''',
    'then ''dearer_per_piece_than_smaller_deal''' || chr(10) ||
    '                  when exists (select 1 from pk where pk.head_listing_id = q0.listing_id and pk.quantity <= q0.quantity' || chr(10) ||
    '                                  and pk.price_minor < pk.quantity * q0.unit_price' || chr(10) ||
    '                                  and q0.price_minor * pk.quantity > pk.price_minor * q0.quantity) then ''dearer_per_piece_than_pack''');
  if n = s or (length(n) - length(s)) < 300 then raise exception 'store_offer_state patch did not apply'; end if;
  execute n;

  -- 5b. The catalogue's "offer" tag: any option for several pieces (deals, today's deals, folded packs).
  foreach s in array array[pg_get_functiondef('public.public_catalog_live(text)'::regprocedure),
                           pg_get_functiondef('public.public_catalog_live_page(text,integer,integer)'::regprocedure)] loop
    n := replace(s, 'select distinct o.listing_id from public.store_offer_state(p_store) o where o.kind=''quantity'' and o.status=''approved'' and o.problem is null',
                    'select distinct o.listing_id from public.store_quantity_offers(p_store) o');
    if n = s then raise exception 'catalogue offer tag patch did not apply'; end if;
    execute n;
  end loop;

  -- 5c. Store check: a folded pack is not a problem; two cards for one product, and a set dearer than its pieces, are.
  s := pg_get_functiondef('public.store_check_core(text)'::regprocedure);
  n := replace(s, 'case when p.hidden_reason is not null then ''hidden_'' || p.hidden_reason end,',
    'case when p.hidden_reason is not null and p.hidden_reason <> ''in_family'' then ''hidden_'' || p.hidden_reason end,' || chr(10) ||
    '      case when p.hidden_reason is null and exists (select 1 from fam a join fam o on o.base_sku = a.base_sku and o.listing_id <> a.listing_id and o.hidden_reason is null' || chr(10) ||
    '                                                    where a.listing_id = p.listing_id) then ''duplicate_on_store'' end,' || chr(10) ||
    '      case when p.hidden_reason is null and exists (select 1 from setp where setp.listing_id = p.listing_id and setp.all_live and p.price_minor >= setp.pieces_minor) then ''set_dearer_than_its_pieces'' end,');
  n := replace(n, '  issues as (',
    '  fam as materialized (select * from public.store_listing_family_rows(p_store)),' || chr(10) ||
    '  setp as materialized (' || chr(10) ||
    '    select k.listing_id, bool_and(v.listing_id is not null) as all_live, sum(v.price_minor * greatest((i->>''quantity'')::integer, 1)) as pieces_minor' || chr(10) ||
    '      from fam k join public.taager_catalog t on (t.market, t.sku) = (p_store, k.sku)' || chr(10) ||
    '      cross join lateral jsonb_array_elements(case when jsonb_typeof(t.detail->''variant''->''bundleItems'') = ''array'' then t.detail->''variant''->''bundleItems'' else ''[]''::jsonb end) i' || chr(10) ||
    '      left join fam v on v.sku = i->>''sku'' and v.hidden_reason is null' || chr(10) ||
    '     where k.hidden_reason is null and coalesce(i->>''quantity'', ''1'') ~ ''^[0-9]{1,3}$''' || chr(10) ||
    '     group by k.listing_id having count(*) >= 2),' || chr(10) ||
    '  issues as (');
  if n = s or (length(n) - length(s)) < 900 then raise exception 'store_check_core patch did not apply'; end if;
  execute n;
end $$;

-- 6. The offer proposer learns the folded packs, so it never proposes a deal the pack already beats.
create or replace function public.brain_offer_inputs_core(p_store text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  return jsonb_build_object(
    'facts', (select to_jsonb(f) - 'store_code' from public.store_commerce_facts f where f.store_code = p_store),
    'listings', coalesce((with pk as materialized (select * from public.store_listing_families(p_store))
      select jsonb_agg(jsonb_build_object('listing_id', c.listing_id, 'slug', c.slug, 'title', c.title, 'category', c.category,
        'price_minor', c.price_minor, 'cost_minor', c.cost_minor, 'floor_minor', c.floor_minor, 'image', c.image, 'is_bundle', c.is_bundle,
        'rank', c.rank, 'quantity_offers', c.quantity_offers, 'tiers', c.tiers, 'addon_cost_minor', (c.addon->>'cost_minor')::bigint,
        'sale', c.sale, 'positioning', c.positioning,
        'priced_with_delivery', coalesce((c.pricing->>'delivery_included')::boolean, false),
        'band_exception', c.pricing->'band_exception'->>'reason',
        'packs', coalesce((select jsonb_agg(jsonb_build_object('quantity', p.quantity, 'price_minor', p.price_minor) order by p.quantity)
                             from pk p where p.head_listing_id = c.listing_id and p.price_minor < p.quantity * c.price_minor), '[]'::jsonb)) order by c.rank)
      from (select x.*, row_number() over (order by (x.score is null), x.score desc, x.slug) as rank,
                   coalesce(b.pricing, a.decision) as pricing
            from public.store_listing_costs(p_store) x
            join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, x.listing_id)
            left join public.brain_product_analysis a
              on (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, p_store, b.taager_product_id, b.taager_variant_id)
            where x.visible and x.cost_minor is not null) c), '[]'::jsonb));
end $$;
