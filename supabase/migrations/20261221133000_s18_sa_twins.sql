-- Session 18 (21 Dec 2026), Saudi look-alike pairs after step 1 (store_twin_candidates showed 120 pairs).
--   Each pair was looked at side by side (main pictures) today. Two are the same product and are retired:
--   5013 (the same folding windscreen umbrella as 13017) and 20026 (the RAF vegetable cutter with a cleaning-cloth
--   roll: a near-copy of the bundle 20027, the same cutter with cleaning cloths; 13531 sells the cutter alone).
--   The other 118 pairs are different products (another type, design, brand, size or contents) and are recorded so.
select public.brain_retire_listing('sa', array(select b.listing_id from public.brain_listings b
  where b.store_code = 'sa' and b.taager_product_id in (5013, 20026) and b.paused is null)::uuid[],
  'duplicate: the same product is already on sale in this store (session 18 look-alike review, 21 Dec 2026)');

insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select 'sa', least(a.listing_id, b.listing_id), greatest(a.listing_id, b.listing_id), 'different',
       'Looked at side by side on 21 Dec 2026 (session 18): different products (type, design, brand, size or contents).', now()
  from (values (18167,17629),(12166,10980),(17354,18963),(16828,23155),(5761,22341),(16906,16848),(23011,14489),(16435,18167),(18963,21495),(16826,19933),(17913,11061),(19891,22266),(18291,12384),(12373,16267),(21081,21712),(12165,16392),(16222,19891),(16335,19559),(21930,20884),(22465,9469),(12747,23065),(13584,13017),(18948,22266),(17345,16335),(17629,17566),(17344,19931),(14245,19649),(17344,17112),(16423,14109),(16364,16222),(14472,19914),(22492,23092),(17118,17611),(19820,22465),(5761,19610),(11160,19051),(18544,14489),(22246,22265),(20837,20779),(19649,12779),(20773,20884),(20695,11041),(16644,14040),(20332,14360),(8956,21818),(18963,20322),(22488,22459),(16222,19933),(22246,23092),(11160,13308),(12322,11248),(5602,22266),(16828,17566),(22488,16335),(16447,12162),(13771,13523),(5761,9500),(18167,17566),(16222,16826),(14489,22440),(18874,22027),(20892,20233),(4928,12609),(16222,22266),(22369,15266),(20267,13968),(5602,16826),(22312,12956),(22341,9500),(20884,22229),(14489,19707),(12664,12609),(16132,17112),(15726,18841),(16132,19931),(12630,16669),(11736,15029),(20892,20235),(14102,13563),(16447,23155),(22027,16848),(21513,16906),(21974,21851),(22459,16335),(22367,10386),(23155,12162),(13205,18167),(18520,12162),(18372,21495),(5284,13771),(14102,22459),(14472,19832),(17354,21495),(18944,19585),(14755,19568),(17566,20116),(18544,19649),(16828,12162),(20892,15622),(4440,13968),(22144,14212),(17112,19931),(21287,20779),(20892,20234),(20779,14473),(13205,17566),(17149,15944),(22440,12779),(16644,19689),(21495,14489),(5602,18948),(23065,14489),(19329,15968),(19525,19946),(5602,19891),(23011,12747),(22200,7771),(11058,19963)) as p(pa, pb)
  join public.brain_listings a on a.store_code = 'sa' and a.taager_product_id = p.pa
  join public.brain_listings b on b.store_code = 'sa' and b.taager_product_id = p.pb
on conflict do nothing;
