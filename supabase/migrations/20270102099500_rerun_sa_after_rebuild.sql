-- Saudi Arabia's nightly work once more: the store's checks now wait until the store's prepared copy is rebuilt
-- (shopRebuilt in _shared/learn/daily.ts). In the run of 21:25 UTC on 29 December 2026 both ran together and the store check found no time.
select public.brain_daily_rerun('sa');
