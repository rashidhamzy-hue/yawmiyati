-- 5 Dec 2026: the morning brief still listed "1 price change to approve": re-price proposals were only saved, and only
-- the owner's button in /admin applied them. Owner (2 Dec): stop asking him to approve; Claude decides by the rules.
-- Every morning the loop now applies the proposals itself, with exactly the checks the owner's button makes (never under
-- Taager's minimum until its discounts are proven, never under the US$5 profit floor). A proposal whose old price is no
-- longer the product's price is superseded; an unsafe one is refused and logged. "Pause" proposals stay for review.
-- The owner's switch is brain_settings.reprices_by_rules (on by default), like offers_by_rules.

alter table public.brain_settings add column if not exists reprices_by_rules boolean not null default true;

alter table public.brain_reprice_proposals drop constraint if exists brain_reprice_proposals_decided_via_check;
alter table public.brain_reprice_proposals add constraint brain_reprice_proposals_decided_via_check
  check (decided_via = any (array['owner', 'autopilot', 'claude', 'rules']));

create or replace function public.brain_reprice_apply_rules(p_store text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare p record; v_cost bigint; v_floor bigint; v_now bigint; v_on boolean; f public.store_commerce_facts;
  v_ok integer := 0; v_no integer := 0; v_stale integer := 0; v_left integer := 0;
begin
  select coalesce(reprices_by_rules, false) into v_on from public.brain_settings where store_code = p_store;
  if not coalesce(v_on, false) then return jsonb_build_object('enabled', false); end if;
  select * into f from public.store_commerce_facts where store_code = p_store;
  for p in select * from public.brain_reprice_proposals x where x.store_code = p_store and x.status = 'proposed' order by x.created_at for update loop
    if p.action <> 'change' then v_left := v_left + 1; continue; end if;
    select b.price_minor into v_now from public.brain_listings b where b.store_code = p_store and b.listing_id = p.listing_id;
    if v_now is distinct from p.old_price_minor then
      update public.brain_reprice_proposals set status = 'superseded', decided_at = now(), decided_via = 'rules' where id = p.id;
      v_stale := v_stale + 1; continue;
    end if;
    select c.cost_minor, c.floor_minor into v_cost, v_floor from public.store_listing_costs(p_store) c where c.listing_id = p.listing_id;
    if p.new_price_minor is null or v_cost is null or (p.new_price_minor < coalesce(v_floor, 0) and not coalesce(f.taager_discounts_proven, false))
       or public.store_profit(p.new_price_minor, v_cost, v_floor, f.vat_added_profit_bps) - f.undelivered_cost_minor < f.margin_floor_minor then
      update public.brain_reprice_proposals set status = 'rejected', decided_at = now(), decided_via = 'rules' where id = p.id;
      insert into public.brain_autopilot_log(store_code, kind, ref, title, detail) values (p_store, 'left_for_owner', p.id::text, '',
        jsonb_build_object('what', 'price_refused_by_rules', 'listing_id', p.listing_id, 'old_price_minor', p.old_price_minor, 'new_price_minor', p.new_price_minor));
      v_no := v_no + 1; continue;
    end if;
    update public.brain_listings b set price_minor = p.new_price_minor, pricing = p.pricing, updated_at = now()
     where b.store_code = p_store and b.listing_id = p.listing_id;
    update public.listing_variants v set price_minor = p.new_price_minor
      from public.brain_listings b where b.store_code = p_store and b.listing_id = p.listing_id and (v.store_code, v.id) = (b.store_code, b.variant_id);
    update public.brain_reprice_proposals set status = 'approved', decided_at = now(), decided_via = 'rules' where id = p.id;
    insert into public.brain_autopilot_log(store_code, kind, ref, title, detail) values (p_store, 'price_change', p.listing_id::text, '',
      jsonb_build_object('listing_id', p.listing_id, 'old_price_minor', p.old_price_minor, 'new_price_minor', p.new_price_minor, 'reason', p.reason, 'via', 'rules'));
    v_ok := v_ok + 1;
  end loop;
  return jsonb_build_object('enabled', true, 'applied', v_ok, 'refused', v_no, 'superseded', v_stale, 'left', v_left);
end $$;
revoke all on function public.brain_reprice_apply_rules(text) from public, anon, authenticated;
grant execute on function public.brain_reprice_apply_rules(text) to service_role;
