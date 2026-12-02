-- 2 Dec 2026: a page the brain paused (shopper review, or Claude's own check) comes back on the store by itself once it
-- has been rewritten and a new review finds nothing wrong (page-review.ts). Only the brain's own pauses: a page the
-- owner paused stays paused until the owner un-pauses it. Server only.
create or replace function public.brain_unpause_listing(p_store text, p_listing uuid, p_note text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.brain_listings
     set paused = null, updated_at = now(),
         extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('last_unpause', jsonb_build_object('at', now(), 'was', paused, 'note', left(coalesce(p_note, ''), 300)))
   where store_code = p_store and listing_id = p_listing and paused is not null and paused->>'by' = 'brain';
  return found;
end $$;
revoke all on function public.brain_unpause_listing(text, uuid, text) from public, anon, authenticated;
grant execute on function public.brain_unpause_listing(text, uuid, text) to service_role;
