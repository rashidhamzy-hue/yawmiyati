-- A thin day is topped up the same day (owner, 4 Dec 2026: "no offers are appearing anymore, friday offers").
-- A day's offers are proposed the day before; Friday 4 Dec had one (proposed when prices sat at the lowest allowed),
-- and the home section needs at least 4, so it disappeared. Now the loop (and the scheduler's "daily_topup" action)
-- tops TODAY up from the products that can still carry a real offer, under every rule of a normal day: the inputs
-- for any day (brain_daily_offer_inputs_day), and a save that only ADDS to today (brain_daily_offers_topup); the
-- rules then approve what passes, up to 12 for the day.
do $$
declare s text := pg_get_functiondef('public.brain_daily_offer_inputs(text)'::regprocedure); n text;
begin
  n := replace(s, 'FUNCTION public.brain_daily_offer_inputs(p_store text)', 'FUNCTION public.brain_daily_offer_inputs_day(p_store text, p_day date)');
  n := replace(n, '''target'', jsonb_build_object(''day'', public.store_day(p_store) + 1, ''starts_at'', public.store_day_start(p_store, public.store_day(p_store) + 1),',
                  '''target'', jsonb_build_object(''day'', p_day, ''starts_at'', public.store_day_start(p_store, p_day),');
  n := replace(n, '''ends_at'', public.store_day_start(p_store, public.store_day(p_store) + 2)),', '''ends_at'', public.store_day_start(p_store, p_day + 1)),');
  if position('brain_daily_offer_inputs_day' in n) = 0 or position('p_day + 1' in n) = 0 or position('''day'', p_day,' in n) = 0 then
    raise exception 'brain_daily_offer_inputs_day could not be derived'; end if;
  execute n;
end $$;
revoke all on function public.brain_daily_offer_inputs_day(text, date) from public, anon, authenticated;
grant execute on function public.brain_daily_offer_inputs_day(text, date) to service_role;

create or replace function public.brain_daily_offers_topup(p_store text, p_proposals jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare p jsonb; v_day date := public.store_day(p_store); v_saved integer := 0; v_pos integer;
begin
  if jsonb_typeof(p_proposals) <> 'array' or jsonb_array_length(p_proposals) > 24 then raise exception 'invalid_proposals' using errcode = '22023'; end if;
  select coalesce(max(position), 0) into v_pos from public.store_daily_offers where store_code = p_store and offer_day = v_day;
  for p in select * from jsonb_array_elements(p_proposals) loop
    v_pos := v_pos + 1;
    insert into public.store_daily_offers(store_code, offer_day, kind, listing_id, quantity, price_minor, position, meta)
    values (p_store, v_day, p->>'kind', (p->>'listing_id')::uuid, coalesce((p->>'quantity')::integer, 1), (p->>'price_minor')::numeric::bigint, v_pos,
            case when jsonb_typeof(p->'meta') = 'object' then p->'meta' else '{}'::jsonb end)
    on conflict (store_code, offer_day, listing_id) do nothing;
    if found then v_saved := v_saved + 1; end if;
  end loop;
  return jsonb_build_object('day', v_day, 'saved', v_saved);
end $$;
revoke all on function public.brain_daily_offers_topup(text, jsonb) from public, anon, authenticated;
grant execute on function public.brain_daily_offers_topup(text, jsonb) to service_role;
