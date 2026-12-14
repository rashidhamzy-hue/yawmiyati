-- Session 16 (15 Dec 2026): the duplicate pairs and a title/picture mismatch from the Duet audit of 14 Dec
-- (docs/handoff/audit-duet-2026-12-14.md, section 3 and the picture notes), each looked at side by side at full size.
-- * r67 / r232: the 7-drawer folding cabinet (a 4-tier and a 3-tier stacked) is a bundle of the 3-tier cabinet, and its
--   main picture stands in a room: retired (owner, 14 Dec: retire r67).
-- * r65 / r205: a low oval pot with a dial thermometer set in the lid (2.2 L) vs a round pot with a clip-on side
--   thermometer and a lid that folds up as a drain rack (3.2 L): different products.
-- * r54 / r106: a square grey-marble Bosstech infrared cooker vs the GRR-1913 wood-grain cooker with a red ring: different
--   products. r106's main picture shows only its underside: it is hidden for its main picture (20261218115000) until the
--   picture studio gives it a top view.
-- * The cordless drum vacuum: Taager's text says 1200 W, while the box in Taager's own photo reads 120W (and 1200 W is not
--   a battery vacuum's power). The power cannot be confirmed, so the page no longer states one.
insert into public.store_duplicate_reviews(store_code, listing_a, listing_b, verdict, reason)
select 'sa', least(a, b), greatest(a, b), 'different', r from (values
  ('b9356a03-ba0e-48dc-bec8-c9355211bbbf'::uuid, '7c26c782-2567-47af-9b34-5869205939b4'::uuid,
   'Session 16 (Duet audit r65/r205): a low oval 2.2 L pot with a dial in the lid vs a round 3.2 L pot with a side thermometer and a fold-up drain lid; another product.'),
  ('64a31378-7bb3-4e12-87bc-a0792732b8cf'::uuid, '42aed968-c0c6-4427-8c5a-209ede4f09eb'::uuid,
   'Session 16 (Duet audit r54/r106): a square grey-marble Bosstech infrared cooker vs the GRR-1913 wood-grain cooker; another product.')
) v(a, b, r)
on conflict do nothing;

select public.brain_retire_listing('sa', array['820c1b70-e0e8-4289-a7c0-0d77bec626d3'::uuid],
  'Session 16 (Duet audit r67, owner 14 Dec): the 7-drawer cabinet is the 3-tier folding cabinet (de581a03) sold with a 4-tier one; one card per product, and its main picture stands in a room.');

do $$
declare b record; c jsonb; t text;
begin
  select * into b from public.brain_listings where store_code = 'sa' and listing_id = '089f3127-ba3c-478f-a972-1da252e12531' and paused is null;
  if b.listing_id is null then raise notice 'drum vacuum not shown: nothing to revise'; return; end if;
  select a.content into c from public.brain_product_analysis a
   where (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, 'sa', b.taager_product_id, b.taager_variant_id)
     and a.owner_decision = 'approved';
  t := c::text;
  t := replace(t, 'مكنسة برميل لاسلكية 1200 واط للغبار والسوائل مع خاصية النفخ', 'مكنسة برميل لاسلكية للغبار والسوائل مع خاصية النفخ');
  t := replace(t, 'مكنسة برميل لاسلكية 1200 واط جاف ورطب مع نفخ', 'مكنسة برميل لاسلكية جاف ورطب مع نفخ');
  t := replace(t, 'مكنسة برميل لاسلكية بقدرة 1200 واط للتنظيف', 'مكنسة برميل لاسلكية للتنظيف');
  t := replace(t, 'محرك بقلب نحاسي بقدرة 1200 واط وسرعة', 'محرك بقلب نحاسي وسرعة');
  t := replace(t, 'قدرتها 1200 واط بمحرك ذي قلب نحاسي، وفلتر', 'تعمل بمحرك ذي قلب نحاسي، وفيها فلتر');
  c := t::jsonb;
  c := jsonb_set(c, '{specs}', coalesce((select jsonb_agg(s) from jsonb_array_elements(c->'specs') s where s->>'label' <> 'القدرة'), '[]'::jsonb));
  if c::text like '%1200 واط%' then raise exception 'drum vacuum: a 1200 W mention is left'; end if;
  perform public.brain_revise_page_core('sa', b.listing_id, c);
end $$;
