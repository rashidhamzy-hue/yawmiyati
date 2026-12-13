-- Session 14 (13 Dec 2026): one more by-hand Saudi nightly run. The run at 05:45 UTC re-priced 239 products against
-- Souq Waffar's delivered totals; its audit still listed 44 delivery-included prices the rule wants to move.
-- The two products hidden for their main picture that got new supplier photos (trunk organizer, spin mop) were
-- looked at: every new photo carries text and a car or room scene. Recorded as seen; they stay hidden.
update public.brain_listings b
   set paused = jsonb_set(b.paused, '{seen}', coalesce(b.paused->'seen', '[]'::jsonb)
                || coalesce((select jsonb_agg(regexp_replace(u, '^.*/', '')) from public.taager_catalog t,
                               jsonb_array_elements_text(case when jsonb_typeof(t.detail->'variant'->'images') = 'array' then t.detail->'variant'->'images' else '[]'::jsonb end) u
                              where (t.market, t.sku) = (b.store_code, b.sku)), '[]'::jsonb)), updated_at = now()
 where b.store_code = 'sa' and b.paused->>'kind' = 'main_picture'
   and b.listing_id in ('8fb7906c-59b9-461e-8fe8-b892a03ffe56', '9e5fac59-79c9-4f47-a200-58dd1a2ec7bb');

select public.brain_daily_rerun('sa');
