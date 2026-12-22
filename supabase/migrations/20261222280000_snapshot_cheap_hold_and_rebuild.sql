-- Session 19 (22 Dec 2026), second half of 20261222250000. The live proof of that migration failed: with a change waiting,
-- every held read still worked out the whole store's release list, and at 1,104 products under a live check that was enough
-- to use up the server's processor: 60 reads cancelled and the rebuild at its 2 minute limit again.
-- 1. A held read compares the prepared copy with the few columns that decide it: published, not paused, today's price.
--    Stock was never part of it (a supplier sync waits for the rebuild). One product asks for its own row only.
-- 2. A rebuild works out the costs and the deals once, not once per page part (the pattern of snapshot_build_once):
--    during a rebuild store_listing_costs and store_offer_state answer from work tables; everyone else computes as before.
--    The computations are now the *_compute functions: patch those, not the wrappers.

drop function public.public_snapshot_overlay(text);
create function public.public_snapshot_overlay(p_store text, p_listing uuid default null)
returns table(listing_id uuid, slug text, price_minor text, same_price boolean)
language plpgsql stable security definer set search_path to '' as $$
declare v_fresh boolean := public.public_snapshot_fresh(p_store);
begin
  if p_listing is not null then
    return query
    select p.listing_id, p.slug, b.price_minor::text, p.price_minor = b.price_minor::text and v_fresh
      from public.public_snapshot_pages p
      join public.brain_listings b on b.store_code = p_store and b.listing_id = p.listing_id
      join public.country_listings l on l.store_code = p_store and l.id = p.listing_id
      join public.listing_variants v on v.store_code = p_store and v.id = b.variant_id and v.listing_id = b.listing_id
     where p.store_code = p_store and p.listing_id = p_listing
       and b.listing_id = p_listing and l.id = p_listing
       and b.paused is null and l.status = 'published' and v.price_minor = b.price_minor;
  else
    return query
    select p.listing_id, p.slug, b.price_minor::text, p.price_minor = b.price_minor::text and v_fresh
      from public.public_snapshot_pages p
      join public.brain_listings b on b.store_code = p_store and b.listing_id = p.listing_id
      join public.country_listings l on l.store_code = p_store and l.id = p.listing_id
      join public.listing_variants v on v.store_code = p_store and v.id = b.variant_id and v.listing_id = b.listing_id
     where p.store_code = p_store
       and b.paused is null and l.status = 'published' and v.price_minor = b.price_minor;
  end if;
end $$;
revoke all on function public.public_snapshot_overlay(text, uuid) from public, anon, authenticated;

alter function public.store_listing_costs(text) rename to store_listing_costs_compute;
alter function public.store_offer_state(text) rename to store_offer_state_compute;
create table public.snapshot_work_costs as select null::text as store_code, null::bigint as n, x.* from public.store_listing_costs_compute('none') x limit 0;
create table public.snapshot_work_offers as select null::text as store_code, null::bigint as n, x.* from public.store_offer_state_compute('none') x limit 0;
alter table public.snapshot_work_costs enable row level security;
alter table public.snapshot_work_offers enable row level security;
revoke all on public.snapshot_work_costs, public.snapshot_work_offers from public, anon, authenticated;

do $patch$
declare d text; n text; f text; w text; cols text;
begin
  foreach f in array array['store_listing_costs', 'store_offer_state'] loop
    w := case f when 'store_listing_costs' then 'snapshot_work_costs' else 'snapshot_work_offers' end;
    select string_agg('w.' || quote_ident(a.attname), ', ' order by a.attnum) into cols
      from pg_attribute a where a.attrelid = ('public.' || w)::regclass and a.attnum > 2 and not a.attisdropped;
    execute format($f$create function public.%1$I(p_store text) returns %2$s language plpgsql stable security definer set search_path to '' as $b$
begin
  if public.snapshot_building(p_store) then
    return query select %3$s from public.%4$I w where w.store_code = p_store order by w.n;
  else
    return query select * from public.%5$I(p_store);
  end if;
end $b$ $f$, f, pg_get_function_result(('public.' || f || '_compute(text)')::regprocedure), cols, w, f || '_compute');
    execute format('revoke all on function public.%I(text) from public, anon, authenticated', f);
    if has_function_privilege('service_role', 'public.' || f || '_compute(text)', 'execute') then
      execute format('grant execute on function public.%I(text) to service_role', f);
    end if;
  end loop;

  d := pg_get_functiondef('public.public_snapshot_refresh(text)'::regprocedure);
  n := replace(d, $a$
  insert into public.snapshot_work_daily select p_store,$a$, $a$
  delete from public.snapshot_work_costs where store_code = p_store;
  delete from public.snapshot_work_offers where store_code = p_store;
  -- Costs, then the deals (they read the costs), then the day's offers (they read both).
  insert into public.snapshot_work_costs select p_store, row_number() over (), x.* from public.store_listing_costs_compute(p_store) x;
  perform set_config('yawmiyati.snapshot_build', p_store, true);
  insert into public.snapshot_work_offers select p_store, row_number() over (), x.* from public.store_offer_state_compute(p_store) x;
  insert into public.snapshot_work_daily select p_store,$a$);
  n := replace(n, $a$ from public.store_daily_live_compute(p_store) x;
  perform set_config('yawmiyati.snapshot_build', p_store, true);$a$, $a$ from public.store_daily_live_compute(p_store) x;$a$);
  n := replace(n, $a$
  delete from public.snapshot_work_quantity where store_code = p_store;
  return$a$, $a$
  delete from public.snapshot_work_quantity where store_code = p_store;
  delete from public.snapshot_work_costs where store_code = p_store;
  delete from public.snapshot_work_offers where store_code = p_store;
  return$a$);
  if (length(n) - length(replace(n, 'snapshot_work_costs', ''))) / 19 <> 3 or (length(n) - length(replace(n, 'snapshot_build', ''))) / 14 <> 3 then
    raise exception 'public_snapshot_refresh patch did not apply: %', (length(n) - length(replace(n, 'snapshot_build', ''))) / 14; end if;
  execute n;

  -- One product reads its own row.
  d := pg_get_functiondef('public.public_product_page(text,text)'::regprocedure);
  n := regexp_replace(d, 'select p\.page, o\.same_price into v_page, v_same\s+from public\.public_snapshot_pages p join public\.public_snapshot_overlay\(p_store\) o on o\.listing_id = p\.listing_id',
    'select p.page, o.same_price into v_page, v_same
      from public.public_snapshot_pages p cross join lateral public.public_snapshot_overlay(p_store, p.listing_id) o');
  if n = d then raise exception 'public_product_page patch did not apply'; end if;
  execute n;
  d := pg_get_functiondef('public.public_catalog_detail(text,text)'::regprocedure);
  n := replace(d, $a$from public.public_snapshot_overlay(p_store) o join public.public_snapshot_pages p on (p.store_code, p.listing_id) = (p_store, o.listing_id)
     where p.slug$a$, $a$from public.public_snapshot_pages p cross join lateral public.public_snapshot_overlay(p_store, p.listing_id) o
     where p.store_code = p_store and p.slug$a$);
  if n = d then raise exception 'public_catalog_detail patch did not apply'; end if;
  execute n;
end $patch$;
