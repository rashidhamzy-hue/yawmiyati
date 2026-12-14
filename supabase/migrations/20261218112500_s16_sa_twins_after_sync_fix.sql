-- Session 16 (14 Dec 2026): the 177 Saudi products back from the broken Taager read (20261218108000) brought six
-- possible twin pairs. All main pictures looked at side by side at full size:
-- * Massagers: a grey wrap for the leg or arm with a white heat controller, a black 6-head board with two handles, and
--   a white 8-head board with handle grips: three different products.
-- * Shavers: a teal 3-head rotary shaver (LINGKE), a gold foil shaver (Kemei KM-C50) and a blue cylinder mini shaver:
--   different products. The cylinder shaver's own box is printed "BLAWLESS", a look-alike of the Flawless brand
--   (refused in Egypt's wave 2 the same day): retired, never sold (brand look-alikes).
-- * Hair: a red steam straightener with wide plates vs a small grey 2-in-1 curler and straightener: different.
insert into public.store_duplicate_reviews(store_code, listing_a, listing_b, verdict, reason)
select 'sa', least(a, b), greatest(a, b), 'different', r from (values
  ('36dfaddd-7f3c-4db0-80a7-080302f18696'::uuid, 'f513f6cd-d27d-4af1-ad75-f6109756e87d'::uuid,
   'Session 16: a leg and arm wrap massager with a heat controller vs a black 6-head board massager with two handles; another product.'),
  ('36dfaddd-7f3c-4db0-80a7-080302f18696'::uuid, 'ba919279-1aa0-4447-9f72-df9fc0d216de'::uuid,
   'Session 16: a leg and arm wrap massager with a heat controller vs a white 8-head board massager with grips; another product.'),
  ('36e49513-dc59-4769-a3d3-1ef9c725a424'::uuid, 'acc7da99-af82-471f-8146-31357ad3a916'::uuid,
   'Session 16: a teal 3-head rotary shaver vs a gold single-foil Kemei KM-C50; another product.'),
  ('2d29bf1d-7ed9-4d68-bbb1-8cbd8d981ab3'::uuid, 'ab3d5b3d-7117-4c13-8e59-7412b9cd17d3'::uuid,
   'Session 16: a red steam straightener with wide plates and a screen vs a small grey 2-in-1 curler; another product.')
) v(a, b, r)
on conflict do nothing;

select public.brain_retire_listing('sa', array['714afc68-2403-443f-a3c2-05f9bb65cd92'::uuid],
  'Session 16: never sold (brand look-alikes): the mini shaver''s own box is printed BLAWLESS, a look-alike of the Flawless brand.');
