-- WooCommerce's approval screen posts the same new key to our callback twice (seen 7 Dec, UAE link: 200 then 403
-- within the same second). The second post was refused because the link is single use, and WooCommerce showed the
-- owner "unable to send the consumer data" although the key had been stored. A repeat of the SAME key for the same
-- market within 5 minutes of the link's use is now answered true; anything else on a used link is still refused.
create or replace function public.woo_connect_finish(p_store text, p_token uuid, p_key text, p_secret text, p_permissions text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare r record; v_name text; v_val text; v_id uuid;
begin
  select * into r from public.woo_connect_requests where token = p_token for update;
  if r is null or r.store_code <> p_store then return false; end if;
  if r.used_at is not null then
    return r.used_at > now() - interval '5 minutes'
       and exists (select 1 from vault.decrypted_secrets where name = 'woo_' || p_store || '_key' and decrypted_secret = p_key)
       and exists (select 1 from vault.decrypted_secrets where name = 'woo_' || p_store || '_secret' and decrypted_secret = p_secret);
  end if;
  if r.created_at < now() - interval '30 minutes' then return false; end if;
  if p_key !~ '^ck_[0-9a-f]{40}$' or p_secret !~ '^cs_[0-9a-f]{40}$' then return false; end if;
  update public.woo_connect_requests set used_at = now() where token = p_token;
  foreach v_name in array array['url','key','secret'] loop
    v_val := case v_name when 'url' then public.woo_site_url(p_store) when 'key' then p_key else p_secret end;
    select id into v_id from vault.secrets where name = 'woo_' || p_store || '_' || v_name;
    if v_id is null then perform vault.create_secret(v_val, 'woo_' || p_store || '_' || v_name, 'WooCommerce connector (' || p_store || ')');
    else perform vault.update_secret(v_id, v_val); end if;
  end loop;
  insert into public.woo_connections(store_code, site_url, key_permissions, connected_by, connected_at)
  values (p_store, public.woo_site_url(p_store), p_permissions, r.created_by, now())
  on conflict (store_code) do update set site_url = excluded.site_url, key_permissions = excluded.key_permissions, connected_by = excluded.connected_by, connected_at = now();
  return true;
end $$;
revoke all on function public.woo_connect_finish(text, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.woo_connect_finish(text, uuid, text, text, text) to service_role;
