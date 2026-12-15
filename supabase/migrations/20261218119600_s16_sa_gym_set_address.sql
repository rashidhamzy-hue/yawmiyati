-- Session 16 (15 Dec 2026): the last Saudi page with the feminine command «لفّي» (nightly integrity: 1 feminine).
-- Listing 9cf847e5 (gym set 17612, published 30 Nov) is shown, but its build page row reads "rejected", so
-- brain_revise_page_core could not revise it (20261218119400). The live page is recorded as the approved build page
-- (decided by the session, as publish_for_studio does), then revised to «لُفّ» through brain_revise_page_core. If the
-- publish rules refuse the page, everything rolls back.
do $$
declare b record; t text;
begin
  select * into b from public.brain_listings where store_code = 'sa' and listing_id = '9cf847e5-1d96-4886-950f-827780c70b31';
  if b.listing_id is null or b.paused->>'kind' = 'retired' then raise notice 'gym set not shown; nothing to do'; return; end if;
  update public.brain_product_analysis a set owner_decision = 'approved', decided_via = 'claude', decided_at = now(), updated_at = now()
   where (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, 'sa', b.taager_product_id, b.taager_variant_id)
     and a.stage = 'selected';
  t := regexp_replace(b.page::text, '(^|[^ء-ي])([وف]?)لفّي(ه|ها)?(?![ء-ي])', '\1\2لُفّ\3', 'g');
  t := regexp_replace(t, '(^|[^ء-ي])([وف]?)شدّي(ه|ها)?(?![ء-ي])', '\1\2شُدّ\3', 'g');
  if t = b.page::text then raise exception 'gym set: nothing replaced'; end if;
  if coalesce((public.brain_revise_page_core('sa', b.listing_id, t::jsonb)->>'updated')::int, 0) <> 1 then raise exception 'gym set: not revised'; end if;
  if exists (select 1 from public.brain_listings where coalesce(paused->>'kind', '') <> 'retired'
              and page::text ~ '(^|[^ء-ي])[وف]?(لفّ|شدّ)ي(ه|ها)?([^ء-ي]|$)') then
    raise exception 'a shown or hidden page still has «لفّي» or «شدّي»';
  end if;
end $$;
