-- The nightly order-site check (7 Dec 2026, owner: "do these now"). Each store's hidden WooCommerce site is where an
-- order goes on its way to Taager: an order line names the product by SKU, so a product the store shows but the site
-- does not hold cannot be ordered. The nightly loop reads the site's SKUs and its webhooks and hands them here:
--   * a product the store needs that is not on the site is hidden (paused, kind 'order_site') until it is;
--   * it comes back by itself the first night the site holds it again;
--   * a read that would hide more than 5 products and more than 30% of the store at once is refused (a broken read
--     must never empty a store); the check then reports it instead.
-- The webhook part (exactly one active Taager order hook) is done by the edge function; its result is kept here too.
create table if not exists public.woo_site_checks (
  store_code text primary key,
  checked_at timestamptz not null default now(),
  ok boolean not null,
  site_skus integer not null default 0,
  required integer not null default 0,
  missing text[] not null default '{}',
  hidden integer not null default 0,
  back integer not null default 0,
  refused boolean not null default false,
  hooks jsonb not null default '{}'::jsonb,
  detail text
);
alter table public.woo_site_checks enable row level security;
revoke all on table public.woo_site_checks from public, anon, authenticated;

-- Hidden reasons that come and go by themselves: such a product can be on the store again tomorrow, so it must be
-- orderable too. Products taken off for good (retired, unpublished, paused for another reason) are not required.
create or replace function public.woo_site_apply(p_store text, p_skus text[], p_hooks jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_required integer; v_missing text[]; v_hidden integer := 0; v_back integer := 0; v_refused boolean := false;
  v_site integer := coalesce(array_length(p_skus, 1), 0); v_hooks_ok boolean := coalesce((p_hooks->>'ok')::boolean, true); v_detail text;
begin
  if p_store not in (select code from public.stores) then raise exception 'unknown store'; end if;
  create temporary table _need on commit drop as
    select distinct s.listing_id, s.sku from public.brain_listing_state(p_store) s
     where s.sku is not null and (s.hidden_reason is null or s.hidden_reason in ('in_family', 'out_of_stock', 'margin_below_floor', 'below_supplier_cost', 'stale_sync'))
    union
    -- Hidden by this check on an earlier night: still needed, so still reported until the site holds it.
    select b.listing_id, b.sku from public.brain_listings b
     where b.store_code = p_store and b.sku is not null and b.paused->>'by' = 'brain' and b.paused->>'kind' = 'order_site';
  select count(distinct sku) into v_required from _need;
  select coalesce(array_agg(distinct n.sku order by n.sku), '{}') into v_missing from _need n where not (n.sku = any(coalesce(p_skus, '{}')));
  if cardinality(v_missing) > 5 and cardinality(v_missing) > 0.3 * greatest(v_required, 1) then
    v_refused := true;
  else
    with up as (
      update public.brain_listings b
         set paused = jsonb_build_object('by', 'brain', 'kind', 'order_site', 'at', now(),
               'reason', 'Not on the store''s order site (WooCommerce) yet, so an order for it could not reach Taager: hidden until it is. Run "Taager add all" for this store; it comes back by itself the next night.'),
             updated_at = now()
        from _need n
       where b.store_code = p_store and b.listing_id = n.listing_id and b.paused is null and n.sku = any(v_missing)
      returning 1)
    select count(*) into v_hidden from up;
  end if;
  with back as (
    update public.brain_listings b set paused = null, updated_at = now()
     where b.store_code = p_store and b.paused->>'by' = 'brain' and b.paused->>'kind' = 'order_site'
       and b.sku = any(coalesce(p_skus, '{}'))
    returning 1)
  select count(*) into v_back from back;
  v_detail := case
    when v_refused then format('refused: the site read lists %s products and %s the store needs are missing; nothing was hidden (check the site)', v_site, cardinality(v_missing))
    when cardinality(v_missing) > 0 then format('%s product(s) not on the order site, hidden until they are (%s): run Taager add all', cardinality(v_missing), array_to_string(v_missing[1:8], ', '))
    else format('all %s products are on the order site', v_required) end;
  insert into public.woo_site_checks(store_code, checked_at, ok, site_skus, required, missing, hidden, back, refused, hooks, detail)
  values (p_store, now(), cardinality(v_missing) = 0 and v_hooks_ok, v_site, v_required, v_missing, v_hidden, v_back, v_refused, coalesce(p_hooks, '{}'::jsonb), v_detail)
  on conflict (store_code) do update set checked_at = excluded.checked_at, ok = excluded.ok, site_skus = excluded.site_skus, required = excluded.required,
    missing = excluded.missing, hidden = excluded.hidden, back = excluded.back, refused = excluded.refused, hooks = excluded.hooks, detail = excluded.detail;
  drop table _need;
  return jsonb_build_object('required', v_required, 'site_skus', v_site, 'missing', to_jsonb(v_missing), 'hidden', v_hidden, 'back', v_back, 'refused', v_refused, 'detail', v_detail);
end $$;
revoke all on function public.woo_site_apply(text, text[], jsonb) from public, anon, authenticated;
grant execute on function public.woo_site_apply(text, text[], jsonb) to service_role;

-- /admin: whether AI is paused (paid buttons are locked while it is) and the last order-site check.
do $$
declare f regprocedure := 'public.owner_home(text)'::regprocedure; d text;
  old_line constant text := '''store_speed'', public.public_read_health(p_store),';
  new_line constant text := '''ai_paused'', public.brain_ai_paused(),
    ''order_site'', (select jsonb_build_object(''checked_at'', w.checked_at, ''ok'', w.ok, ''missing'', to_jsonb(w.missing), ''hidden'', w.hidden, ''refused'', w.refused, ''hooks'', w.hooks, ''detail'', w.detail)
      from public.woo_site_checks w where w.store_code = p_store),
    ''store_speed'', public.public_read_health(p_store),';
begin
  d := pg_get_functiondef(f);
  if position('''ai_paused''' in d) > 0 then return; end if;
  if (length(d) - length(replace(d, old_line, ''))) / length(old_line) <> 1 then raise exception 'order_site: owner_home anchor not found once'; end if;
  execute replace(d, old_line, new_line);
end $$;
