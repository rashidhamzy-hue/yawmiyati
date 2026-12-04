-- 4 Dec 2026: 12 Saudi products were taken off the store (photos that contradict the product, or a product that cannot be
-- sold honestly on its data) with brain_unpublish, which only sets the shelf status. One of them was being rewritten at
-- that moment; saving the rewrite runs the publish step, which sets the shelf status back to published, and it came back.
-- A retired product is now marked on the listing itself (paused, kind "retired"): publishing never clears a pause, the
-- brain never lifts one it did not set, and a rewrite is never saved for it. The owner can still lift it (/admin).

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
  return n;
end $$;
revoke all on function public.brain_retire_listing(text, uuid[], text) from public, anon, authenticated;
grant execute on function public.brain_retire_listing(text, uuid[], text) to service_role;

-- A rewrite is never saved (nor the product republished) for a retired product.
do $patch$
declare d text; n text;
begin
  d := pg_get_functiondef('public.brain_revise_page_core(text,uuid,jsonb)'::regprocedure);
  n := replace(d,
    $a$  if b.listing_id is null then raise exception 'unknown_listing' using errcode = '22023'; end if;
$a$,
    $a$  if b.listing_id is null then raise exception 'unknown_listing' using errcode = '22023'; end if;
  if b.paused->>'kind' = 'retired' then return jsonb_build_object('updated', 0, 'skipped', jsonb_build_array(jsonb_build_object('reason', 'retired'))); end if;
$a$);
  if n = d then raise exception 'brain_revise_page_core patch did not apply'; end if;
  execute n;
end $patch$;
