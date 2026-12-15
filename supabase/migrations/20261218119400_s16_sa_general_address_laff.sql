-- Session 16 (15 Dec 2026): «لفّي» (and «شدّي») is the feminine command, which the general-address check did not know
-- (language-rules.ts adds both to its command list in the same change). 14 Saudi pages that are shown or hidden
-- (not retired) used it; each is revised to the general form «لُفّ» through brain_revise_page_core. A set's
-- bundle-picture approval is kept when its main picture is unchanged.
-- One shown listing (9cf847e5, gym set 17612, published 30 Nov) has no approved build page (its two review rows read
-- "rejected"), so brain_revise_page_core cannot revise it; it is left for the owner's decision (SESSION-16.md).
do $$
declare
  ids uuid[] := array['46ddd6b2-b77d-4f88-bef1-ec23c654aa1d', '0325d680-dfd0-4134-8e28-87ed2a384363',
    '8f633ec1-d00f-47ea-987d-ca602a94d783', '2141560b-bf58-4461-913b-a9dd57eae26b', '22eef914-6e10-4d10-b479-d5a3d9a245da',
    'c662c8fa-5770-42b2-8289-847bfb08d3d9', 'c179630d-7e26-45a3-888b-8ccf8f47b6cd', 'ef73b9a0-3043-41fd-9fc5-4f54a358487d',
    '1260c968-71c5-434b-8f7e-d9742f166c38', '9764165f-cd84-4bf6-b5a1-1b8b4a5535d5', 'a9d5d93c-b124-4938-a8fe-400e2ebe386e',
    '58f6b003-6771-49c0-b6d6-f97e714b83b3', 'f1ee7c23-f768-4a3f-9882-ad7dc1166d8c', '8f3e6ee1-2502-42ed-8522-0871ce34f1bf']::uuid[];
  b record; c jsonb; t text; bok text; done integer := 0;
begin
  for b in select * from public.brain_listings where store_code = 'sa' and listing_id = any(ids) loop
    select a.content into c from public.brain_product_analysis a
     where (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, 'sa', b.taager_product_id, b.taager_variant_id)
       and a.owner_decision = 'approved';
    if c is null then c := b.page; end if;
    t := c::text;
    t := regexp_replace(t, '(^|[^ء-ي])([وف]?)لفّي(ه|ها)?(?![ء-ي])', '\1\2لُفّ\3', 'g');
    t := regexp_replace(t, '(^|[^ء-ي])([وف]?)شدّي(ه|ها)?(?![ء-ي])', '\1\2شُدّ\3', 'g');
    if t ~ '(^|[^ء-ي])[وف]?(لفّ|شدّ)ي(ه|ها)?([^ء-ي]|$)' then raise exception '%: feminine command left', b.listing_id; end if;
    bok := b.extras->>'bundle_picture_ok';
    if coalesce((public.brain_revise_page_core('sa', b.listing_id, t::jsonb)->>'updated')::int, 0) <> 1 then
      raise exception '%: not revised', b.listing_id;
    end if;
    if bok is not null then
      update public.brain_listings x set extras = coalesce(x.extras, '{}'::jsonb) || jsonb_build_object('bundle_picture_ok', bok)
       where x.store_code = 'sa' and x.listing_id = b.listing_id and x.media->0->>'id' = bok and not (x.extras ? 'bundle_picture_ok');
    end if;
    done := done + 1;
  end loop;
  if exists (select 1 from public.brain_listings where coalesce(paused->>'kind', '') <> 'retired'
              and listing_id <> '9cf847e5-1d96-4886-950f-827780c70b31'
              and page::text ~ '(^|[^ء-ي])[وف]?(لفّ|شدّ)ي(ه|ها)?([^ء-ي]|$)') then
    raise exception 'a shown or hidden page still has «لفّي» or «شدّي»';
  end if;
  if (public.store_picture_check('sa')->>'unapproved')::int <> 0 then raise exception 'sa: an unapproved picture after the revisions'; end if;
  raise notice 'general address: % pages revised', done;
end $$;
