-- Session 18, Egypt step 2 (20 Dec 2026). The look-alike check (store_twin_candidates) matched one pair on shared title
-- words after 11179 came back on sale; looked at side by side: different products.
insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select 'eg', v.a::uuid, v.b::uuid, 'different', v.reason, now()
  from (values
    ('252bc38b-a4c6-4331-a7b2-ca266eb5d861', 'b8032fc5-1e9a-42e2-aa77-3a0d7fb65c67', 'session 18: 11179 white two-fan tower with aroma tank vs 10830 round desk fan with a colour light ring')
  ) v(a, b, reason)
 where exists (select 1 from public.brain_listings l where l.listing_id = v.a::uuid)
   and exists (select 1 from public.brain_listings l where l.listing_id = v.b::uuid)
on conflict do nothing;
