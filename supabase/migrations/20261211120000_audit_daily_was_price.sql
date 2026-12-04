-- The price audit judged every daily offer's "was" price, but the store only ever shows a crossed-out price on a daily
-- offer when the product really sold at it for a full day before (store_daily_offer_state.was_price_minor); otherwise
-- the card says "سعر اليوم" and shows no reference price. On 4 Dec the 12 offers for Friday sat on products re-priced
-- that morning: none showed a crossed-out price, yet all 12 were flagged "a crossed-out price the product was not
-- really sold at". The audit now receives what the shopper is shown (was_price_minor) and judges that.
do $$
declare s text := pg_get_functiondef('public.price_audit_input_core(text)'::regprocedure); n text;
begin
  n := replace(s, '''regular_minor'', nullif(o.meta->>''regular_minor'', '''')::bigint, ''starts_at'', public.store_day_start(p_store, o.offer_day)))',
                  '''regular_minor'', nullif(o.meta->>''regular_minor'', '''')::bigint, ''starts_at'', public.store_day_start(p_store, o.offer_day), ''was_price_minor'', w.was_price_minor))');
  n := replace(n, '      from public.store_daily_offers o where o.store_code = p_store and o.status = ''approved'' and o.offer_day >= public.store_day(p_store)',
                  '      from public.store_daily_offers o' || chr(10) ||
                  '      left join public.store_daily_offer_state(p_store, public.store_day(p_store), public.store_day(p_store) + 7) w on w.id = o.id' || chr(10) ||
                  '     where o.store_code = p_store and o.status = ''approved'' and o.offer_day >= public.store_day(p_store)');
  if n = s or position('w.was_price_minor' in n) = 0 or position('w on w.id = o.id' in n) = 0 then raise exception 'price_audit_input_core patch did not apply'; end if;
  execute n;
end $$;
