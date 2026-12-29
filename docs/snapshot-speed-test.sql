-- How long a refresh of each store's prepared copy takes, step by step. Rollback only: nothing here stays.
-- Run it with Staging SQL when nothing else works on the database. The answer is one line per store, in milliseconds.
begin;
create temp table speed(store text, steps jsonb);
do $$
declare v_s text; t timestamptz; o jsonb; v_all timestamptz; q text; k text;
begin
  foreach v_s in array array['sa','eg'] loop
    o := '{}'; v_all := clock_timestamp();
    insert into public.snapshot_work_state select v_s, row_number() over (), x.* from public.store_listing_family_rows_compute(v_s) x;
    o := o || jsonb_build_object('state', round(extract(epoch from clock_timestamp() - v_all) * 1000));
    perform set_config('yawmiyati.snapshot_build', v_s, true);
    foreach k in array array['costs','offers','daily','perks','quantity','pages','colours','moves','catalog','store_offers','daily_offers'] loop
      t := clock_timestamp();
      q := case k when 'costs' then 'insert into public.snapshot_work_costs select $1, row_number() over (), x.* from public.store_listing_costs_compute($1) x'
        when 'offers' then 'insert into public.snapshot_work_offers select $1, row_number() over (), x.* from public.store_offer_state_compute($1) x'
        when 'daily' then 'insert into public.snapshot_work_daily select $1, row_number() over (), x.* from public.store_daily_live_compute($1) x'
        when 'perks' then 'insert into public.snapshot_work_perks select $1, x.* from public.store_listing_perks_compute($1) x'
        when 'quantity' then 'insert into public.snapshot_work_quantity select $1, x.* from public.store_quantity_offers_compute($1) x'
        when 'pages' then 'select count(x.page) from public.public_product_pages_live($1) x'
        when 'colours' then 'select count(*) from public.store_colour_rows($1) x'
        when 'moves' then 'select count(*) from public.public_listing_moves_live($1) x'
        when 'catalog' then 'select count(to_jsonb(x)) from public.public_catalog_live($1) x'
        when 'store_offers' then 'select public.public_store_offers_live($1)'
        when 'daily_offers' then 'select public.public_daily_offers_live($1)' end;
      execute q using v_s;
      o := o || jsonb_build_object(k, round(extract(epoch from clock_timestamp() - t) * 1000));
    end loop;
    perform set_config('yawmiyati.snapshot_build', '', true);
    delete from public.snapshot_work_state where store_code = v_s; delete from public.snapshot_work_costs where store_code = v_s;
    delete from public.snapshot_work_offers where store_code = v_s; delete from public.snapshot_work_daily where store_code = v_s;
    delete from public.snapshot_work_perks where store_code = v_s; delete from public.snapshot_work_quantity where store_code = v_s;
    o := o || jsonb_build_object('all', round(extract(epoch from clock_timestamp() - v_all) * 1000));
    -- The real refresh, twice: what it needs beyond the steps above is writing the copy.
    for i in 1..2 loop
      t := clock_timestamp(); perform public.public_snapshot_refresh(v_s);
      o := o || jsonb_build_object('refresh' || i, round(extract(epoch from clock_timestamp() - t) * 1000));
    end loop;
    insert into speed values (v_s, o);
  end loop;
end $$;
select string_agg(store || ' ' || (select string_agg(k || ' ' || v, ' ' order by v::numeric desc) from jsonb_each_text(steps) x(k, v) where v::numeric > 100), ' / ' order by store desc) as ms from speed;
rollback;
