-- PREPARED, NOT APPLIED, AND NOT TO BE RUN WITHOUT A LOOK FIRST (owner, 28 Dec 2026, item 9). sa 21860: the box in our picture says IN STYLER, Taager's page says Clara. Our own title
-- names no brand. Look at Taager's page: if the product that is sent is not the one in the picture, run this; if it is, throw this file away.
select public.brain_retire_listing('sa', array(select b.listing_id from public.brain_listings b where b.store_code = 'sa' and b.taager_product_id = 21860 and coalesce(b.paused->>'kind', '') <> 'retired'),
  'the picture shows another brand than the supplier names (owner, 28 Dec 2026)');
