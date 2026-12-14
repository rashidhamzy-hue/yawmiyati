-- Session 16 (14 Dec 2026): rerun Saudi Arabia's nightly loop after the owner's market rule of 14 Dec (Souq Waffar is
-- another Taager seller and no longer counts; PR #529 drops Taager sellers from the evidence that prices are set and
-- audited against). The three flags of the 03:21 UTC audit came from Souq Waffar prices; the rerun re-prices without
-- them and audits again (must show 0 flagged).
select public.brain_daily_rerun('sa');
