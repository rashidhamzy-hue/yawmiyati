-- Session 20 (22 Dec 2026), database diet 2 of 3. Nothing is lost here: supplier_offers.raw was a second copy of what
-- taager_catalog already holds for the same product (listing and detail), and the only steps that read it are
-- those of the WooCommerce source, whose rows are left as they are. The builds stop writing it in the same change (taager-normalize.ts, runner.ts).
-- The table is written again from a copy so that its space (75 MB, of which about 35 MB empty) is given back at once.
do $$
declare n_before bigint; n_after bigint;
begin
  if exists (select 1 from public.brain_runs where status not in ('done', 'awaiting_review', 'failed', 'cancelled')) then
    raise exception 'a build is open: run the diet when it has finished';
  end if;
  lock table public.supplier_offers in access exclusive mode;
  select count(*) into n_before from public.supplier_offers;
  create temp table diet_offers on commit drop as select * from public.supplier_offers;
  update diet_offers o set raw = '{}'::jsonb
   where o.provider = 'taager_api' and exists (select 1 from public.taager_catalog t where t.market = o.store_code and t.sku = o.sku);
  truncate public.supplier_offers;
  insert into public.supplier_offers select * from diet_offers;
  select count(*) into n_after from public.supplier_offers;
  if n_after <> n_before then raise exception 'offers lost: % of %', n_after, n_before; end if;
end $$;
