-- Session 19 (22 Dec 2026), UAE 6907 (pedal exerciser): "للمستخدمة" addressed only women; the store is for everyone.
do $$
declare b public.brain_listings%rowtype; c jsonb; was integer;
begin
  select * into b from public.brain_listings where store_code = 'ae' and taager_product_id = 6907;
  if not found then raise notice 'listing not in this database'; return; end if;
  was := b.price_minor;
  select replace(a.content::text, 'للمستخدمة', 'للمستخدم')::jsonb into c from public.brain_product_analysis a
   where (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, b.store_code, b.taager_product_id, b.taager_variant_id);
  perform public.brain_revise_page_core('ae', b.listing_id, c);
  if (select price_minor from public.brain_listings where store_code = 'ae' and listing_id = b.listing_id) <> was then
    raise exception 'the price moved with the page';
  end if;
end $$;
