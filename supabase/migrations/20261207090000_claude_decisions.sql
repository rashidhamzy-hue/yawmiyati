-- 2 Dec 2026, owner: "when you are sure, you approve." Claude approves through the server with the SAME safety checks
-- as the owner's buttons, and every decision is recorded as made by Claude (decided_via = 'claude', no owner id), so
-- the owner page and the audit never show an owner decision the owner did not make.
--   brain_claude_decide(store, kind, ids, decision, day)
--     kind 'offer'   : standing offers (quantity deals, sets, delivery included, free delivery, sales); an offer with a
--                      problem is never approved (as brain_offer_decide)
--     kind 'reprice' : price proposals; a new price that would not earn the margin floor is skipped (as brain_reprice_decide)
--     kind 'daily'   : one day's daily offers; problems skipped, at most 12 a day (as brain_daily_offers_decide)
--   brain_set_monthly_budget_core(usd) : the monthly AI budget the owner asked for.
-- Service role only (scheduler / Claude's server calls); members keep their own functions.

alter table public.store_offers add column if not exists decided_via text;
alter table public.brain_reprice_proposals add column if not exists decided_via text;
do $$
declare c record;
begin
  for c in select conname from pg_constraint where conrelid = 'public.store_daily_offers'::regclass and pg_get_constraintdef(oid) ilike '%decided_via%' loop
    execute format('alter table public.store_daily_offers drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.store_daily_offers add constraint store_daily_offers_decided_via_check check (decided_via in ('owner', 'autopilot', 'claude'));
alter table public.store_offers drop constraint if exists store_offers_decided_via_check;
alter table public.store_offers add constraint store_offers_decided_via_check check (decided_via in ('owner', 'autopilot', 'claude'));
alter table public.brain_reprice_proposals drop constraint if exists brain_reprice_proposals_decided_via_check;
alter table public.brain_reprice_proposals add constraint brain_reprice_proposals_decided_via_check check (decided_via in ('owner', 'autopilot', 'claude'));

create or replace function public.brain_claude_decide(p_store text, p_kind text, p_ids uuid[], p_decision text, p_day date default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare o record; p record; f public.store_commerce_facts; v_cost bigint; v_floor bigint;
  v_done integer := 0; v_unsafe integer := 0; v_have integer; v_skipped jsonb := '[]'::jsonb;
begin
  if p_decision not in ('approved', 'rejected') then raise exception 'invalid_decision' using errcode = '22023'; end if;
  if p_ids is null or cardinality(p_ids) = 0 then raise exception 'ids_required' using errcode = '22023'; end if;
  if p_kind = 'offer' then
    for o in select s.id, s.problem from public.store_offer_state(p_store) s where s.id = any(p_ids) loop
      if p_decision = 'approved' and o.problem is not null and o.problem <> 'not_started' then
        v_unsafe := v_unsafe + 1; v_skipped := v_skipped || jsonb_build_object('id', o.id, 'problem', o.problem); continue;
      end if;
      update public.store_offers set status = p_decision, decided_by = null, decided_at = now(), decided_via = 'claude'
       where store_code = p_store and id = o.id;
      v_done := v_done + 1;
    end loop;
  elsif p_kind = 'reprice' then
    select * into f from public.store_commerce_facts where store_code = p_store;
    for p in select * from public.brain_reprice_proposals x
              where x.store_code = p_store and x.status = 'proposed' and x.id = any(p_ids) for update loop
      if p_decision = 'approved' then
        select c.cost_minor, c.floor_minor into v_cost, v_floor from public.store_listing_costs(p_store) c where c.listing_id = p.listing_id;
        if p.new_price_minor is null or v_cost is null
           or public.store_profit(p.new_price_minor, v_cost, v_floor, f.vat_added_profit_bps) - f.undelivered_cost_minor < f.margin_floor_minor then
          v_unsafe := v_unsafe + 1; v_skipped := v_skipped || jsonb_build_object('id', p.id, 'problem', 'under_margin_floor'); continue;
        end if;
        update public.brain_listings b set price_minor = p.new_price_minor, pricing = p.pricing, updated_at = now()
         where b.store_code = p_store and b.listing_id = p.listing_id;
        update public.listing_variants v set price_minor = p.new_price_minor
          from public.brain_listings b where b.store_code = p_store and b.listing_id = p.listing_id and (v.store_code, v.id) = (b.store_code, b.variant_id);
      end if;
      update public.brain_reprice_proposals set status = p_decision, decided_by = null, decided_at = now(), decided_via = 'claude' where id = p.id;
      v_done := v_done + 1;
    end loop;
  elsif p_kind = 'daily' then
    if p_day is null or p_day < public.store_day(p_store) then raise exception 'day_is_over' using errcode = '22023'; end if;
    select count(*) into v_have from public.store_daily_offers where store_code = p_store and offer_day = p_day and status = 'approved';
    for o in select s.id, s.status, s.problem from public.store_daily_offer_state(p_store, p_day, p_day) s where s.id = any(p_ids) order by s.position loop
      if p_decision = 'approved' and (o.problem is not null or (o.status <> 'approved' and v_have >= 12)) then
        v_unsafe := v_unsafe + 1; v_skipped := v_skipped || jsonb_build_object('id', o.id, 'problem', coalesce(o.problem, 'twelve_a_day')); continue;
      end if;
      if p_decision = 'approved' and o.status <> 'approved' then v_have := v_have + 1; end if;
      update public.store_daily_offers set status = p_decision, decided_by = null, decided_at = now(), decided_via = 'claude'
       where store_code = p_store and id = o.id;
      v_done := v_done + 1;
    end loop;
  else
    raise exception 'invalid_kind' using errcode = '22023';
  end if;
  return jsonb_build_object('kind', p_kind, 'decision', p_decision, 'changed', v_done, 'not_safe', v_unsafe, 'skipped', v_skipped);
end $$;

create or replace function public.brain_set_monthly_budget_core(p_usd numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if p_usd is null or p_usd < 0 or p_usd > 1000 then raise exception 'The monthly AI budget must be between $0 and $1,000'; end if;
  update public.brain_budget set monthly_limit_microusd = round(p_usd * 1000000)::bigint, updated_by = null, updated_at = now() where id;
  return public.brain_budget_state_core();
end $$;

revoke all on function public.brain_claude_decide(text, text, uuid[], text, date) from public, anon, authenticated;
revoke all on function public.brain_set_monthly_budget_core(numeric) from public, anon, authenticated;
grant execute on function public.brain_claude_decide(text, text, uuid[], text, date) to service_role;
grant execute on function public.brain_set_monthly_budget_core(numeric) to service_role;
