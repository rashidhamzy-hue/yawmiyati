-- The ceiling report, all five stores at once (read-only; run with the Supabase tool). Session 16; rewritten 23 Dec 2026 (session 20).
-- Every orderable Taager product (primary variant) falls in exactly one bucket, decided from the store's listings and the whole
-- history of its builds (brain_product_analysis), in this order: on the store (shown / hidden by kind / retired); Taager's profit is 0 at
-- its minimum (rule 4 of the fill week); killed by the build; a never-sold word; page refused; rejected by a session, by reason; chosen in
-- a build but never published; impossible supplier data; and what is left, "not decided", split in single products and
-- bundles/multipacks, and in those that can earn the floor within 40% of Taager's minimum and those that cannot.
-- "Not decided" still holds names a session read and left out: those lists are in docs/handoff/SESSION-*.md and in ceiling/ on brain-session.
-- US$5 / US$3 floors in each currency, with the build's 10% headroom; Saudi pays 15% VAT on profit added above the minimum.
with f(market, floor, vat) as (values ('sa', 20.6, 0.15), ('ae', 12.1, 0), ('om', 1.27, 0), ('eg', 158, 0), ('iq', 4323, 0)),
c as (select t.market, t.product_id, t.item_type, (t.financials->>'price')::numeric mn, (t.financials->>'profit')::numeric pr, f.floor, f.vat
        from public.taager_catalog t join f using (market)
       -- Listed in Taager's latest full sync: a dropped product keeps "orderable" in our table (session 20: 100 of Egypt's 1,028).
       where t.orderable and coalesce((t.listing->>'isPrimary')::boolean, true)
         and t.seen_in_full_batch = (select fb.id from public.taager_sync_batches fb where fb.market = t.market and fb.is_full and fb.completed_at is not null order by fb.completed_at desc limit 1)),
b as (select distinct on (store_code, taager_product_id) store_code, taager_product_id::bigint pid, paused
        from public.brain_listings order by store_code, taager_product_id, (paused is null) desc, published_at desc),
h as (select store_code, product_id pid,
        max(reasons->>0) filter (where stage = 'killed') killed,
        max((select min(x) from jsonb_array_elements_text(reasons) x where x ~ ':(off_brand|vehicle_parts|game_console|hunting_fishing)$'))
          filter (where stage = 'excluded') never_sold,
        bool_or(stage = 'selected') selected,
        bool_or(stage = 'selected' and content ? 'refused') refused,
        max(decision->>'rejected_by_claude') rejected,
        bool_or(stage = 'excluded' and reasons::text ~ 'supplier_data') supplier_data
      from public.brain_product_analysis group by 1, 2),
r as (
  select c.market, case
    when b.pid is not null and b.paused is null then '01 on sale'
    when b.pid is not null and b.paused->>'kind' = 'retired' then '03 retired'
    when b.pid is not null then '02 hidden: ' || coalesce(b.paused->>'kind', '?')
    when c.pr <= 0 then '04 profit 0 at Taager''s minimum'
    when h.killed is not null then '05 never sold: ' || replace(h.killed, 'kill:', '')
    when h.never_sold is not null then '05 never sold: ' || replace(h.never_sold, 'not_for_audience:', '')
    when h.refused then '06 page refused (no honest data, look-alike, claim)'
    when h.rejected ~* '^main_picture|^picture|whole.product|no photo' then '07 no passing picture'
    when h.rejected ~* '^market_price|at or above what shops charge|dearer' then '08 dearer than the market'
    when h.rejected ~* '^never.sold|power tool' then '05 never sold: session'
    when h.rejected ~* '^no_honest_data|^data|contradict|US plug' then '06 page refused (no honest data, look-alike, claim)'
    when h.rejected ~* 'duplicate|same product' then '09 duplicate'
    when h.rejected is not null then '10 rejected by a session, other'
    when h.selected then '11 chosen in a build, never published'
    when h.supplier_data then '12 impossible supplier data'
    when c.pr + 0.4 * c.mn * (1 - c.vat) < c.floor then '13 cannot earn the floor within 40%'
    when c.item_type = 'bundle' then '14 not decided: bundle or multipack'
    else '15 not decided: single product' end as bucket
  from c left join b on b.store_code = c.market and b.pid = c.product_id left join h on h.store_code = c.market and h.pid = c.product_id)
select bucket, count(*) filter (where market = 'sa') sa, count(*) filter (where market = 'ae') ae, count(*) filter (where market = 'om') om,
       count(*) filter (where market = 'eg') eg, count(*) filter (where market = 'iq') iq
  from r group by 1
union all select '= orderable at Taager', count(*) filter (where market = 'sa'), count(*) filter (where market = 'ae'), count(*) filter (where market = 'om'),
       count(*) filter (where market = 'eg'), count(*) filter (where market = 'iq') from c
order by 1;
