-- 30 December 2026. Ten of the 37 products that came back with 20270108110000 carry figures that Taager's text for that
-- product does not give, so the nightly page check counts them. Each figure was looked up on 30 December and is Taager's own:
-- on Taager's photos of the product, or on Taager's page for the single product inside the set. Nothing on a page changes; the source is recorded.
with v(store, pid, figs) as (values
  ('iq', 14011, '[20, 105, 220]'::jsonb),                          -- photo: the box, "20A-105A", "AC220V"
  ('iq', 14730, '[30]'),                                           -- photo: "30pcs" and the box
  ('om', 16580, '[5]'),                                            -- photo: "Folding 5 Layer"; five levels with the top
  ('sa', 15047, '[38]'),                                           -- photo: "38cm"
  ('sa', 21064, '[4121]'),                                         -- photo: the box, "TC-4121"
  ('sa', 21535, '[2596]'),                                         -- Taager's page of the steam cleaner: DX2596
  ('sa', 21550, '[909]'),                                          -- Taager's page of the small washer: HP-909
  ('sa', 21857, '[200, 63, 1.5, 15, 220, 240, 3.7, 400, 80, 4]'),  -- photo: 20 x 20 x 6.3 cm; Taager's pages of the robot and the vacuum
  ('sa', 22545, '[250, 35, 15, 20, 40]'),                          -- photos: 250 ml, 35 g; Taager's pages of the oil and the hand mask
  ('sa', 22901, '[20, 6.3, 80]'))                                  -- photo: 20 x 20 x 6.3 cm; Taager's page of the robot
update public.brain_listings b
   set extras = b.extras || jsonb_build_object('figures_ok', (select jsonb_agg(distinct x) from jsonb_array_elements(coalesce(b.extras->'figures_ok', '[]'::jsonb) || v.figs) x)),
       updated_at = now()
  from v
 where b.store_code = v.store and b.taager_product_id = v.pid and b.extras ? 'picture_step';
