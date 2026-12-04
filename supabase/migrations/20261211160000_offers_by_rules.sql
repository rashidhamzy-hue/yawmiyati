-- Standing offers go live by the rules, every day (owner, 4 Dec 2026: "dont tell me to approve offers manually, u have
-- to do that automatically everyday"). After the loop (or the "offers" action) proposes, every proposal the database
-- finds safe and that earns the floor at full Taager cost is approved (decided_via 'rules'), exactly the test the
-- autopilot and Claude used by hand. Proposals with a problem stay for the owner. The owner can switch it off per store.
-- Our sets whose pieces do not belong to their theme are taken off by the loop before it proposes (brain_offers_retire),
-- so a corrected set can replace them.

alter table public.brain_settings add column if not exists offers_by_rules boolean not null default true;

alter table public.store_offers drop constraint store_offers_decided_via_check;
alter table public.store_offers add constraint store_offers_decided_via_check
  check (decided_via = any (array['owner', 'autopilot', 'claude', 'rules']));

-- Our live and waiting sets with their pieces' published titles (for the theme check, which lives in the brain code).
create or replace function public.brain_live_sets(p_store text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'title', o.title, 'theme', o.meta->>'theme', 'status', o.status,
      'pieces', (select coalesce(jsonb_agg(coalesce(b.title, '') order by i.ord), '[]'::jsonb)
                   from jsonb_array_elements(o.items) with ordinality i(v, ord)
                   left join public.country_listings b on b.store_code = p_store and b.id = (i.v->>'listing_id')::uuid))), '[]'::jsonb)
    from public.store_offers o where o.store_code = p_store and o.kind = 'bundle' and o.status in ('approved', 'proposed')
$$;
revoke all on function public.brain_live_sets(text) from public, anon, authenticated;
grant execute on function public.brain_live_sets(text) to service_role;

create or replace function public.brain_offers_retire(p_store text, p_ids uuid[], p_why text) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare v integer;
begin
  if p_ids is null or cardinality(p_ids) = 0 then return 0; end if;
  with x as (
    update public.store_offers set status = 'rejected', decided_by = null, decided_at = now(), decided_via = 'rules'
     where store_code = p_store and id = any(p_ids) and kind = 'bundle' and status in ('approved', 'proposed')
    returning id, title)
  insert into public.brain_autopilot_log(store_code, kind, ref, title, detail)
  select p_store, 'left_for_owner', x.id::text, coalesce(x.title, ''), jsonb_build_object('what', 'set_taken_off', 'why', left(coalesce(p_why, ''), 300)) from x;
  get diagnostics v = row_count;
  return v;
end $$;
revoke all on function public.brain_offers_retire(text, uuid[], text) from public, anon, authenticated;
grant execute on function public.brain_offers_retire(text, uuid[], text) to service_role;

create or replace function public.brain_offers_apply_rules(p_store text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare o record; f record; v_ok integer := 0; v_left integer := 0; v_on boolean; v_via text;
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
    else
      v_left := v_left + 1;
    end if;
  end loop;
  return jsonb_build_object('enabled', true, 'via', v_via, 'approved', v_ok, 'left_for_owner', v_left);
end $$;
revoke all on function public.brain_offers_apply_rules(text) from public, anon, authenticated;
grant execute on function public.brain_offers_apply_rules(text) to service_role;

create or replace function public.brain_set_offers_by_rules(p_store text, p_on boolean) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.brain_settings set offers_by_rules = coalesce(p_on, false), updated_at = now() where store_code = p_store;
  if not found then raise exception 'unknown_store' using errcode = '22023'; end if;
  return coalesce(p_on, false);
end $$;
revoke all on function public.brain_set_offers_by_rules(text, boolean) from public, anon, authenticated;
grant execute on function public.brain_set_offers_by_rules(text, boolean) to authenticated;

create or replace function public.brain_offers_by_rules(p_store text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select offers_by_rules from public.brain_settings where store_code = p_store), false);
end $$;
revoke all on function public.brain_offers_by_rules(text) from public, anon, authenticated;
grant execute on function public.brain_offers_by_rules(text) to authenticated;
