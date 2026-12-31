-- Undo of 20270125090000_helper_one_dollar.sql: the paid answers go back to each store's own budget. Before running it, make sure the paid helper is off.
do $$ begin if exists (select 1 from public.assistant_total where switched_on) then raise exception 'the paid helper is on: switch it off first'; end if; end $$;
drop function public.assistant_total_set(boolean, numeric);
drop function public.assistant_total_status();
create or replace function public.assistant_reserve(p_store text, p_estimate_microusd bigint, p_eval boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare p public.shopping_assistant_policy%rowtype; d date := (now() at time zone 'UTC')::date; s public.shopping_assistant_spend%rowtype;
begin
  if auth.role() is distinct from 'service_role' then raise exception using errcode = '42501', message = 'Unauthorized'; end if;
  if p_store is null or p_store not in ('sa','ae','om','eg','iq') or p_estimate_microusd is null or p_estimate_microusd <= 0 or p_estimate_microusd > 100000 then
    return jsonb_build_object('ok', false, 'reason', 'invalid'); end if;
  perform pg_advisory_xact_lock(hashtext('yawmiyati_assistant_budget'), hashtext(p_store));
  select * into p from public.shopping_assistant_policy where store_code = p_store;
  if not found or p.daily_budget_microusd <= 0 then return jsonb_build_object('ok', false, 'reason', 'no_budget'); end if;
  if not coalesce(p_eval, false) then
    if not p.enabled then return jsonb_build_object('ok', false, 'reason', 'disabled'); end if;
    if not public.reserve_shopping_assistant_request(p_store) then return jsonb_build_object('ok', false, 'reason', 'request_cap'); end if;
  end if;
  insert into public.shopping_assistant_spend(store_code, usage_day) values (p_store, d) on conflict do nothing;
  select * into s from public.shopping_assistant_spend where store_code = p_store and usage_day = d for update;
  if s.cost_microusd + s.reserved_microusd + p_estimate_microusd > p.daily_budget_microusd then return jsonb_build_object('ok', false, 'reason', 'budget_spent'); end if;
  update public.shopping_assistant_spend set reserved_microusd = reserved_microusd + p_estimate_microusd where store_code = p_store and usage_day = d;
  return jsonb_build_object('ok', true, 'model', p.model, 'day', d);
end $$;
drop table public.assistant_total;
notify pgrst, 'reload schema';
