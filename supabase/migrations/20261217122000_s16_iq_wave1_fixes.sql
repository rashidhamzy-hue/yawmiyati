-- Session 16 (13 Dec 2026), Iraq wave 1 follow-up after the nightly rerun.
-- * Two pairs the duplicate check lists were looked at side by side at publish: different products.
--   Sonifer salad maker (white body, red base tray, rotary knob) vs the black vegetable preparer (round 0/I dial);
--   soft black wrap heat massager for knee, shoulder and elbow vs the rigid white knee massager.
-- * The finger-counting board's page gave an age ("from 3 years") that Taager's data does not hold: the spec line and
--   the FAQ answer that repeat it are removed (no other change to the page).
-- Then the Iraq nightly loop by hand.
insert into public.store_duplicate_reviews(store_code, listing_a, listing_b, verdict, reason)
select 'iq', least(a, b), greatest(a, b), 'different',
       r from (values
  ('08c908ea-17eb-49d6-b562-614cfaf5ec52'::uuid, '7b424f03-b0df-496d-8b2a-ba971c6d862c'::uuid,
   'Session 16: different moulding: Sonifer white body with red base tray and rotary knob vs black body with a round 0/I dial.'),
  ('1c85a547-0994-4c7c-acda-5d7ff2d56cef'::uuid, '34d466f6-324e-4da4-a4e8-853a77c1c35e'::uuid,
   'Session 16: different products: soft black wrap for knee, shoulder and elbow vs a rigid white knee massager.')
) as t(a, b, r)
where exists (select 1 from public.brain_listings x where x.listing_id = t.a) and exists (select 1 from public.brain_listings x where x.listing_id = t.b)
on conflict do nothing;
do $$
declare p jsonb;
begin
  select b.page into p from public.brain_listings b where b.store_code = 'iq' and b.listing_id = '49b06cd2-22f3-4091-964c-4c3e250a2237';
  if p is null then raise notice 'listing not in this database'; return; end if;
  if p->'specs'->1->>'value' = 'من 3 سنوات' and p->'faq'->0->>'a' like '%من 3 سنوات%' then
    perform public.brain_revise_page_core('iq', '49b06cd2-22f3-4091-964c-4c3e250a2237'::uuid, (p #- '{specs,1}') #- '{faq,0}');
  end if;
end $$;
select public.brain_daily_rerun('iq');
