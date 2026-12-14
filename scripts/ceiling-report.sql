-- Session 16 (14 Dec 2026): the ceiling report for one store (read-only; run with the Supabase tool).
-- Replace 'ae' (every place) with the store. Every orderable Taager product of the store (primary variant) falls in one
-- bucket, decided from the store's listings and the whole history of its builds (brain_product_analysis), in this
-- order: listed (shown / hidden by kind / retired), killed by the build (never-sold list, fashion), excluded by a
-- never-sold word, page refused, rejected by a session with its reason's first word (main_picture, market_price,
-- never_sold, no_honest_data, duplicate, …), selected but not published, out of stock or impossible supplier data, and
-- last "not picked: read by name" (the session read the name and left it out: multipacks and bundles of decided
-- products, never-sold items the build would kill; the session notes under ceiling/ on brain-session give the groups).
with c as (select product_id from public.taager_catalog where market = 'ae' and orderable and coalesce((listing->>'isPrimary')::boolean, true)),
b as (select distinct on (taager_product_id) taager_product_id::bigint as pid, paused, category
        from public.brain_listings where store_code = 'ae' order by taager_product_id, published_at desc),
h as (select product_id,
        max(reasons->>0) filter (where stage = 'killed') as killed,
        max(reasons->>0) filter (where stage = 'excluded' and reasons ?| array['not_for_audience:off_brand', 'not_for_audience:vehicle_parts',
            'not_for_audience:power_tools', 'not_for_audience:gaming', 'not_for_audience:hunting_fishing']) as never_sold,
        bool_or(stage = 'selected') as selected,
        bool_or(stage = 'selected' and content ? 'refused') as refused,
        max(decision->>'rejected_by_claude') as rejected,
        bool_or(stage = 'excluded' and reasons::text ~ 'out_of_stock') as out_of_stock,
        bool_or(stage = 'excluded' and reasons::text ~ 'supplier_data') as supplier_data
      from public.brain_product_analysis where store_code = 'ae' group by 1),
r as (
  select case
    when b.pid is not null and b.paused is null then 'shown'
    when b.pid is not null then 'hidden: ' || coalesce(b.paused->>'kind', '?')
    when h.killed is not null then 'never-sold list / fashion (build): ' || replace(h.killed, 'kill:', '')
    when h.never_sold is not null then 'never-sold list (build): ' || replace(h.never_sold, 'not_for_audience:', '')
    when h.refused then 'page refused (claims, look-alikes, data contradicting the photos, never-sold)'
    when h.rejected ~* '^main_picture|whole product|no photo' then 'no passing picture, even after the studio'
    when h.rejected ~* '^market_price|at or above what shops charge' then 'dearer than the identical item in the market'
    when h.rejected ~* '^never_sold|power tool' then 'never-sold list (session)'
    when h.rejected ~* '^no_honest_data|contradict|US plug' then 'no honest data'
    when h.rejected ~* '^duplicate' then 'duplicate of a shown product'
    when h.rejected ~* '^floor|cannot earn' then 'cannot reach the floor even at Taager''s maximum'
    when h.rejected is not null then 'other session rejection'
    when h.selected then 'selected, not published (page errored or held)'
    when h.out_of_stock then 'out of stock at Taager'
    when h.supplier_data then 'impossible supplier data'
    else 'not picked: read by name (bundles/multipacks of decided products, never-sold names)' end as bucket
  from c left join b on b.pid = c.product_id left join h on h.product_id = c.product_id)
select bucket, count(*) from r group by 1
union all select '= Taager orderable', count(*) from c
order by 2 desc;
