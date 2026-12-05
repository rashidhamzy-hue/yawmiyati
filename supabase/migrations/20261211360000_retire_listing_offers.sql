-- 5 Dec 2026: 12 duplicate or badly photographed Saudi products were retired. Ten "N for X" deals on them stayed
-- approved. They were not shown (their product is off the store), but a deal on a product we no longer sell is a
-- loose end that would come back with the product if the owner ever lifted the retirement.
-- Retiring a product now also refuses every offer that sells it: its own deals, sales and delivery-included offers,
-- and every set that contains it. The note says why, so the daily loop does not mistake it for a refused proposal.

create or replace function public.brain_retire_listing(p_store text, p_listings uuid[], p_reason text)
returns integer language plpgsql security definer set search_path to '' as $$
declare n integer;
begin
  if p_listings is null or cardinality(p_listings) = 0 then return 0; end if;
  if coalesce(length(btrim(p_reason)), 0) < 10 then raise exception 'a reason is required' using errcode = '22023'; end if;
  update public.brain_listings
     set paused = jsonb_build_object('by', 'claude', 'kind', 'retired', 'reason', left(p_reason, 400), 'at', now(), 'was', paused), updated_at = now()
   where store_code = p_store and listing_id = any(p_listings);
  get diagnostics n = row_count;
  update public.country_listings set status = 'suspended'
   where store_code = p_store and id = any(p_listings) and status = 'published';
  update public.store_offers o
     set status = 'rejected', decided_via = 'claude', decided_at = now(),
         meta = coalesce(o.meta, '{}'::jsonb) || jsonb_build_object('refused', 'product_retired')
   where o.store_code = p_store and o.status in ('proposed', 'approved')
     and (o.listing_id = any(p_listings)
          or exists (select 1 from jsonb_array_elements(case when jsonb_typeof(o.items) = 'array' then o.items else '[]'::jsonb end) i
                      where i->>'listing_id' = any(select x::text from unnest(p_listings) x)));
  return n;
end $$;
revoke all on function public.brain_retire_listing(text, uuid[], text) from public, anon, authenticated;
grant execute on function public.brain_retire_listing(text, uuid[], text) to service_role;

-- Products already retired: refuse their remaining offers once.
update public.store_offers o
   set status = 'rejected', decided_via = 'claude', decided_at = now(),
       meta = coalesce(o.meta, '{}'::jsonb) || jsonb_build_object('refused', 'product_retired')
 where o.status in ('proposed', 'approved')
   and exists (select 1 from public.brain_listings b
                where b.store_code = o.store_code and b.paused->>'kind' = 'retired'
                  and (b.listing_id = o.listing_id
                       or exists (select 1 from jsonb_array_elements(case when jsonb_typeof(o.items) = 'array' then o.items else '[]'::jsonb end) i
                                   where i->>'listing_id' = b.listing_id::text)));
