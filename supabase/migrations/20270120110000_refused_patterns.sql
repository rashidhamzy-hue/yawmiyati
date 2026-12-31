-- Learning without people (owner, 31 Dec 2026; docs/handoff/CUSTOMER-DATA.md): what refused parcels have in common, by area, by section and by
-- source. Figures only: no order number, no phone code, no customer. A group is shown only when it holds at least ten orders that reached the
-- door (delivered, refused or returned): a smaller group could point at one household, so it is not shown at all, not even as a count.
-- "Area" is the region the order form asks for; the city is only inside the sealed record and is never read here.
-- Read-only, for the signed-in owner of the store. Undo: docs/handoff/undo/refused-patterns-undo.sql.
create function public.owner_refused_patterns(p_store text, p_days integer default 90) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c_least constant integer := 10; v jsonb;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_days is null or p_days not between 7 and 365 then raise exception 'invalid_period' using errcode = '22023'; end if;
  with o as (
    select o.order_number, o.items, nullif(o.region, '') as region, t.status,
           coalesce(nullif(lower(o.source->>'source'), ''), 'direct') || case when coalesce(o.source->>'paid_click', '') <> '' or o.source->>'medium' ~* '(cpc|paid|ads?$)' then ' (ad)' else '' end as source
      from public.store_orders o join public.order_tracking t on (t.store_code, t.woo_order_id) = (o.store_code, o.connector_order_id)
     where o.store_code = p_store and o.status = 'sent' and o.created_at >= now() - make_interval(days => p_days) and t.status in ('delivered', 'refused', 'returned')
  ), k as (
    select 'area' as kind, o.region as key, o.status from o where o.region is not null
    union all select 'source', o.source, o.status from o
    union all select 'section', x.section, o.status from o cross join lateral (
      select distinct l.category as section from jsonb_array_elements(o.items) i join public.country_listings c on c.store_code = p_store and c.slug = i->>'slug'
        join public.brain_listings l on l.store_code = p_store and l.listing_id = c.id where l.category is not null) x
  ), g as (
    select k.kind, k.key, count(*) as door, count(*) filter (where k.status = 'refused') as refused from k group by 1, 2
  )
  select jsonb_build_object('store', p_store, 'days', p_days, 'least', c_least,
    'door', (select count(*) from o), 'refused', (select count(*) from o where o.status = 'refused'),
    -- The whole store is a group too: under ten orders nothing is said at all.
    'enough', (select count(*) from o) >= c_least,
    'groups', coalesce((select jsonb_agg(jsonb_build_object('kind', g.kind, 'key', g.key, 'door', g.door, 'refused', g.refused, 'refused_share', round(100.0 * g.refused / g.door),
                 'surely_above', public.order_refusal_low(g.refused, g.door)) order by array_position(array['area', 'section', 'source'], g.kind), g.refused::numeric / g.door desc, g.door desc, g.key)
               from g where g.door >= c_least and (select count(*) from o) >= c_least), '[]'::jsonb),
    'hidden_groups', (select count(*) from g where g.door < c_least)) into v;
  if not (v->>'enough')::boolean then v := v || jsonb_build_object('door', null, 'refused', null); end if;
  return v;
end $$;
revoke all on function public.owner_refused_patterns(text, integer) from public, anon, authenticated;
grant execute on function public.owner_refused_patterns(text, integer) to authenticated;
