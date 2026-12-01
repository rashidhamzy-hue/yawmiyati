-- 1 Dec 2026: "no_quantity_deal" named three Saudi products (prayer seat, Quran speaker, dish rack) where Taager's
-- minimum leaves room for a 5% saving on paper but not at a price a shopper reads easily (…9), so the offer step rightly
-- proposed nothing and the warning could never clear. The store check now asks for a deal only when the minimum for 2
-- pieces leaves at least 7% under the price of 2, which always holds a clean price with a 5% or larger saving.
do $$
declare
  s text := pg_get_functiondef('public.store_check_core(text)'::regprocedure);
  a constant text := $a$2 * coalesce(p.floor_minor, 0) <= floor(2 * p.price_minor * 0.95)$a$;
  b constant text := $b$2 * coalesce(p.floor_minor, 0) <= floor(2 * p.price_minor * 0.93)$b$;
begin
  if position(b in s) > 0 then return; end if;
  if (length(s) - length(replace(s, a, ''))) / length(a) <> 1 then raise exception 'store_check_anchor'; end if;
  execute replace(s, a, b);
end $$;
