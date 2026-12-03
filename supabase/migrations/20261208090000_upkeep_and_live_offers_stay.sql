-- 3 Dec 2026 (Claude). Two rules.
--
-- 1. A live offer that is still safe stays live. The 3 a.m. proposer worked out a new free-delivery threshold (300 SAR
--    instead of the approved 350) and the save put the approved rule back to "proposed": free delivery went OFF on the
--    Saudi store until someone approved again. The same happened to any quantity deal, set, sale or delivery-included
--    price whose sum moved by a riyal. Now a proposal replaces an offer only when that offer is not approved, or when
--    it has a problem (every read re-checks safety, so an unsafe approved offer already switches itself off). A
--    re-proposed row also forgets who decided it (decided_via), so the owner page never shows "approved by Claude" on a
--    proposal.
--
-- 2. Hourly upkeep (the shopper-review loop no longer waits for 3 a.m.): at :05 the review reads every page new or
--    changed since its last review (at most 8 per store per hour); at :35 up to 2 flagged pages are rewritten and
--    reviewed again at once (the "revise" action). Both skip 03:xx UTC (daily loop) and stores with no published
--    product, and the monthly AI budget stops both.

create or replace function public.brain_offer_replaceable(p_store text, p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.store_offers o where o.id = p_id and o.store_code = p_store and o.status = 'approved')
      or exists (select 1 from public.store_offer_state(p_store) s where s.id = p_id and s.problem is not null and s.problem <> 'not_started');
$$;
revoke all on function public.brain_offer_replaceable(text, uuid) from public, anon, authenticated;

do $$
declare
  v_def text := pg_get_functiondef('public.brain_offers_save(text, jsonb)'::regprocedure);
  v_member constant text := $q$  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
$q$;
begin
  if regexp_count(v_def, 'where (public\.store_offers\.[^;]*);') <> 5 then raise exception 'offer_where_clauses_not_found'; end if;
  if regexp_count(v_def, 'decided_by = null, decided_at = null') <> 5 then raise exception 'offer_decided_not_found'; end if;
  v_def := regexp_replace(v_def, 'where (public\.store_offers\.[^;]*);', 'where public.brain_offer_replaceable(p_store, public.store_offers.id) and (\1);', 'g');
  v_def := replace(v_def, 'decided_by = null, decided_at = null', 'decided_by = null, decided_at = null, decided_via = null');
  execute v_def;
  -- The service-role copy used by the daily loop, made again from the new definition (as in 20261206110000).
  if (length(v_def) - length(replace(v_def, v_member, ''))) / length(v_member) <> 1 then raise exception 'membership_check_not_found_exactly_once'; end if;
  v_def := replace(v_def, v_member, '');
  v_def := regexp_replace(v_def, 'FUNCTION public\.brain_offers_save\(', 'FUNCTION public.brain_offers_save_core(');
  execute v_def;
end $$;
revoke all on function public.brain_offers_save_core(text, jsonb) from public, anon, authenticated;
grant execute on function public.brain_offers_save_core(text, jsonb) to service_role;

create or replace function public.brain_upkeep_kick(p_action text) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare v_url text; v_secret text; s record; n integer := 0;
begin
  if p_action not in ('review', 'revise') then raise exception 'invalid_action' using errcode = '22023'; end if;
  begin
    select decrypted_secret into v_url from vault.decrypted_secrets where name = 'yawmiyati_daily_url';
    select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'yawmiyati_cron_secret';
  exception when undefined_table or invalid_schema_name or insufficient_privilege then return 0; end;
  if v_url is null or v_secret is null or v_url !~ '^https://' then return 0; end if;
  for s in select b.store_code from public.brain_settings b
            where b.daily_loop_enabled is not false
              and exists (select 1 from public.country_listings c where c.store_code = b.store_code and c.status = 'published')
            order by b.store_code loop
    perform net.http_post(url := v_url, headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', v_secret),
      body := case when p_action = 'review'
                then jsonb_build_object('store', s.store_code, 'action', 'review', 'stale_only', true, 'act', true, 'limit', 8)
                else jsonb_build_object('store', s.store_code, 'action', 'revise', 'limit', 2) end,
      timeout_milliseconds := 150000);
    n := n + 1;
  end loop;
  return n;
exception when undefined_function or invalid_schema_name then return 0;
end $$;
revoke all on function public.brain_upkeep_kick(text) from public, anon, authenticated;

do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    perform cron.schedule('yawmiyati-upkeep-review', '5 0-2,4-23 * * *', $c$select public.brain_upkeep_kick('review');$c$);
    perform cron.schedule('yawmiyati-upkeep-revise', '35 0-2,4-23 * * *', $c$select public.brain_upkeep_kick('revise');$c$);
  end if;
end $$;
