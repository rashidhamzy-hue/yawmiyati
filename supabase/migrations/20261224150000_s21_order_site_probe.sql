-- Session 21 (24 Dec 2026): Taager says it added products that never reach the order sites. This asks the daily function for its
-- read-only look at a store's order site (action site_probe); the answer stays a few hours in net._http_response.
create or replace function public.order_site_probe(p_store text, p_skus text[] default '{}') returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_url text; v_secret text; v_id bigint;
begin
  if p_store not in ('sa', 'ae', 'om', 'eg', 'iq') then return null; end if;
  begin
    select decrypted_secret into v_url from vault.decrypted_secrets where name = 'yawmiyati_daily_url';
    select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'yawmiyati_cron_secret';
    if v_url is null or v_secret is null or v_url !~ '^https://' then return null; end if;
    select net.http_post(url := v_url, headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', v_secret),
      body := jsonb_build_object('store', p_store, 'action', 'site_probe', 'skus', to_jsonb(p_skus)), timeout_milliseconds := 90000) into v_id;
  exception when undefined_table or undefined_function or invalid_schema_name or insufficient_privilege then return null; end;
  return v_id;
end $$;
revoke all on function public.order_site_probe(text, text[]) from public, anon, authenticated;
grant execute on function public.order_site_probe(text, text[]) to service_role;
