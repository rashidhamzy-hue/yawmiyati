-- Session 16 (14 Dec 2026): Oman's twin check showed one pair (shared photo words 0.57). Looked at both main pictures at
-- full size: a white "DOLAB" cone shredder with a steel feed tube and a side chute vs a mint drum slicer with a
-- black square hopper and a round front drum. Two different machines.
insert into public.store_duplicate_reviews(store_code, listing_a, listing_b, verdict, reason)
select 'om', least(a, b), greatest(a, b), 'different', r from (values
  ('6798431b-008f-4547-8085-c176cb9a1686'::uuid, 'fdd51ce1-5d0c-450f-b608-235d73566146'::uuid,
   'Session 16: a white cone shredder with a steel feed tube and side chute vs a mint drum slicer with a square hopper; another product.')
) v(a, b, r)
on conflict do nothing;
