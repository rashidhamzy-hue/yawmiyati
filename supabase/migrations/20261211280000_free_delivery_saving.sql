-- 5 Dec 2026: a free-delivery day counts when the delivery it saves is at least 10% of her usual door total (price cuts
-- and deals keep 15%). With prices held just above Taager's minimum, no Saudi product had room for a 15% cut on 6 Dec,
-- and no product under 158 SAR earns enough to pay the 28 SAR delivery; the products that do (179-249 SAR) save her
-- 10-14% of the door total. Free delivery is a fixed, visible amount she would otherwise pay, so 10% is a real offer.
do $patch$
declare d text; n text;
begin
  d := pg_get_functiondef('public.store_daily_offer_state(text,date,date)'::regprocedure);
  n := replace(d, $a$              when d.price_minor * 100 > d.regular * 85 then 'saving_too_small'$a$,
                  $a$              when d.kind = 'free_delivery' and d.price_minor * 100 > d.regular * 90 then 'saving_too_small'
              when d.kind <> 'free_delivery' and d.price_minor * 100 > d.regular * 85 then 'saving_too_small'$a$);
  if n = d then raise exception 'store_daily_offer_state patch did not apply'; end if;
  execute n;
end $patch$;
