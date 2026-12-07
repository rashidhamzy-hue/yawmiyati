-- Session 9 (7 Dec 2026): run the nightly loop once more, after the hidden pages and the free-delivery thresholds (and the US$3
-- floor, re-prices), so standing offers, day offers, the price audit and the store check are worked out again from
-- the new state without waiting for 03:20 UTC. AI is paused (brain_ai_paused() = true), so the run makes no paid
-- call. It does nothing if the pause is not on: this file must never be the reason a paid review runs.
do $$
begin
  if not public.brain_ai_paused() then raise notice 's9: AI is not paused; the nightly loop is not started from here'; return; end if;
  perform public.brain_daily_kick();
end $$;
