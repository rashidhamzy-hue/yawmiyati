-- No proposal waits for the owner because of its own numbers (owner, 4 Dec 2026: approvals are automatic every day).
-- When the database refuses a waiting proposal for something about the offer itself (under Taager's minimum, a loss,
-- not cheaper than singles, a saving too small, dearer per piece than a smaller deal or a pack, ...), the rules reject
-- it; the next day's proposal is worked out again. A proposal that waits on the product's state (not shown, no
-- supplier cost, not started yet) is left as it is and goes live by the rules once that clears.
create or replace function public.brain_offers_apply_rules(p_store text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare o record; f record; v_ok integer := 0; v_left integer := 0; v_no integer := 0; v_on boolean; v_via text;
begin
  select coalesce(offers_by_rules, false) or coalesce(autopilot_enabled, false), case when coalesce(autopilot_enabled, false) then 'autopilot' else 'rules' end
    into v_on, v_via from public.brain_settings where store_code = p_store;
  if not coalesce(v_on, false) then return jsonb_build_object('enabled', false); end if;
  select * into f from public.store_commerce_facts where store_code = p_store;
  for o in select s.id, s.kind, s.title, s.problem, s.profit_full_minor, s.price_minor from public.store_offer_state(p_store) s where s.status = 'proposed' loop
    if o.problem is null and (o.kind = 'free_delivery' or coalesce(o.profit_full_minor, -1) >= coalesce(f.margin_floor_minor, 0)) then
      update public.store_offers set status = 'approved', decided_by = null, decided_at = now(), decided_via = v_via where store_code = p_store and id = o.id and status = 'proposed';
      insert into public.brain_autopilot_log(store_code, kind, ref, title, detail) values (p_store, 'offer', o.id::text, coalesce(o.title, ''),
        jsonb_build_object('offer_kind', o.kind, 'price_minor', o.price_minor, 'profit_full_minor', o.profit_full_minor, 'via', v_via));
      v_ok := v_ok + 1;
    elsif o.problem is null or o.problem not in ('product_not_shown', 'piece_not_shown', 'no_supplier_cost', 'not_started', 'ended', 'no_products_shown', 'no_eligible_products') then
      -- Unsafe by its own numbers (or under the floor at full cost): refused.
      update public.store_offers set status = 'rejected', decided_by = null, decided_at = now(), decided_via = v_via where store_code = p_store and id = o.id and status = 'proposed';
      insert into public.brain_autopilot_log(store_code, kind, ref, title, detail) values (p_store, 'left_for_owner', o.id::text, coalesce(o.title, ''),
        jsonb_build_object('what', 'offer_refused_by_rules', 'why', coalesce(o.problem, 'earns under the floor at full cost')));
      v_no := v_no + 1;
    else
      v_left := v_left + 1;
    end if;
  end loop;
  return jsonb_build_object('enabled', true, 'via', v_via, 'approved', v_ok, 'refused', v_no, 'waiting_on_product', v_left);
end $$;
revoke all on function public.brain_offers_apply_rules(text) from public, anon, authenticated;
grant execute on function public.brain_offers_apply_rules(text) to service_role;
