-- Session 19 (22 Dec 2026): the re-price step reads "delivery included" where the daily loop reads it.
-- brain_daily_listings uses brain_listings.pricing and, when that is empty, the analysis decision. brain_reprice_save looked
-- only at brain_listings.pricing, so for a product never re-priced a change of that flag was dropped as "no change" and the
-- price audit flagged Egypt 515 every night.
create or replace function public.brain_reprice_save(p_store text, p_rows jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare r jsonb; n integer := 0; v_old bigint; v_old_di boolean;
begin
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then raise exception 'invalid_rows' using errcode = '22023'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    select b.price_minor, coalesce((b.pricing->>'delivery_included')::boolean, (a.decision->>'delivery_included')::boolean, false) into v_old, v_old_di
      from public.brain_listings b
      left join public.brain_product_analysis a
        on (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, b.store_code, b.taager_product_id, b.taager_variant_id)
     where b.store_code = p_store and b.listing_id = (r->>'listing_id')::uuid;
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

-- Three UAE products are hidden because Taager's cost now leaves them just under the US$3 floor. A "pause" proposal is left
-- by the nightly rules, so it is decided here through the function that repeats the floor and minimum checks:
-- 9245 to 59 AED and 17317 to 79 AED, both within 40% of Taager's minimum.
do $$
declare v_ids uuid[]; res jsonb;
begin
  select array_agg(p.id) into v_ids from public.brain_reprice_proposals p
    join public.brain_listings b on (b.store_code, b.listing_id) = (p.store_code, p.listing_id)
   where p.store_code = 'ae' and p.status = 'proposed'
     and (b.taager_product_id, p.new_price_minor) in ((9245, 5900), (17317, 7900));
  if v_ids is not null then
    res := public.brain_claude_decide('ae', 'reprice', v_ids, 'approved', null);
    raise notice 's19 ae re-prices: %', res;
  end if;
end $$;

-- 7191: the rule's 49 AED is 69% over Taager's minimum (29), so the price moves to 40 AED (38% over, earns 12 AED).
-- Egypt 6479 (delivery included) earned US$2.94: 499 to 509 EGP earns US$3.15. Each only if price and cost are as read today.
do $$
declare r record; n integer;
begin
  for r in select * from (values ('ae', 7191, 3900::bigint, 4000::bigint, '28', '29'), ('eg', 6479, 49900::bigint, 50900::bigint, '243', '493'))
             as t(store, pid, was, now_at, cost, minimum) loop
    with u as (
      update public.brain_listings b set price_minor = r.now_at, updated_at = now()
       where b.store_code = r.store and b.taager_product_id = r.pid and b.price_minor = r.was
         and exists (select 1 from public.taager_catalog t where (t.market, t.sku) = (b.store_code, b.sku)
                       and t.financials->>'originalPrice' = r.cost and t.financials->>'price' = r.minimum)
      returning b.store_code, b.listing_id, b.variant_id),
    v as (update public.listing_variants x set price_minor = r.now_at from u where (x.store_code, x.id) = (u.store_code, u.variant_id) returning 1),
    p as (update public.brain_reprice_proposals q set status = 'superseded' from u
           where (q.store_code, q.listing_id) = (u.store_code, u.listing_id) and q.status = 'proposed' returning 1),
    d as (update public.store_daily_offers o set status = 'rejected', decided_at = now(), decided_via = 'claude',
                 meta = o.meta || jsonb_build_object('rejected_reason', 'the product was re-priced') from u
           where (o.store_code, o.listing_id) = (u.store_code, u.listing_id) and o.offer_day >= public.store_day(r.store)
             and o.status in ('approved', 'proposed') returning 1)
    select count(*) into n from v;
    raise notice 's19 % %: % price changed', r.store, r.pid, n;
  end loop;
end $$;

select public.brain_daily_rerun('eg');
