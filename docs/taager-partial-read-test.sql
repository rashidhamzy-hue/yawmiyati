-- Rollback-only fixture test for supabase/migrations/20261218108000_taager_partial_read_not_full.sql.
-- Proves: a read whose file reports errors is stored as partial even when "full read" is ticked; a ticked read far
-- smaller than the last full read becomes partial when it finishes; a clean read of normal size stays full; and a
-- partial read does not hide products the earlier full read contained.
begin;
do $$
declare u uuid; f0 uuid; b1 uuid; b2 uuid; b3 uuid; ok boolean; fin jsonb := '{"price":140,"originalPrice":77,"profit":63}';
  rows10 jsonb;
begin
 select user_id into u from public.dashboard_members where store_code='om' limit 1;
 if u is null then select user_id into u from public.dashboard_members limit 1; end if;
 if u is null then raise exception 'No staging owner'; end if;
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
 if not public.brain_is_member('om') then raise exception 'setup: owner is not a member of om'; end if;

 select jsonb_agg(jsonb_build_object('sku','PRT'||g,'product_id',(900000500+g)::text,'name','x','listing',jsonb_build_object('financials',fin)))
   into rows10 from generate_series(1,10) g;
 -- Start from no earlier full read in this store (rolled back).
 update public.taager_sync_batches set is_full=false where market='om';

 -- A clean full read of 10 products is the baseline.
 f0 := public.taager_import_begin('om', jsonb_build_object('finished_at', now() - interval '9 minutes') || '{"country":"OMN","is_full":true,"errors":[]}'::jsonb);
 perform public.taager_import_rows('om', f0, rows10);
 perform public.taager_import_finish('om', f0);
 if not (select is_full from public.taager_sync_batches where id=f0) then raise exception 'a clean read of normal size must stay full'; end if;

 -- Ticked "full", but the file reports a read error: partial.
 b1 := public.taager_import_begin('om', jsonb_build_object('finished_at', now() - interval '8 minutes') || '{"country":"OMN","is_full":true,"errors":[{"page":34,"status":"network"}]}'::jsonb);
 if (select is_full from public.taager_sync_batches where id=b1) then raise exception 'a read with errors was stored as full'; end if;
 perform public.taager_import_rows('om', b1, rows10 - 9 - 8 - 7 - 6 - 5 - 4 - 3 - 2);
 perform public.taager_import_finish('om', b1);
 if (select is_full from public.taager_sync_batches where id=b1) then raise exception 'a read with errors finished as full'; end if;

 -- Ticked "full", no errors, but 2 of 10 products: partial when it finishes.
 b2 := public.taager_import_begin('om', jsonb_build_object('finished_at', now() - interval '7 minutes') || '{"country":"OMN","is_full":true,"errors":[]}'::jsonb);
 perform public.taager_import_rows('om', b2, rows10 - 9 - 8 - 7 - 6 - 5 - 4 - 3 - 2);
 perform public.taager_import_finish('om', b2);
 if (select is_full from public.taager_sync_batches where id=b2) then raise exception 'a read of 2 of 10 products finished as full'; end if;

 -- The products the small reads never reached are still counted as seen in the last full read.
 select (select id from public.taager_sync_batches where market='om' and is_full and completed_at is not null order by completed_at desc limit 1) = f0 into ok;
 if not ok then raise exception 'the last full read should still be the clean one'; end if;

 -- A clean read of 9 of 10 (90%) stays full.
 b3 := public.taager_import_begin('om', jsonb_build_object('finished_at', now() - interval '6 minutes') || '{"country":"OMN","is_full":true,"errors":[]}'::jsonb);
 perform public.taager_import_rows('om', b3, rows10 - 9);
 perform public.taager_import_finish('om', b3);
 if not (select is_full from public.taager_sync_batches where id=b3) then raise exception 'a clean read of 90 percent must stay full'; end if;
 raise notice 'taager-partial-read: all assertions passed';
end $$;
rollback;
