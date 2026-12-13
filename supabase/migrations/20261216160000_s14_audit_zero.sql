-- Session 14 (13 Dec 2026): the Saudi price audit after the by-hand nightly run showed 2 flags.
--  1. Souq Waffar evidence saved before the deploy of 13 Dec still counts its price as the door total
--     (delivery_minor 0). From 13 Dec the reader saves the 28 SAR fee its checkout adds (learn/reseller-prices.ts);
--     the stored rows are brought in line so the audit and the re-price compare delivered totals on both sides.
--  2. The pancake maker's "4 for 449" (approved by the rules at 03:21 on 13 Dec) saves only 2% against two of its
--     live "2 for 229" deals; the rule wants at least 3% (dealCeiling). Refused; the next nightly proposes a 4-piece
--     deal under the ceiling if one pays.
-- Then one more by-hand nightly run of the Saudi store saves a fresh audit.
update public.market_price_evidence set delivery_minor = 2800
 where store_code = 'sa' and source = 'taager_reseller' and coalesce(delivery_minor, 0) = 0;

update public.store_offers set status = 'rejected', decided_via = 'claude', decided_at = now(),
       meta = coalesce(meta, '{}'::jsonb) || jsonb_build_object('reason', 'Session 14: 4 for 449 saves under 3% against two live 2 for 229 deals (deal_not_cheaper)')
 where id = '83f6e8b8-7b94-4a19-92ec-a650b4896a6a' and status = 'approved' and price_minor = 44900;

-- 3. The hot-air brush sold with a heat glove (a 2-item bundle): its main picture shows the brush and the glove.
update public.brain_listings b set extras = coalesce(b.extras, '{}'::jsonb) || jsonb_build_object('bundle_picture_ok', b.media->0->>'id'), updated_at = now()
 where b.store_code = 'sa' and left(b.listing_id::text, 8) = 'f0b0537d' and b.media->0->>'id' = 'b7daef62-38d5-44c1-9cd3-5ef83f5bffc1.jpg';

select public.brain_daily_rerun('sa');
