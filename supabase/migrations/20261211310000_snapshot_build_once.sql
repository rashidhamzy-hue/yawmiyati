-- 5 Dec 2026: the snapshot rebuild computes the shared offer pieces once.
-- The Saudi rebuild took 7.1 s (health limit 8 s): the catalogue and the product pages each computed the perks
-- (1.0 s) and the deals (0.7 s), and the day's offers (0.4 s) were computed about four times.
-- During a rebuild only (a transaction-local marker, `yawmiyati.snapshot_build` = the store), store_daily_live,
-- store_listing_perks and store_quantity_offers answer from work tables the rebuild fills first. Every other caller
-- (visitors, the brain, the owner pages) computes live exactly as before. The computations themselves are now the
-- *_compute functions: patch those, not the wrappers.

alter function public.store_daily_live(text) rename to store_daily_live_compute;
alter function public.store_listing_perks(text) rename to store_listing_perks_compute;
alter function public.store_quantity_offers(text) rename to store_quantity_offers_compute;

create table public.snapshot_work_daily(store_code text not null, n integer not null, id uuid, kind text, listing_id uuid, quantity integer,
  price_minor bigint, "position" integer, slug text, title text, category text, image text, regular_minor bigint, profit_minor bigint,
  was_price_minor bigint, starts_at timestamptz, ends_at timestamptz);
create table public.snapshot_work_perks(store_code text not null, listing_id uuid, sale_price_minor bigint, sale_ends_at timestamptz,
  was_price_minor bigint, free_delivery boolean, delivery_included boolean, is_new boolean, trending boolean);
create table public.snapshot_work_quantity(store_code text not null, listing_id uuid, quantity integer, price_minor bigint, free_delivery boolean, sku text);
alter table public.snapshot_work_daily enable row level security;
alter table public.snapshot_work_perks enable row level security;
alter table public.snapshot_work_quantity enable row level security;
revoke all on public.snapshot_work_daily, public.snapshot_work_perks, public.snapshot_work_quantity from public, anon, authenticated;
create index on public.snapshot_work_daily(store_code);
create index on public.snapshot_work_perks(store_code);
create index on public.snapshot_work_quantity(store_code);

create function public.snapshot_building(p_store text) returns boolean
language sql stable set search_path to '' as $$ select coalesce(current_setting('yawmiyati.snapshot_build', true), '') = p_store $$;
revoke all on function public.snapshot_building(text) from public, anon, authenticated;

create function public.store_daily_live(p_store text)
returns table(id uuid, kind text, listing_id uuid, quantity integer, price_minor bigint, "position" integer, slug text, title text, category text,
  image text, regular_minor bigint, profit_minor bigint, was_price_minor bigint, starts_at timestamptz, ends_at timestamptz)
language plpgsql stable security definer set search_path to '' as $$
begin
  if public.snapshot_building(p_store) then
    return query select w.id, w.kind, w.listing_id, w.quantity, w.price_minor, w."position", w.slug, w.title, w.category, w.image,
                        w.regular_minor, w.profit_minor, w.was_price_minor, w.starts_at, w.ends_at
                   from public.snapshot_work_daily w where w.store_code = p_store order by w.n;
  else
    return query select * from public.store_daily_live_compute(p_store);
  end if;
end $$;

create function public.store_listing_perks(p_store text)
returns table(listing_id uuid, sale_price_minor bigint, sale_ends_at timestamptz, was_price_minor bigint, free_delivery boolean,
  delivery_included boolean, is_new boolean, trending boolean)
language plpgsql stable security definer set search_path to '' as $$
begin
  if public.snapshot_building(p_store) then
    return query select w.listing_id, w.sale_price_minor, w.sale_ends_at, w.was_price_minor, w.free_delivery, w.delivery_included, w.is_new, w.trending
                   from public.snapshot_work_perks w where w.store_code = p_store;
  else
    return query select * from public.store_listing_perks_compute(p_store);
  end if;
end $$;

create function public.store_quantity_offers(p_store text)
returns table(listing_id uuid, quantity integer, price_minor bigint, free_delivery boolean, sku text)
language plpgsql stable security definer set search_path to '' as $$
begin
  if public.snapshot_building(p_store) then
    return query select w.listing_id, w.quantity, w.price_minor, w.free_delivery, w.sku from public.snapshot_work_quantity w where w.store_code = p_store;
  else
    return query select * from public.store_quantity_offers_compute(p_store);
  end if;
end $$;

revoke all on function public.store_daily_live(text), public.store_listing_perks(text), public.store_quantity_offers(text) from public, anon, authenticated;
grant execute on function public.store_daily_live(text), public.store_listing_perks(text), public.store_quantity_offers(text) to service_role;

-- The rebuild fills the work tables once (the day's offers first: the other two use them), builds, and clears the marker.
do $patch$
declare d text; n text;
begin
  d := pg_get_functiondef('public.public_snapshot_refresh(text)'::regprocedure);
  n := replace(d, $a$
  delete from public.public_snapshot_pages where store_code = p_store;$a$, $a$
  -- The shared offer pieces, computed once for this rebuild (snapshot_build_once).
  delete from public.snapshot_work_daily where store_code = p_store;
  delete from public.snapshot_work_perks where store_code = p_store;
  delete from public.snapshot_work_quantity where store_code = p_store;
  insert into public.snapshot_work_daily select p_store, row_number() over (), x.* from public.store_daily_live_compute(p_store) x;
  perform set_config('yawmiyati.snapshot_build', p_store, true);
  insert into public.snapshot_work_perks select p_store, x.* from public.store_listing_perks_compute(p_store) x;
  insert into public.snapshot_work_quantity select p_store, x.* from public.store_quantity_offers_compute(p_store) x;
  delete from public.public_snapshot_pages where store_code = p_store;$a$);
  n := replace(n, $a$
  return jsonb_build_object('store', p_store, 'products', v_n, 'ms', v_ms, 'valid_until', v_until);$a$, $a$
  perform set_config('yawmiyati.snapshot_build', '', true);
  delete from public.snapshot_work_daily where store_code = p_store;
  delete from public.snapshot_work_perks where store_code = p_store;
  delete from public.snapshot_work_quantity where store_code = p_store;
  return jsonb_build_object('store', p_store, 'products', v_n, 'ms', v_ms, 'valid_until', v_until);$a$);
  if n = d or position('snapshot_work_perks select p_store' in n) = 0 or position($q$set_config('yawmiyati.snapshot_build', '', true)$q$ in n) = 0 then
    raise exception 'public_snapshot_refresh patch did not apply'; end if;
  execute n;
end $patch$;
