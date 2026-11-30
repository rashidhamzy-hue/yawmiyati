-- One-click link between a market's hidden WooCommerce connector site and our backend (30 Nov 2026).
-- The owner presses "Connect the order system" in /admin; WooCommerce asks him to approve; WooCommerce then sends a
-- read/write REST key straight to our function `yawmiyati-woo-connect`, which stores it in Vault. Nobody copies a key.
-- The site address is fixed per market (never taken from the request). Keys never leave the database except to
-- server functions (service role). The old WOO_<MKT>_* function secrets are ignored once a Vault key exists.

create table public.woo_connect_requests (
  token uuid primary key default gen_random_uuid(),
  store_code text not null references public.stores(code),
  created_by uuid not null,
  created_at timestamptz not null default now(),
  used_at timestamptz
);
alter table public.woo_connect_requests enable row level security;
revoke all on public.woo_connect_requests from public, anon, authenticated;
grant select, insert, update on public.woo_connect_requests to service_role;

create table public.woo_connections (
  store_code text primary key references public.stores(code),
  site_url text not null,
  key_permissions text,
  connected_by uuid,
  connected_at timestamptz not null default now()
);
alter table public.woo_connections enable row level security;
revoke all on public.woo_connections from public, anon, authenticated;
grant select, insert, update on public.woo_connections to service_role;

create or replace function public.woo_site_url(p_store text) returns text
language sql immutable set search_path = '' as $$
  select case when p_store in ('sa','ae','om','eg','iq') then 'https://ops-' || p_store || '.yawmiyati.shop' end
$$;

-- Owner: start a link (valid 30 minutes, once). Returns what the browser opens.
create or replace function public.woo_connect_start(p_store text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare v_token uuid;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.woo_connect_requests(store_code, created_by) values (p_store, auth.uid()) returning token into v_token;
  return jsonb_build_object('token', v_token, 'site_url', public.woo_site_url(p_store));
end $$;
revoke all on function public.woo_connect_start(text) from public, anon;
grant execute on function public.woo_connect_start(text) to authenticated;

-- Owner: is the order system linked?
create or replace function public.woo_connection_status(p_store text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_build_object('connected', true, 'site_url', c.site_url, 'connected_at', c.connected_at, 'permissions', c.key_permissions)
                     from public.woo_connections c where c.store_code = p_store),
                  jsonb_build_object('connected', false, 'site_url', public.woo_site_url(p_store)));
end $$;
revoke all on function public.woo_connection_status(text) from public, anon;
grant execute on function public.woo_connection_status(text) to authenticated;

-- Server only: WooCommerce's callback, relayed by the function. Checks the one-time token, then stores the key.
create or replace function public.woo_connect_finish(p_store text, p_token uuid, p_key text, p_secret text, p_permissions text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare r record; v_name text; v_val text; v_id uuid;
begin
  select * into r from public.woo_connect_requests where token = p_token for update;
  if r is null or r.store_code <> p_store or r.used_at is not null or r.created_at < now() - interval '30 minutes' then return false; end if;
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

-- Server only: the market's WooCommerce credentials, or null.
create or replace function public.woo_credentials(p_store text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when count(*) = 3 then jsonb_object_agg(replace(name, 'woo_' || p_store || '_', ''), decrypted_secret) end
    from vault.decrypted_secrets where name in ('woo_' || p_store || '_url', 'woo_' || p_store || '_key', 'woo_' || p_store || '_secret')
$$;
revoke all on function public.woo_credentials(text) from public, anon, authenticated;
grant execute on function public.woo_credentials(text) to service_role;
