-- Saudi Arabia's nightly work once more: the store check and the duplicates read now run one after the other
-- (storeChecks in _shared/learn/daily.ts). In the night of 30 December 2026 they ran together and the store check found no time.
select public.brain_daily_rerun('sa');
