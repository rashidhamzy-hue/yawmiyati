-- 2 Dec 2026, owner on the Wednesday offers (90 instead of 99, 170 instead of 179): "a customer looking at a daily
-- offer should expect a huge discount". A daily offer now saves at least 15% against the usual price, or it is
-- switched off ("saving_too_small"), for one piece and for several. For that one day it may earn less than the normal
-- 15% band: at least the $2 floor and 8% of its price (never a loss). daily-offers.ts DAILY_MIN_SAVING and
-- DAILY_MIN_MARGIN_BPS hold the same numbers. In-place rewrite; stops if an anchor is not found exactly once.
do $$
declare
  t text := pg_get_functiondef('public.store_daily_offer_state(text, date, date)'::regprocedure);
  a1 constant text := $a$when d.price_minor * 100 > d.regular * 97 then 'saving_too_small'$a$;
  b1 constant text := $b$when d.price_minor * 100 > d.regular * 85 then 'saving_too_small'$b$;
  a2 constant text := $a$when d.kind = 'quantity' and d.price_minor * 100 > d.regular * 95 then 'saving_too_small'$a$;
  b2 constant text := $b$when d.kind = 'quantity' and d.price_minor * 100 > d.regular * 85 then 'saving_too_small'$b$;
  a3 constant text := $a$ceil(d1.price_minor::numeric * d1.min_bps / 10000)$a$;
  b3 constant text := $b$ceil(d1.price_minor::numeric * least(d1.min_bps, 800) / 10000)$b$;
begin
  if position(b1 in t) > 0 then return; end if;
  if (length(t) - length(replace(t, a1, ''))) / length(a1) <> 1 then raise exception 'daily_saving_anchor'; end if;
  if (length(t) - length(replace(t, a2, ''))) / length(a2) <> 1 then raise exception 'daily_quantity_saving_anchor'; end if;
  if (length(t) - length(replace(t, a3, ''))) / length(a3) <> 1 then raise exception 'daily_margin_anchor'; end if;
  execute replace(replace(replace(t, a1, b1), a2, b2), a3, b3);
end $$;
