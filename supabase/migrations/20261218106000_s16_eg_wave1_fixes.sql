-- Session 16 (14 Dec 2026), Egypt wave 1 follow-up after the nightly rerun.
-- * Three pairs the duplicate check lists were looked at side by side: different products.
--   RGB C-shaped fan (10830) vs the black USB tower fan (14685); the same RGB fan vs the blue square fan with a ring
--   light and bear ears (10873); the Luma Bella two-burner stove (13937) vs the Sokany three-burner stove (10819).
-- * The price audit flagged two products priced up to the US$3 floor (owner, 13 Dec) for a margin above 50%:
--   - the silver waterproof tape (2457) can come down to 339 EGP: margin 49.1%, profit about US$3.46, still above the
--     floor and Taager's minimum (227 EGP). Proposed as a re-price; the nightly rules apply it.
--   - the roach gel syringe (15988) cannot: under 50% its profit falls below the US$3 floor (at 275 EGP it earns about
--     US$2.86). Its margin above the band is recorded as an approved reason: the owner's floor rule.
-- Then the Egypt nightly loop by hand.
insert into public.store_duplicate_reviews(store_code, listing_a, listing_b, verdict, reason)
select 'eg', least(a, b), greatest(a, b), 'different', r from (values
  ('b8032fc5-1e9a-42e2-aa77-3a0d7fb65c67'::uuid, 'fe9c285b-d6dc-490e-b556-14dfaca593a2'::uuid,
   'Session 16: a round desk fan in a rainbow C-shaped ring vs a black tower fan with two speeds; another product.'),
  ('950df27e-c292-4876-a335-0700cea15d37'::uuid, 'b8032fc5-1e9a-42e2-aa77-3a0d7fb65c67'::uuid,
   'Session 16: a blue square fan with a light ring and bear ears vs a round fan in a rainbow C-shaped ring; another product.'),
  ('57c52e5b-3e1c-424c-a20a-c1718ca1a5bc'::uuid, 'fa433993-7137-430a-912f-02631f85279a'::uuid,
   'Session 16: a Luma Bella stove with two burners vs a Sokany stove with three burners; another product.')
) as t(a, b, r)
where exists (select 1 from public.brain_listings x where x.listing_id = t.a) and exists (select 1 from public.brain_listings x where x.listing_id = t.b)
on conflict do nothing;

select public.brain_reprice_save('eg', jsonb_build_array(jsonb_build_object(
  'listing_id', '2afdb06d-7840-4c1a-a38b-45d23d06bfbe', 'action', 'change', 'new_price_minor', 33900,
  'reason', 'Session 16: inside the 50% margin band and still above the US$3 floor.',
  'pricing', jsonb_build_object('margin_on_price_pct', 49.1, 'delivery_included', false))));

update public.brain_product_analysis a
   set decision = a.decision || jsonb_build_object('band_exception', jsonb_build_object('kind', 'above_band',
         'reason', 'Owner, 13 Dec 2026: a product under the floor at Taager''s minimum is priced up until it earns the US$3 floor; under 50% margin it would not.')),
       updated_at = now()
 where a.store_code = 'eg' and a.stage = 'selected' and a.product_id = 15988
   and exists (select 1 from public.brain_listings b where b.store_code = 'eg' and b.listing_id = 'acaa7e00-f933-4822-b53d-e8512bb9159a' and b.run_id = a.run_id);

select public.brain_daily_rerun('eg');
