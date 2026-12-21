-- Session 18 (21 Dec 2026): /admin said "Could not load daily offers" for Saudi. store_daily_offer_state('sa') took 8.3 s
-- (signed-in reads stop at 8 s) since Saudi grew to ~800 products: its d0 step was inlined, so each later use of unit_now
-- re-ran the subqueries over the standing offers. Computing d0 once (materialized) gives the same rows in about 2.4 s.
-- The function is patched in place (its live text carries later patches, e.g. 20261211240000_daily_free_delivery.sql);
-- nothing else changes, and its grants are kept (create or replace).
do $patch$
declare d text; n text;
begin
  d := pg_get_functiondef('public.store_daily_offer_state(text,date,date)'::regprocedure);
  if (length(d) - length(replace(d, '  d0 as (', ''))) / length('  d0 as (') <> 1 then
    raise exception 'store_daily_offer_state: expected one "d0 as (" step';
  end if;
  n := replace(d, '  d0 as (', '  d0 as materialized (');
  execute n;
end $patch$;
