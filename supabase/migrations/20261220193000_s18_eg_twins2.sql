-- Session 18 (20 Dec 2026), Egypt: three look-alike pairs after build 74f3e1fd, each looked at side by side.
insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at) values
  ('eg', '0b31ab73-50ed-4199-98a5-e735a9634844', 'f9be4097-5d28-4ab9-82c5-abf76df1e959', 'different',
   'A 2 x 2 m coloured LED light net for a wall; a crystal mist diffuser with LED light. Different products.', now()),
  ('eg', '6a7f9b9c-e8d5-4b8e-8f77-608be967defa', 'ebe6d55b-3f53-4473-a3aa-11086a2e7b3b', 'different',
   'Two TOTAL sets with different drills and contents: a 20 V drill with 166 pieces; a 12 V (S12) drill with 129 pieces.', now()),
  ('eg', '2d122861-d16b-460f-8def-df0bf8ea206c', '73bddebc-9b85-4011-9f97-38badea499e4', 'different',
   'A folding rechargeable desk fan with an adjustable stand; a small hand fan on a lanyard. Different products.', now())
on conflict do nothing;
