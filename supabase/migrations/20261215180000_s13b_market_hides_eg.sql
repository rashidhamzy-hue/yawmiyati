-- Session 13b (11 Dec 2026), market comparison: two Egypt products are more than 15% dearer at the door than the
-- identical item at another shop even when that shop's delivery is counted like ours, and the price rules have no lower
-- allowed price. Hidden until Taager's minimum, the cost or the market price changes (the owner's rule: fewer products
-- rather than uncompetitive ones).
update public.brain_listings b
   set paused = jsonb_build_object('by', 'brain', 'kind', 'market_price', 'at', now(), 'reason', v.reason), updated_at = now()
  from (values
    ('dsp-kc3016-electric-crepe-qatayef-maker-20cm-17394', 'Session 13b market comparison: DSP''s own Egyptian shop sells the identical crepe maker KC3016 for 630 EGP; our door total is 899 EGP, and no lower price is allowed by the rules.'),
    ('kids-horse-chair-with-backrest-14437', 'Session 13b market comparison: rozks.com sells the identical kids'' horse chair for 575 EGP; our door total is 849 EGP, and no lower price is allowed by the rules.')
  ) as v(slug, reason)
  join public.public_snapshot_pages p on p.store_code = 'eg' and p.slug = v.slug
 where b.store_code = 'eg' and b.listing_id = p.listing_id and b.paused is null;
