-- Session 14 (13 Dec 2026): a re-price that keeps the price but changes whether delivery is inside it was never saved.
-- brain_reprice_save inserted a proposal only when the new price differed from the old one; the rule's decision to
-- stop (or start) carrying the delivery fee inside the same price was dropped, and the price audit flagged the same
-- 44 Saudi products every night ("rule wants another price") once Souq Waffar's delivered totals were counted.
-- A change of the delivery flag is now a proposal like a change of price; brain_reprice_apply_rules already writes the
-- new pricing (with its delivery flag) when it applies one.
create or replace function public.brain_reprice_save(p_store text, p_rows jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare r jsonb; n integer := 0; v_old bigint; v_old_di boolean;
begin
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then raise exception 'invalid_rows' using errcode = '22023'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    select b.price_minor, coalesce((b.pricing->>'delivery_included')::boolean, false) into v_old, v_old_di
      from public.brain_listings b where b.store_code = p_store and b.listing_id = (r->>'listing_id')::uuid;
    if v_old is null then continue; end if;
    update public.brain_reprice_proposals set status = 'superseded'
     where store_code = p_store and listing_id = (r->>'listing_id')::uuid and status = 'proposed';
    if r->>'action' in ('change', 'pause')
       and (r->>'new_price_minor' is null or (r->>'new_price_minor')::bigint <> v_old
            or (r->>'action' = 'change' and jsonb_typeof(r->'pricing'->'delivery_included') = 'boolean'
                and (r->'pricing'->>'delivery_included')::boolean <> v_old_di)) then
      insert into public.brain_reprice_proposals(store_code, listing_id, action, old_price_minor, new_price_minor, reason, pricing)
      values (p_store, (r->>'listing_id')::uuid, r->>'action', v_old, (r->>'new_price_minor')::bigint, left(r->>'reason', 500), coalesce(r->'pricing', '{}'::jsonb));
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;
revoke all on function public.brain_reprice_save(text, jsonb) from public, anon, authenticated;
grant execute on function public.brain_reprice_save(text, jsonb) to service_role;

-- Two of our sets now earn less than one sale of their best piece after today's re-prices (deal_earns_less_than_single):
-- «للطفل ووالديه» at 290 SAR and «روتين العناية بالبشرة» at 219 SAR. Refused; the nightly proposes sets that pay.
update public.store_offers set status = 'rejected', decided_via = 'claude', decided_at = now(),
       meta = coalesce(meta, '{}'::jsonb) || jsonb_build_object('reason', 'Session 14: earns less than one sale of its best piece after the 13 Dec re-prices')
 where store_code = 'sa' and kind = 'bundle' and status = 'approved' and id in ('46844e19-efb8-4c53-9af3-190bd0bf9d0e', 'dd592fc7-9a8e-4205-854e-8ba7ab221ecc');

-- Then one more by-hand Saudi nightly run, so the held delivery-flag changes are proposed, applied by the rules and audited.
select public.brain_daily_rerun('sa');
