-- The helper's paid answers: at most $1 a day for all five stores together (owner, 31 Dec 2026).
-- Every call asks assistant_reserve first and pays its worst case in advance; the one lock for all stores makes two calls at
-- the same moment wait for each other. The limit cannot be set above $1 (a check on the column) and everything is off:
-- the switch for all stores here, each store's own switch and budget, and the function's secret.
create table public.assistant_total (
  only_row boolean primary key default true check (only_row),
  switched_on boolean not null default false,
  daily_microusd bigint not null default 1000000 check (daily_microusd between 0 and 1000000),
  updated_at timestamptz not null default now(),
  updated_by uuid
);
insert into public.assistant_total default values;
alter table public.assistant_total enable row level security;
revoke all on public.assistant_total from public, anon, authenticated;

create or replace function public.assistant_reserve(p_store text, p_estimate_microusd bigint, p_eval boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare p public.shopping_assistant_policy%rowtype; t public.assistant_total%rowtype; d date := (now() at time zone 'UTC')::date;
  s public.shopping_assistant_spend%rowtype; v_all bigint;
begin
  if auth.role() is distinct from 'service_role' then raise exception using errcode = '42501', message = 'Unauthorized'; end if;
  if p_store is null or p_store not in ('sa','ae','om','eg','iq') or p_estimate_microusd is null or p_estimate_microusd <= 0 or p_estimate_microusd > 100000 then
    return jsonb_build_object('ok', false, 'reason', 'invalid'); end if;
  -- One lock for all stores: the sum below is the sum of everything reserved or spent, whoever asked.
  perform pg_advisory_xact_lock(hashtext('yawmiyati_assistant_budget'), 0);
  select * into t from public.assistant_total where only_row;
  if not found then return jsonb_build_object('ok', false, 'reason', 'no_budget'); end if;
  select * into p from public.shopping_assistant_policy where store_code = p_store;
  if not found or p.daily_budget_microusd <= 0 then return jsonb_build_object('ok', false, 'reason', 'no_budget'); end if;
  if not coalesce(p_eval, false) and not (t.switched_on and p.enabled) then return jsonb_build_object('ok', false, 'reason', 'disabled'); end if;
  -- The day of a call that began before midnight still counts today while it is open.
  select coalesce(sum(case when usage_day = d then cost_microusd else 0 end + reserved_microusd), 0) into v_all from public.shopping_assistant_spend where usage_day >= d - 1;
  if v_all + p_estimate_microusd > least(t.daily_microusd, 1000000) then return jsonb_build_object('ok', false, 'reason', 'all_stores_spent'); end if;
  insert into public.shopping_assistant_spend(store_code, usage_day) values (p_store, d) on conflict do nothing;
  select * into s from public.shopping_assistant_spend where store_code = p_store and usage_day = d for update;
  if s.cost_microusd + s.reserved_microusd + p_estimate_microusd > p.daily_budget_microusd then return jsonb_build_object('ok', false, 'reason', 'budget_spent'); end if;
  if not coalesce(p_eval, false) and not public.reserve_shopping_assistant_request(p_store) then return jsonb_build_object('ok', false, 'reason', 'request_cap'); end if;
  update public.shopping_assistant_spend set reserved_microusd = reserved_microusd + p_estimate_microusd where store_code = p_store and usage_day = d;
  return jsonb_build_object('ok', true, 'model', p.model, 'day', d);
end $$;
revoke all on function public.assistant_reserve(text, bigint, boolean) from public, anon, authenticated;
grant execute on function public.assistant_reserve(text, bigint, boolean) to service_role;

-- What the owner sees and sets: one switch and one amount for all stores, never above $1.
create function public.assistant_total_status() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.dashboard_members m where m.user_id = (select auth.uid())) then raise exception 'forbidden' using errcode = '42501'; end if;
  return (select jsonb_build_object('on', t.switched_on, 'limit_usd', round(t.daily_microusd / 1000000.0, 2),
      'spent_today_usd', coalesce((select round(sum(s.cost_microusd) / 1000000.0, 4) from public.shopping_assistant_spend s where s.usage_day = (now() at time zone 'UTC')::date), 0))
    from public.assistant_total t where t.only_row);
end $$;
create function public.assistant_total_set(p_on boolean, p_limit_usd numeric) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  if (select count(distinct m.store_code) from public.dashboard_members m where m.user_id = (select auth.uid())) < 5 then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_limit_usd is null or p_limit_usd < 0 or p_limit_usd > 1 then raise exception 'limit_must_be_0_to_1_usd' using errcode = '22023'; end if;
  update public.assistant_total set switched_on = coalesce(p_on, false), daily_microusd = round(p_limit_usd * 1000000)::bigint, updated_at = now(), updated_by = auth.uid() where only_row;
  return public.assistant_total_status();
end $$;
revoke all on function public.assistant_total_status(), public.assistant_total_set(boolean, numeric) from public, anon;
grant execute on function public.assistant_total_status(), public.assistant_total_set(boolean, numeric) to authenticated;
notify pgrst, 'reload schema';
