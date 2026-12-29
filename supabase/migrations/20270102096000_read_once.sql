-- The nightly work of Saudi Arabia passed the function's 150 seconds on 29 December 2026 (it was 89 s the night before): Taager's
-- offers gave it about 1,000 quantity prices, and every read of the loop worked out the store's costs and offers again, some twice.
-- `store_read_once` works those out once, exactly as the refresh of the prepared copy does (public_snapshot_refresh), answers
-- every question asked from them, and clears them. The answers are the same as those of the functions themselves
-- (docs/read-once-test.sql). Nothing a visitor reads changes, and no price or offer is touched.
create function public.store_read_once(p_store text, p_what text[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_what text; v_one jsonb; v_all jsonb := '{}'::jsonb; t text;
  v_known constant text[] := array['price_audit_input_core', 'brain_daily_offer_inputs', 'brain_deal_inputs', 'brain_bundle_inputs', 'brain_offer_inputs_core', 'brain_daily_offers_brief', 'store_check_core'];
begin
  if not exists (select 1 from public.stores s where s.code = p_store) then raise exception 'unknown store' using errcode = '22023'; end if;
  if coalesce(cardinality(p_what), 0) = 0 or not p_what <@ v_known then raise exception 'unknown_question' using errcode = '22023'; end if;
  foreach t in array array['daily', 'perks', 'quantity', 'costs', 'offers', 'state'] loop
    execute format('delete from public.%I where store_code = $1', 'snapshot_work_' || t) using p_store;
  end loop;
  insert into public.snapshot_work_state select p_store, row_number() over (), x.* from public.store_listing_family_rows_compute(p_store) x;
  perform set_config('yawmiyati.snapshot_build', p_store, true);
  insert into public.snapshot_work_costs select p_store, row_number() over (), x.* from public.store_listing_costs_compute(p_store) x;
  insert into public.snapshot_work_offers select p_store, row_number() over (), x.* from public.store_offer_state_compute(p_store) x;
  insert into public.snapshot_work_daily select p_store, row_number() over (), x.* from public.store_daily_live_compute(p_store) x;
  insert into public.snapshot_work_perks select p_store, x.* from public.store_listing_perks_compute(p_store) x;
  insert into public.snapshot_work_quantity select p_store, x.* from public.store_quantity_offers_compute(p_store) x;
  foreach v_what in array p_what loop
    execute format('select public.%I($1)', v_what) into v_one using p_store;
    v_all := v_all || jsonb_build_object(v_what, v_one);
  end loop;
  perform set_config('yawmiyati.snapshot_build', '', true);
  foreach t in array array['daily', 'perks', 'quantity', 'costs', 'offers', 'state'] loop
    execute format('delete from public.%I where store_code = $1', 'snapshot_work_' || t) using p_store;
  end loop;
  return v_all;
end $$;
revoke all on function public.store_read_once(text, text[]) from public, anon, authenticated;
grant execute on function public.store_read_once(text, text[]) to service_role;
