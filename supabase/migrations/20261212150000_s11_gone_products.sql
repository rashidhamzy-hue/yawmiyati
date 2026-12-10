-- Session 11 (10 Dec 2026): the "Taager no longer lists this product" retire cards in the owner's queue.
-- 20261212140000 checked them against taager_catalog.orderable, which a sync never sets back to false for a product
-- that simply stops appearing; so it retired none. Judged here by the sync itself: a product Taager listed in an
-- earlier sync but not in the store's latest sync (synced_at older than that sync's day) is gone, and its card is
-- applied with brain_retire_listing. A product the latest sync still lists (Oman's rice cooker, synced 10 Dec) keeps
-- its place: its card is closed as rejected. A test database without these rows changes nothing.
do $$
declare p record; v_last date; v_seen date; n_ret integer := 0; n_kept integer := 0;
begin
  for p in select d.id, d.store_code, d.ref, b.sku from public.brain_daily_proposals d
             join public.brain_listings b on b.store_code = d.store_code and b.listing_id::text = d.ref
            where d.status = 'proposed' and d.kind = 'retire_product' loop
    select max(synced_at)::date into v_last from public.taager_catalog where market = p.store_code;
    select max(synced_at)::date into v_seen from public.taager_catalog where market = p.store_code and sku = p.sku;
    if v_seen is null or v_seen < v_last then
      if not exists (select 1 from public.brain_listings where store_code = p.store_code and listing_id = p.ref::uuid and paused->>'kind' = 'retired') then
        perform public.brain_retire_listing(p.store_code, array[p.ref::uuid],
          format('Session 11: Taager no longer lists this product (last seen in a sync on %s; latest sync %s).', v_seen, v_last));
      end if;
      update public.brain_daily_proposals set status = 'done', decided_at = now() where id = p.id;
      n_ret := n_ret + 1;
    else
      update public.brain_daily_proposals set status = 'rejected', decided_at = now() where id = p.id;
      n_kept := n_kept + 1;
    end if;
  end loop;
  raise notice 's11 gone products: % retired, % kept (still in the latest sync)', n_ret, n_kept;
end $$;
