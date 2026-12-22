-- Session 19 (22 Dec 2026): a late rebuild no longer sends every visitor to the live computation.
-- What went wrong (11:42 UTC, and the outages that morning): the prepared answer stopped counting 10 minutes after it was
-- built. When the Saudi rebuild was not finished by then, each visitor's request computed the whole store for itself
-- (14 to 16 seconds of database time per request at 1,100 products). Those requests starved the very rebuild that would
-- have ended them: 123 seconds instead of 25. A change waiting more than 5 minutes had the same effect.
-- Now:
--   prepared: no change waiting, built under 30 minutes ago, and at most 3 minutes past the moment an answer really changes
--             by the clock (the store's day, an offer's start or end, a sync turning too old). The 10 minutes only plan the rebuild.
--   held:     anything else while a prepared answer exists: checked against what is released now (live price, a paused or
--             out-of-stock product gone at once), and past the clock moment without any offer claim. No time limit.
--   live:     only a store that has no prepared answer at all.
-- Orders are priced live in every case, as before.

alter table public.public_snapshot add column hard_until timestamptz;
comment on column public.public_snapshot.hard_until is 'The moment an answer changes by the clock alone. valid_until is when the next rebuild is planned.';

create or replace function public.public_snapshot_fresh(p_store text) returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.public_snapshot s join public.stores st on st.code = s.store_code
                  where s.store_code = p_store and st.catalog_release_enabled and s.built_at > now() - interval '30 minutes'
                    and now() < coalesce(s.hard_until, s.valid_until) + interval '3 minutes')
$$;

create or replace function public.public_snapshot_ok(p_store text) returns boolean
language sql stable security definer set search_path to '' as $$
  select public.public_snapshot_fresh(p_store)
     and not exists (select 1 from public.public_snapshot_changes c where not c.soft and (c.store_code is null or c.store_code = p_store))
$$;

create or replace function public.public_snapshot_held(p_store text) returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.public_snapshot s join public.stores st on st.code = s.store_code
                  where s.store_code = p_store and st.catalog_release_enabled and s.products > 0 and s.built_at > '-infinity')
     and not public.public_snapshot_ok(p_store)
$$;

-- same_price decides whether a card may keep its offer claims: not once the clock moment has passed.
create or replace function public.public_snapshot_overlay(p_store text)
returns table(listing_id uuid, slug text, price_minor text, same_price boolean)
language sql stable security definer set search_path to '' as $$
  select r.listing_id, r.slug, r.price_minor, (p.price_minor is not distinct from r.price_minor) and f.fresh
    from public.current_catalog_release(p_store) r
    cross join (select public.public_snapshot_fresh(p_store) as fresh) f
    left join public.public_snapshot_pages p on (p.store_code, p.listing_id) = (p_store, r.listing_id)
$$;

do $patch$
declare d text; n text;
begin
  -- The rebuild records the clock moment on its own.
  d := pg_get_functiondef('public.public_snapshot_refresh(text)'::regprocedure);
  n := replace(d, $a$ > now()),
    now() + interval '10 minutes') into v_until;$a$, $a$ > now())) into v_hard;
  v_until := least(v_hard, now() + interval '10 minutes');$a$);
  n := replace(n, 'v_until timestamptz;', 'v_until timestamptz; v_hard timestamptz;');
  n := replace(n, 'built_at = now(), valid_until = v_until,', 'built_at = now(), valid_until = v_until, hard_until = v_hard,');
  n := replace(n, $a$set built_at = now(), valid_until = now() + interval '10 minutes', build_ms = 0$a$, $a$set built_at = now(), valid_until = now() + interval '10 minutes', hard_until = null, build_ms = 0$a$);
  if (length(n) - length(replace(n, 'v_hard', ''))) / 6 <> 4 or position('hard_until = null' in n) = 0 then raise exception 'public_snapshot_refresh patch did not apply'; end if;
  execute n;

  -- One product's row and the search get the held answer too.
  d := pg_get_functiondef('public.public_catalog_detail(text,text)'::regprocedure);
  n := replace(d, $a$
  else
    return query select * from public.current_catalog_release(p_store) c$a$, $a$
  elsif public.public_snapshot_held(p_store) then
    return query select p.listing_id, p.slug, p.title, p.description, o.price_minor, p.currency
      from public.public_snapshot_overlay(p_store) o join public.public_snapshot_pages p on (p.store_code, p.listing_id) = (p_store, o.listing_id)
     where p.slug = coalesce((select m.to_slug from public.public_snapshot_moves m where m.store_code = p_store and m.slug = p_slug), p_slug) limit 1;
  else
    return query select * from public.current_catalog_release(p_store) c$a$);
  if n = d then raise exception 'public_catalog_detail patch did not apply'; end if;
  execute n;

  d := pg_get_functiondef('public.public_catalog_search(text,text,integer)'::regprocedure);
  n := replace(d, 'v_snap boolean;', 'v_snap boolean; v_held boolean;');
  n := replace(n, 'v_snap := public.public_snapshot_ok(p_store);', 'v_snap := public.public_snapshot_ok(p_store); v_held := not v_snap and public.public_snapshot_held(p_store);');
  n := replace(n, $a$from public.current_catalog_release(p_store) c where not v_snap$a$, $a$from public.current_catalog_release(p_store) c where not v_snap and not v_held
  union all
  select p.listing_id,p.slug,p.title,p.description,o.price_minor,p.currency from public.public_snapshot_overlay(p_store) o
    join public.public_snapshot_pages p on (p.store_code,p.listing_id)=(p_store,o.listing_id) where v_held$a$);
  n := replace(n, 'sc where v_snap and', 'sc where (v_snap or v_held) and');
  n := replace(n, 'r where not v_snap and', 'r where not v_snap and not v_held and');
  if (length(n) - length(replace(n, 'v_held', ''))) / 6 <> 6 then raise exception 'public_catalog_search patch did not apply'; end if;
  execute n;

  -- The store-wide free delivery ends with its own end time, however long the answer is held.
  d := pg_get_functiondef('public.public_store_offers(text)'::regprocedure);
  n := replace(d, $a$select v || jsonb_build_object($a$, $a$select v || jsonb_build_object(
        'free_delivery', case when (v->'free_delivery'->>'ends_at')::timestamptz <= now() then null else v->'free_delivery' end,$a$);
  if n = d then raise exception 'public_store_offers patch did not apply'; end if;
  execute n;

  -- Health: a rebuild has 90 seconds before the planned moment. 8 seconds was written for a store of 100 products.
  d := pg_get_functiondef('public.public_read_health(text)'::regprocedure);
  n := replace(d, 'coalesce(s.build_ms, 0) < 8000', 'coalesce(s.build_ms, 0) < 60000');
  if n = d then raise exception 'public_read_health patch did not apply'; end if;
  execute n;
end $patch$;
