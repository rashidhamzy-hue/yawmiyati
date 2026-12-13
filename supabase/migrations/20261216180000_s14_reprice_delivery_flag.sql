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

-- Then one more by-hand Saudi nightly run, so the held delivery-flag changes are proposed, applied by the rules and audited.
select public.brain_daily_rerun('sa');
