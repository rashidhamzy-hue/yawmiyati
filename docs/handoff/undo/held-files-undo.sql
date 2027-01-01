-- Refuses while a newer migration has changed one of these functions: this file writes them back whole and would take that change away too.
do $$ declare r record; begin for r in select * from (values
  ('public.brain_listing_state_base(text)', '5218ef6c31a5c9d71653737ae59a4139'),
  ('public.owner_channel_checks(timestamp with time zone)', '0b9a36a5f3fe9ca3d0fd3cca854d7dd1'),
  ('public.taager_after_sync_take(timestamp with time zone)', 'a6517c99dfdcda655e689e3a6a1aa0fa'),
  ('public.taager_after_sync_tick(timestamp with time zone)', 'cc38033ee929ba159542a7188429e716'),
  ('public.taager_import_end(text,uuid)', '1485854855f2adba18ac0e84487d16a9'),
  ('public.woo_site_apply(text,text[],jsonb)', '0b70bc217fbefd96d5c74dc48c68ddd4')) v(fn, was) loop
  if to_regprocedure(r.fn) is null or (select md5(p.prosrc) from pg_proc p where p.oid = to_regprocedure(r.fn)) <> r.was then raise exception 'undo the newer migrations first: % was changed after this one', r.fn; end if; end loop; end $$;
-- Undo of 20270112090000_held_files.sql: a Taager file goes straight into the catalogue again. The new function texts are the ones from before.
-- Files that wait for a yes or no are forgotten (nothing of them was ever used); a product whose price jumped keeps its last good price until the next sync.
update public.taager_sync_batches set handled_at = coalesce(handled_at, now()), reported_at = coalesce(reported_at, now()) where completed_at is null;
drop function if exists public.owner_file_decide(text,uuid,boolean), public.owner_held_files(), public.owner_price_hold_accept(text,text), public.taager_file_apply(text,uuid,integer), public.taager_file_close(uuid,text), public.taager_file_compare(text,uuid), public.taager_file_finish(text,uuid), public.taager_file_held(text), public.taager_file_judge(text,uuid), public.taager_file_part(text,uuid,jsonb,integer), public.taager_file_tick(timestamp with time zone), public.taager_file_words(jsonb), public.taager_import_end(text,uuid), public.taager_import_go(text,uuid), public.taager_import_put(text,uuid,jsonb), public.taager_row_move(text,text,jsonb,jsonb,numeric), public.taager_stock_end(text,uuid), public.taager_stock_put(text,uuid,jsonb);
CREATE OR REPLACE FUNCTION public.brain_listing_state_base(p_store text)
 RETURNS TABLE(listing_id uuid, slug text, title text, description text, price_minor bigint, currency text, category text, image text, sku text, hidden_reason text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with full_sync as (
    select fb.id, fb.completed_at from public.taager_sync_batches fb
     where fb.market = p_store and fb.is_full and fb.completed_at is not null
     order by fb.completed_at desc limit 1
  ), sync as materialized (select x.at, public.store_sync_step_at(p_store, x.at, now()) as step from (select public.store_last_sync(p_store) as at offset 0) x)
  select l.id, l.slug, l.title, b.page->>'description', b.price_minor, s.currency, b.category, b.media->0->>'id', b.sku,
    case
      when l.status <> 'published' then 'unpublished'
      when b.paused is not null then 'paused'
      when v.price_minor <> b.price_minor then 'price_mismatch'
      when t.sku is null then 'missing_from_catalogue'
      when fs.id is not null and t.seen_in_full_batch is distinct from fs.id and t.synced_at < fs.completed_at then 'missing_from_catalogue'
      when t.synced_at < now() - make_interval(hours => bs.stock_max_age_hours) and t.synced_at < sy.at - interval '12 hours' then 'stale_sync'
      when not t.orderable then case when t.item_type = 'bundle' and t.detail is null then 'bundle_contents_changed' else 'out_of_stock' end
      when sy.step <> 'fresh' and public.taager_nearly_out(t) then 'few_left_old_sync'
      when ss.step = 'closed' then 'stock_closed'
      when t.item_type = 'bundle' and not public.taager_offer_counts(p_store, 'bundle') then 'taager_offer_not_confirmed'
      when public.taager_minor(t.financials->'originalPrice', s.minor_digits) is null then 'no_supplier_cost'
      when b.price_minor <= public.taager_minor(t.financials->'originalPrice', s.minor_digits) then 'below_supplier_cost'
      when f.store_code is not null
       and public.store_profit(b.price_minor, public.taager_minor(t.financials->'originalPrice', s.minor_digits),
             public.taager_minor(t.financials->'price', s.minor_digits), f.vat_added_profit_bps) - f.undelivered_cost_minor < public.store_single_floor(f.store_code, case when b.pricing->'profit_level'->>'level' = 'flexible' then least(f.margin_floor_flexible_minor, f.margin_floor_minor) else f.margin_floor_minor end)
        then 'margin_below_floor'
      -- The old price is never shown while it waits for the new one: under what Taager allows, over it (a maximum under the minimum
      -- is supplier noise), or keeping less than every order needs (offer-rules.ts ORDER_MIN_MARGIN_BPS).
      when b.price_minor < public.taager_minor(t.financials->'price', s.minor_digits) then 'under_supplier_minimum'
      when b.price_minor > public.taager_max(t.financials, s.minor_digits)
       and public.taager_max(t.financials, s.minor_digits) >= coalesce(public.taager_minor(t.financials->'price', s.minor_digits), 0) then 'over_supplier_maximum'
      when f.store_code is not null
       and public.store_profit(b.price_minor, public.taager_minor(t.financials->'originalPrice', s.minor_digits),
             public.taager_minor(t.financials->'price', s.minor_digits), f.vat_added_profit_bps)::numeric * 10000 < public.store_offer_share_bps(p_store)::numeric * b.price_minor then 'margin_below_share'
      when public.smart_pricing_on(p_store)
       and public.store_profit(b.price_minor, public.taager_minor(t.financials->'originalPrice', s.minor_digits), null::bigint, f.vat_added_profit_bps) - f.undelivered_cost_minor < public.offer_delivery_part(b.price_minor, f.delivery_fee_minor,
             (select o.price_minor from public.store_offers o where o.store_code = p_store and o.kind = 'free_delivery' and o.status = 'approved' limit 1)) then 'margin_below_share'
      when (t.item_type = 'bundle' or bp.listing_id is not null) and public.taager_contents(t.detail) <> coalesce(bp.contents, '[]'::jsonb) then 'bundle_contents_changed'
      -- However it comes back (stock, a sync, a new picture): only with a first picture a session approved.
      when (b.extras->>'main_picture_ok') is distinct from (b.media->0->>'id') then 'picture_not_approved'
    end
  from public.brain_listings b
  join public.stores s on s.code = b.store_code
  join public.brain_settings bs on bs.store_code = b.store_code
  join public.country_listings l on (l.store_code, l.id) = (b.store_code, b.listing_id)
  join public.listing_variants v on (v.store_code, v.id, v.listing_id) = (b.store_code, b.variant_id, b.listing_id)
  left join public.store_commerce_facts f on f.store_code = b.store_code
  left join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku)
  left join public.stock_steps ss on (ss.store_code, ss.sku) = (b.store_code, b.sku)
  left join full_sync fs on true
  cross join sync sy
  left join public.brain_bundle_pages bp on (bp.store_code, bp.listing_id) = (b.store_code, b.listing_id)
  where b.store_code = p_store and ((select public.order_scope(p_store)) is null or b.listing_id = any((select public.order_scope(p_store))::uuid[]))
$function$;
CREATE OR REPLACE FUNCTION public.owner_channel_checks(p_now timestamp with time zone)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s record; v_told jsonb := '{}'; k text; n integer := 0; v_last timestamptz; v_left numeric; v_soon integer; v_all integer; v_max integer; j jsonb; v_night date := (p_now at time zone 'UTC')::date; v_h record; v_steps jsonb; v_down text; v_shown public.owner_channel_shown; v_ids uuid[]; v_lost integer; v_was integer;
begin
  for s in select st.*, ps.products, ps.built_at from public.stores st left join public.public_snapshot ps on ps.store_code = st.code order by st.code loop
    -- A store that shows nothing. A store the owner hid himself is not down.
    v_down := case when not s.catalog_release_enabled then null when coalesce(s.products, 0) = 0 then 'empty' when s.built_at < p_now - interval '3 hours' then 'old' end;
    if exists (select 1 from public.owner_channel_shown x where x.store_code = s.code) then
      if public.owner_channel_problem(p_now, 'store_down:' || s.code, 'store_down', s.code, v_down is not null, jsonb_build_object('why', v_down), 2) then v_told := jsonb_set(v_told, '{store_down}', coalesce(v_told->'store_down', '[]') || jsonb_build_object('store', s.code, 'why', v_down)); end if;
      select x.* into v_shown from public.owner_channel_shown x where x.store_code = s.code;
      if public.owner_channel_problem(p_now, 'store_hidden:' || s.code, 'store_hidden', s.code, v_shown.visible and not s.catalog_release_enabled, '{}') then v_told := jsonb_set(v_told, '{store_hidden}', coalesce(v_told->'store_hidden', '[]') || jsonb_build_object('store', s.code)); end if;
    end if;
    -- Ordering that is on but cannot work, or that went off without the owner.
    v_down := case when s.checkout_enabled and exists (select 1 from public.woo_site_checks w where w.store_code = s.code and (w.refused or w.hooks->>'ok' = 'false')) then 'not_linked'
                   when not s.checkout_enabled and (select l.enabled from public.ordering_switch_log l where l.store_code = s.code order by l.id desc limit 1) then 'went_off' end;
    if public.owner_channel_problem(p_now, 'ordering_down:' || s.code, 'ordering_down', s.code, v_down is not null, jsonb_build_object('why', v_down)) then v_told := jsonb_set(v_told, '{ordering_down}', coalesce(v_told->'ordering_down', '[]') || jsonb_build_object('store', s.code, 'why', v_down)); end if;
    -- The nightly run (03:20 to 03:56 UTC) is judged from 05:00 UTC.
    if s.catalog_release_enabled and (p_now at time zone 'UTC')::time >= time '05:00' and exists (select 1 from public.brain_health h where h.store_code = s.code and h.trigger = 'schedule' and h.checked_at < v_night::timestamp at time zone 'UTC') then
      select h.ok, h.results into v_h from public.brain_health h where h.store_code = s.code and h.trigger = 'schedule' and h.checked_at >= (v_night + time '03:00') at time zone 'UTC' and h.checked_at <= p_now order by h.checked_at desc limit 1;
      v_steps := case when not found then '["missing"]'::jsonb when not v_h.ok then (select coalesce(jsonb_agg(regexp_replace(r->>'name', '^nightly ', '')), '[]') from jsonb_array_elements(v_h.results) r where r->>'ok' = 'false') end;
      if public.owner_channel_problem(p_now, 'nightly:' || s.code, 'nightly', s.code, v_steps is not null, jsonb_build_object('steps', v_steps)) then v_told := jsonb_set(v_told, '{nightly}', coalesce(v_told->'nightly', '[]') || jsonb_build_object('store', s.code, 'steps', v_steps)); end if;
    end if;
  end loop;
  -- One store per round is compared with what it showed before: after a new sync, after the night, or when its page list shrank.
  select st.code, st.catalog_release_enabled as visible into s from public.stores st left join public.owner_channel_shown x on x.store_code = st.code left join public.public_snapshot ps on ps.store_code = st.code
   where x.store_code is null or x.visible <> st.catalog_release_enabled or ps.products < 0.95 * cardinality(x.listings)
      or exists (select 1 from public.taager_sync_batches b where b.market = st.code and b.completed_at > x.seen_at and b.completed_at < p_now - interval '5 minutes')
      or exists (select 1 from public.brain_health h where h.store_code = st.code and h.trigger = 'schedule' and h.checked_at > x.seen_at)
   order by x.seen_at nulls first, st.code limit 1;
  if found then
    select x.* into v_shown from public.owner_channel_shown x where x.store_code = s.code;
    create temp table if not exists pg_temp.owner_channel_now (listing_id uuid, hidden_reason text) on commit drop; truncate pg_temp.owner_channel_now;
    insert into pg_temp.owner_channel_now select l.listing_id, l.hidden_reason from public.brain_listing_state(s.code) l;
    select coalesce(array_agg(l.listing_id), '{}') into v_ids from pg_temp.owner_channel_now l where l.hidden_reason is null or l.hidden_reason in ('in_family', 'few_left_old_sync', 'stock_closed');
    if v_shown.store_code is not null and s.visible and v_shown.visible then
      v_was := cardinality(v_shown.listings);
      select count(*) into v_lost from unnest(v_shown.listings) u where not (u = any(v_ids));
      if v_was > 0 and v_lost * 100 > v_was * 5 then
        select coalesce(jsonb_object_agg(r, c), '{}') into j from (select coalesce(l.hidden_reason, 'removed') as r, count(*) as c from unnest(v_shown.listings) u left join pg_temp.owner_channel_now l on l.listing_id = u where not (u = any(v_ids)) group by 1) q;
        perform public.owner_channel_put(p_now, 'products_lost', s.code, 'lost:' || s.code || ':' || extract(epoch from v_shown.seen_at)::bigint,
          jsonb_build_object('store', s.code, 'lost', v_lost, 'was', v_was, 'now', cardinality(v_ids), 'why', j, 'after_sync', exists (select 1 from public.taager_sync_batches b where b.market = s.code and b.completed_at > v_shown.seen_at)));
        n := n + 1;
      end if;
    end if;
    insert into public.owner_channel_shown as x values (s.code, v_ids, s.visible, p_now) on conflict (store_code) do update set listings = excluded.listings, visible = excluded.visible, seen_at = excluded.seen_at;
  end if;
  n := n + public.owner_sync_steps(p_now);
  for k in select jsonb_object_keys(v_told) loop
    perform public.owner_channel_put(p_now, k, null, k || ':' || extract(epoch from p_now)::bigint, jsonb_build_object('stores', v_told->k), k in ('store_down', 'ordering_down'));
    n := n + 1;
  end loop;
  return n;
end $function$;
CREATE OR REPLACE FUNCTION public.taager_after_sync_take(p_now timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare b record;
begin
  -- An import that broke off: what it brought is in the catalogue, so it is looked after too. It is never a full read.
  update public.taager_sync_batches set after = after || '{"broken_off": true}'::jsonb where completed_at is null and handled_at is null and rows_received > 0 and imported_at < p_now - interval '30 minutes' and not after ? 'broken_off';
  update public.taager_sync_batches set handled_at = p_now, reported_at = p_now where completed_at is null and handled_at is null and rows_received = 0 and imported_at < p_now - interval '30 minutes';
  -- A store whose nightly loop the owner switched off is left alone.
  update public.taager_sync_batches y set handled_at = p_now, after = y.after || '{"off": true}'::jsonb where y.handled_at is null and y.completed_at is not null and exists (select 1 from public.brain_settings x where x.store_code = y.market and x.daily_loop_enabled = false);
  update public.taager_sync_batches set handled_at = p_now, after = after || '{"failed": true}'::jsonb where handled_at is null and tries >= 5 and coalesce(lease_until, '-infinity') <= p_now;
  if exists (select 1 from public.taager_sync_batches where handled_at is null and lease_until > p_now) then return null; end if;
  select s.id, s.market into b from public.taager_sync_batches s
   where s.handled_at is null and (s.completed_at < p_now - interval '2 minutes' or s.after ? 'broken_off')
     -- The newest one of the store speaks for the earlier ones; a store that is being imported right now waits.
     and not exists (select 1 from public.taager_sync_batches n where n.market = s.market and n.handled_at is null and n.id <> s.id and (n.imported_at, n.id) > (s.imported_at, s.id) and (n.completed_at is not null or n.after ? 'broken_off'))
     and not exists (select 1 from public.taager_sync_batches n where n.market = s.market and n.completed_at is null and n.handled_at is null and not n.after ? 'broken_off')
   order by s.imported_at limit 1;
  if not found then return null; end if;
  update public.taager_sync_batches set tries = tries + 1, lease_until = p_now + interval '5 minutes' where id = b.id;
  return jsonb_build_object('store', b.market, 'batch', b.id);
end $function$;
CREATE OR REPLACE FUNCTION public.taager_after_sync_tick(p_now timestamp with time zone DEFAULT now())
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare j jsonb; v_url text; v_secret text; t time := (p_now at time zone 'utc')::time;
begin
  if not exists (select 1 from public.taager_sync_batches where handled_at is null or reported_at is null) then
    if not (t >= time '03:10' and t <= time '04:06') then
      perform public.taager_sync_check(c.market, p_now) from (select x.market from public.taager_sync_checks x where x.checked_at < p_now - interval '1 hour' order by x.checked_at limit 1) c;
    end if;
    return 0;
  end if;
  -- The nightly run does the same work for every store between 03:20 and 03:56 UTC.
  if t >= time '03:10' and t <= time '04:06' then return 0; end if;
  begin
    select decrypted_secret into v_url from vault.decrypted_secrets where name = 'yawmiyati_daily_url';
    select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'yawmiyati_cron_secret';
  exception when undefined_table or invalid_schema_name or insufficient_privilege then return 0; end;
  if v_url is null or v_secret is null or v_url !~ '^https://' then return 0; end if;
  j := public.taager_after_sync_take(p_now);
  if j is null then perform public.taager_sync_report(p_now); return 0; end if;
  begin
    perform net.http_post(url := v_url, headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', v_secret),
                          body := j || '{"action": "after_sync"}'::jsonb, timeout_milliseconds := 150000);
  exception when undefined_function or invalid_schema_name then return 0; end;
  return 1;
end $function$;
CREATE OR REPLACE FUNCTION public.taager_categories_import(p_store text, p_read jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_at timestamptz := least(nullif(p_read->>'read_at', '')::timestamptz, now()); v_new integer; v_kept integer; v_n integer;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_at is null or jsonb_typeof(p_read->'list') is distinct from 'array' or jsonb_array_length(p_read->'list') > 5000 then raise exception 'invalid_payload' using errcode = '22023'; end if;
  create temp table if not exists tc_in (id bigint primary key, name text, parent bigint, state text, complete boolean, pages integer, stop jsonb, at timestamptz, skus text[]) on commit drop;
  truncate tc_in;
  insert into tc_in select distinct on ((x->>'id')::bigint) (x->>'id')::bigint, left(regexp_replace(coalesce(x->>'name', ''), '\s+', ' ', 'g'), 160), case when x->>'parent' ~ '^[0-9]{1,9}$' and x->>'parent' <> x->>'id' then (x->>'parent')::bigint end,
      x->>'state', coalesce(x->'complete' = 'true'::jsonb, false), case when x->>'pages' ~ '^[0-9]{1,3}$' then (x->>'pages')::integer else 0 end, case when jsonb_typeof(x->'stop') = 'object' then x->'stop' end,
      least(coalesce(nullif(x->>'read_at', '')::timestamptz, v_at), now()),
      coalesce((select array_agg(distinct k.sku) from jsonb_array_elements_text(case when jsonb_typeof(x->'skus') = 'array' then x->'skus' else '[]'::jsonb end) k(sku) where k.sku ~ '^[A-Za-z0-9_-]{1,80}$'), '{}')
    from jsonb_array_elements(p_read->'list') x where x->>'id' ~ '^[1-9][0-9]{0,8}$' and x->>'state' in ('read', 'everything', 'missing', 'failed') order by (x->>'id')::bigint;
  select count(*) into v_new from tc_in i where not exists (select 1 from public.taager_categories c where (c.market, c.id) = (p_store, i.id));
  -- Good: read to its last page, and not less than half of what a reading of the last 7 days held.
  insert into public.taager_categories as c (market, id, name, parent, skus, state, pages, read_at, checked_at, stop)
  select p_store, i.id, i.name, i.parent, case when i.state = 'read' then i.skus else '{}' end, case when i.state = 'read' and not i.complete then 'unsure' else i.state end, i.pages, case when i.state = 'read' and i.complete then i.at end, i.at, i.stop from tc_in i
  on conflict (market, id) do update set name = case when excluded.name <> '' then excluded.name else c.name end, parent = coalesce(excluded.parent, c.parent), checked_at = excluded.checked_at, stop = excluded.stop,
    state = case when excluded.read_at is null and excluded.state in ('read', 'unsure', 'failed') then case when c.read_at is null then excluded.state else 'unsure' end
                 when cardinality(excluded.skus) * 2 < cardinality(c.skus) and cardinality(c.skus) >= 4 and c.read_at > excluded.checked_at - interval '7 days' then 'unsure' else excluded.state end,
    skus = case when excluded.read_at is null and c.read_at is not null then c.skus when cardinality(excluded.skus) * 2 < cardinality(c.skus) and cardinality(c.skus) >= 4 and c.read_at > excluded.checked_at - interval '7 days' then c.skus else excluded.skus end,
    pages = case when excluded.read_at is null and c.read_at is not null then c.pages else excluded.pages end,
    read_at = case when excluded.read_at is null then c.read_at when cardinality(excluded.skus) * 2 < cardinality(c.skus) and cardinality(c.skus) >= 4 and c.read_at > excluded.checked_at - interval '7 days' then c.read_at else excluded.read_at end
   where excluded.checked_at >= c.checked_at;
  select count(*), count(*) filter (where c.state = 'unsure') into v_n, v_kept from public.taager_categories c join tc_in i on (c.market, c.id) = (p_store, i.id);
  -- A category Taager no longer shows: forgotten only after a complete reading of the tree, and a week.
  if p_read->'complete' = 'true'::jsonb then delete from public.taager_categories c where c.market = p_store and c.checked_at < v_at - interval '7 days' and not exists (select 1 from tc_in i where i.id = c.id); end if;
  insert into public.taager_reads as r (market, read_at, categories_found, categories_complete, summary, fields)
  values (p_store, v_at, v_n, coalesce(p_read->'complete' = 'true'::jsonb, false), case when jsonb_typeof(p_read->'summary') = 'object' and length(p_read->>'summary') < 20000 then p_read->'summary' else '{}'::jsonb end,
          case when jsonb_typeof(p_read->'fields') = 'object' and length(p_read->>'fields') < 200000 then p_read->'fields' else '{}'::jsonb end)
  on conflict (market) do update set read_at = excluded.read_at, categories_found = excluded.categories_found, categories_complete = excluded.categories_complete, summary = excluded.summary,
    fields = case when excluded.fields = '{}'::jsonb then r.fields else excluded.fields end where excluded.read_at >= r.read_at;
  return jsonb_build_object('categories', v_n, 'new', v_new, 'not_sure', v_kept, 'special', (select count(*) from public.taager_categories c where c.market = p_store and public.taager_category_kind(c.name) is not null));
end $function$;
CREATE OR REPLACE FUNCTION public.taager_import_begin(p_store text, p_meta jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_country text := case p_store when 'sa' then 'SAU' when 'ae' then 'ARE' when 'om' then 'OMN' when 'eg' then 'EGY' when 'iq' then 'IRQ' end;
  v_errors jsonb := coalesce(p_meta->'errors', '[]'::jsonb);
  v_full boolean := coalesce((p_meta->>'is_full')::boolean, false);
  v_id uuid;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_country is null then raise exception 'invalid_market' using errcode = '22023'; end if;
  if coalesce(p_meta->>'country', '') <> v_country then raise exception 'file_is_for_another_country' using errcode = '22023'; end if;
  -- A read with errors stopped somewhere: it cannot say which products Taager no longer has.
  if jsonb_typeof(v_errors) = 'array' and exists (select 1 from jsonb_array_elements(v_errors) e where jsonb_typeof(e.value) <> 'object' or not e.value ? 'productId') then v_full := false; end if;
  -- Prices and stock from the lists only: never a full read, whatever the file says.
  if p_meta->>'source' = 'taager-stock' then v_full := false; end if;
  -- The same file again would show old figures as new; an older one would put them back. A clock set in the future is not trusted.
  if exists (select 1 from public.taager_sync_batches s where s.market = p_store and s.completed_at is not null
              and s.started_at = nullif(p_meta->>'started_at', '')::timestamptz and s.finished_at = nullif(p_meta->>'finished_at', '')::timestamptz) then
    raise exception 'already_imported' using errcode = '22023';
  end if;
  if nullif(p_meta->>'finished_at', '')::timestamptz < (select max(s.finished_at) from public.taager_sync_batches s where s.market = p_store and s.completed_at is not null and s.finished_at <= now() + interval '10 minutes' and (s.source <> 'taager-stock' or p_meta->>'source' = 'taager-stock')) then
    raise exception 'older_than_last_sync' using errcode = '22023';
  end if;
  insert into public.taager_sync_batches (market, country, source, source_version, started_at, finished_at,
    listing_count, detail_count, errors, is_full, imported_by, read_from)
  values (p_store, v_country, coalesce(p_meta->>'source', 'taager-merchant-sync'), nullif(p_meta->>'version', '')::int,
    nullif(p_meta->>'started_at', '')::timestamptz, nullif(p_meta->>'finished_at', '')::timestamptz,
    coalesce((p_meta->>'listing_count')::int, 0), coalesce((p_meta->>'detail_count')::int, 0),
    v_errors, v_full, auth.uid(),
    case when nullif(p_meta->>'started_at', '') is null then now() - interval '2 hours'
         else least((p_meta->>'started_at')::timestamptz, now() - greatest((nullif(p_meta->>'finished_at', ''))::timestamptz - (p_meta->>'started_at')::timestamptz, interval '0')) end)
  returning id into v_id;
  return v_id;
end $function$;
CREATE OR REPLACE FUNCTION public.taager_import_finish(p_store text, p_batch uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_rows integer; v_last record; v_full boolean; v_prev timestamptz;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  select id, rows_received, completed_at into v_last from public.taager_sync_batches
   where market = p_store and is_full and completed_at is not null and id <> p_batch order by completed_at desc limit 1;
  select max(completed_at) into v_prev from public.taager_sync_batches where market = p_store and completed_at is not null and id <> p_batch;
  update public.taager_sync_batches set completed_at = clock_timestamp(), imported_at = clock_timestamp(),
    -- A "full" read far smaller than the last full one is a partial read.
    is_full = is_full and (v_last.id is null or rows_received >= v_last.rows_received * 0.9)
   where id = p_batch and market = p_store and completed_at is null returning rows_received, is_full into v_rows, v_full;
  if v_rows is null then raise exception 'unknown_or_closed_batch' using errcode = '22023'; end if;
  -- Gone: Taager listed it at the last full read (or since) and a new full read does not hold it. Half a file never says so.
  if v_full and v_last.id is not null then
    insert into public.taager_changes(market, sku, batch_id, kind)
    select p_store, t.sku, p_batch, 'gone' from public.taager_catalog t
     where t.market = p_store and t.batch_id is distinct from p_batch and (t.seen_in_full_batch = v_last.id or t.synced_at >= v_last.completed_at)
       and coalesce((select c.kind from public.taager_changes c where c.market = p_store and c.sku = t.sku and c.kind in ('gone', 'returned') order by c.id desc limit 1), 'returned') = 'returned'
    on conflict do nothing;
  end if;
  -- A sale that ran out by its own date since the last sync.
  if v_prev is not null then
    insert into public.taager_changes(market, sku, batch_id, kind, better, was, now)
    select p_store, t.sku, p_batch, 'sale_ended', false, t.sale, '{"early": false}'::jsonb from public.taager_catalog t
     where t.market = p_store and t.batch_id = p_batch and t.sale is not null and public.taager_utc(t.sale->>'expires_at') > v_prev and public.taager_utc(t.sale->>'expires_at') <= now()
    on conflict do nothing;
  end if;
  if v_full then perform public.taager_bundles_recount(p_store, null, p_batch); end if;
  -- The new counts are the truth from here on; our orders they already hold are no longer subtracted.
  if (select r.enabled from public.stock_rules r where r.store_code = p_store) then perform public.stock_counts_refresh(p_store); perform public.stock_steps_refresh(p_store); end if;
  delete from public.taager_changes where at < now() - interval '60 days';
  return public.taager_catalog_summary(p_store);
end $function$;
CREATE OR REPLACE FUNCTION public.taager_import_rows(p_store text, p_batch uuid, p_rows jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_country text;
  v_full boolean;
  v_bad integer;
  v_n integer;
  -- When the figures were read, not when the file was opened: a file kept for a day is a day old.
  v_read timestamptz;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  select country, is_full, case when finished_at < now() - interval '1 hour' then finished_at else now() end into v_country, v_full, v_read from public.taager_sync_batches
   where id = p_batch and market = p_store and completed_at is null;
  if v_country is null then raise exception 'unknown_or_closed_batch' using errcode = '22023'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 or jsonb_array_length(p_rows) > 100 then
    raise exception 'rows_must_be_1_to_100' using errcode = '22023';
  end if;
  select count(*) into v_bad from jsonb_array_elements(p_rows) r
   where coalesce(r->>'sku', '') !~ '^[A-Za-z0-9_-]{4,64}$'
      or coalesce(r->>'product_id', '') !~ '^[0-9]{1,12}$'
      or jsonb_typeof(r->'listing') is distinct from 'object'
      or (r->'detail' is not null and jsonb_typeof(r->'detail') = 'object' and coalesce(r->'detail'->>'country', v_country) <> v_country);
  if v_bad > 0 then raise exception 'invalid_rows: %', v_bad using errcode = '22023'; end if;

  insert into public.taager_catalog as c (market, sku, product_id, variant_id, item_type, name, listing, detail, alternatives,
    batch_id, synced_at, detail_synced_at, financials, seen_in_full_batch)
  select p_store, r->>'sku', (r->>'product_id')::bigint, nullif(r->>'variant_id', '')::bigint, left(r->>'item_type', 40), left(r->>'name', 500),
    r->'listing', nullif(r->'detail', 'null'::jsonb), nullif(r->'alternatives', 'null'::jsonb),
    p_batch, v_read, case when jsonb_typeof(r->'detail') = 'object' then least(v_read, case when r->>'detail_at' ~ '^\d{4}-\d\d-\d\dT[0-9:.]+Z$' then (r->>'detail_at')::timestamptz end) end,
    r->'listing'->'financials',
    case when v_full then p_batch end
  from jsonb_array_elements(p_rows) r
  on conflict (market, sku) do update set
    product_id = excluded.product_id,
    variant_id = coalesce(excluded.variant_id, c.variant_id),
    item_type = coalesce(excluded.item_type, c.item_type),
    name = coalesce(excluded.name, c.name),
    listing = excluded.listing,
    detail = coalesce(excluded.detail, c.detail),
    alternatives = coalesce(excluded.alternatives, c.alternatives),
    batch_id = excluded.batch_id,
    synced_at = excluded.synced_at,
    detail_synced_at = coalesce(excluded.detail_synced_at, c.detail_synced_at),
    -- Change detection compares listing financials (present in quick and full syncs alike).
    previous_financials = case when c.financials is distinct from excluded.financials then c.financials else c.previous_financials end,
    price_changed_at = case when c.financials is not null and c.financials is distinct from excluded.financials then now() else c.price_changed_at end,
    financials = excluded.financials,
    seen_in_full_batch = coalesce(excluded.seen_in_full_batch, c.seen_in_full_batch);
  get diagnostics v_n = row_count;
  -- Products, not messages: a part sent twice after a broken connection counts once.
  update public.taager_sync_batches set rows_received = (select count(*) from public.taager_catalog c where c.market = p_store and c.batch_id = p_batch) where id = p_batch;
  return v_n;
end $function$;
CREATE OR REPLACE FUNCTION public.taager_pages_import(p_store text, p_pages jsonb, p_facts jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  p jsonb; f jsonb; old public.taager_info_pages; cur public.taager_market_facts; c public.store_commerce_facts;
  v_new integer := 0; v_changed integer := 0; v_same integer := 0; v_fact_changed integer := 0; v_hash text; v_decision text; v_x bigint;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if jsonb_typeof(p_pages) is distinct from 'array' or jsonb_array_length(p_pages) > 12 or jsonb_typeof(coalesce(p_facts, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_facts, '[]'::jsonb)) > 20 then
    raise exception 'invalid_payload' using errcode = '22023'; end if;
  select * into c from public.store_commerce_facts where store_code = p_store;
  if not found then raise exception 'unknown_store' using errcode = '22023'; end if;
  for p in select * from jsonb_array_elements(p_pages) loop
    if coalesce(p->>'path', '') !~ ('^/' || p_store || '/[A-Za-z0-9/_-]{1,120}$')
       or p->>'path' ~* '(auth|token|login|logout|otp|password|wallet|payout|withdraw|payment|bank|transaction|kyc|profile|account|user|phone|email|notification|order)' then
      raise exception 'page_not_allowed: %', left(coalesce(p->>'path', ''), 80) using errcode = '22023'; end if;
    if length(coalesce(p->>'text', '')) not between 20 and 60000 then raise exception 'page_text_out_of_range' using errcode = '22023'; end if;
    if (p->>'text') ~ '[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}' or coalesce(p->'api', '[]'::jsonb)::text ~ '[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}' then
      raise exception 'personal_data_in_page' using errcode = '22023'; end if;
    v_hash := md5(p->>'text');
    select * into old from public.taager_info_pages where market = p_store and path = p->>'path' order by version desc limit 1;
    if found and old.content_hash = v_hash then
      update public.taager_info_pages set last_seen_at = now(), read_at = coalesce(nullif(p->>'read_at', '')::timestamptz, read_at) where id = old.id;
      v_same := v_same + 1;
    else
      insert into public.taager_info_pages(market, path, version, title, body, links, api, content_hash, read_at, imported_by)
      values (p_store, p->>'path', coalesce(old.version, 0) + 1, left(coalesce(p->>'title', ''), 200), p->>'text',
        case when jsonb_typeof(p->'links') = 'array' then p->'links' else '[]'::jsonb end, case when jsonb_typeof(p->'api') = 'array' then p->'api' else '[]'::jsonb end,
        v_hash, nullif(p->>'read_at', '')::timestamptz, auth.uid());
      if old.id is null then v_new := v_new + 1; else v_changed := v_changed + 1; end if;
    end if;
  end loop;
  for f in select * from jsonb_array_elements(coalesce(p_facts, '[]'::jsonb)) loop
    if jsonb_typeof(f->'value') is distinct from 'object' or coalesce(f->>'source_path', '') !~ ('^/' || p_store || '/') then raise exception 'invalid_fact' using errcode = '22023'; end if;
    v_decision := case when f->>'decision' = 'agrees' then 'agrees' else 'pending' end;
    -- The figures the price guards use are judged here, not by the browser: only the planning figure itself "agrees".
    if f->>'key' = 'delivery_fee' then v_decision := case when public.taager_fact_max_fee(f->'value') = c.base_delivery_fee_minor and v_decision = 'agrees' then 'agrees' else 'pending' end;
    elsif f->>'key' = 'vat' then v_decision := case when (f->'value'->>'on_added_profit_bps') = c.base_vat_added_profit_bps::text then 'agrees' else 'pending' end;
    elsif f->>'key' in ('refusal_fee', 'return_fee') then
      v_x := case when coalesce(f->'value'->>'fee_minor', f->'value'->>'shipped_minor', '') ~ '^[0-9]{1,15}$' then coalesce(f->'value'->>'fee_minor', f->'value'->>'shipped_minor')::bigint end;
      v_decision := case when v_x = c.base_refusal_charge_minor then 'agrees' else 'pending' end;
    end if;
    select * into cur from public.taager_market_facts where market = p_store and fact_key = f->>'key' and is_current;
    if found and cur.value = f->'value' then
      update public.taager_market_facts set last_seen_at = now(), source_read_at = coalesce(nullif(f->>'source_read_at', '')::timestamptz, source_read_at),
        source_path = f->>'source_path', summary = left(coalesce(f->>'summary', ''), 600), quote = left(coalesce(f->>'quote', ''), 300) where id = cur.id;
    else
      if found then update public.taager_market_facts set is_current = false where id = cur.id; v_fact_changed := v_fact_changed + 1; end if;
      insert into public.taager_market_facts(market, fact_key, value, summary, quote, source_path, source_read_at, confidence, decision, previous_value, changed_at)
      values (p_store, f->>'key', f->'value', left(coalesce(f->>'summary', ''), 600), left(coalesce(f->>'quote', ''), 300), f->>'source_path',
        nullif(f->>'source_read_at', '')::timestamptz, case when f->>'confidence' = 'high' then 'high' else 'low' end,
        -- A fact that changed since the last sync always waits for the owner, unless it went back to our own figure.
        case when cur.id is not null and v_decision = 'agrees' and f->>'key' not in ('delivery_fee','vat','refusal_fee','return_fee') then 'pending' else v_decision end,
        cur.value, case when cur.id is not null then now() end);
    end if;
  end loop;
  return jsonb_build_object('pages_new', v_new, 'pages_changed', v_changed, 'pages_unchanged', v_same, 'facts_changed', v_fact_changed,
    'waiting', (select count(*) from public.taager_market_facts where market = p_store and is_current and decision = 'pending'),
    'guards', public.taager_facts_apply(p_store));
end $function$;
CREATE OR REPLACE FUNCTION public.taager_places_import(p_store text, p_places jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare n integer;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if jsonb_typeof(p_places) is distinct from 'array' or jsonb_array_length(p_places) > 200 then raise exception 'invalid_payload' using errcode = '22023'; end if;
  insert into public.taager_places as t (market, path, kind, name, products)
  select distinct on (x->>'path') p_store, x->>'path', x->>'kind', nullif(left(regexp_replace(coalesce(x->>'name', ''), '\s+', ' ', 'g'), 160), ''),
         case when jsonb_typeof(x->'products') = 'number' then least(greatest((x->>'products')::numeric, 0), 10000)::integer else 0 end
    from jsonb_array_elements(p_places) x
   where x->>'path' ~ '^/[A-Za-z0-9\u0600-\u06FF/_.~-]{1,200}$' and x->>'kind' in ('list', 'banner', 'offers', 'page')
     -- The same words the button itself never touches: nothing about the account, the money or the login.
     and x->>'path' !~* '(auth|token|login|logout|otp|password|wallet|payout|withdraw|payment|bank|transaction|kyc|profile|account|user|phone|email|notification|order)'
   order by x->>'path', length(coalesce(x->>'name', '')) desc
  on conflict (market, path) do update set last_seen_at = now(), kind = excluded.kind, name = coalesce(excluded.name, t.name), products = greatest(excluded.products, 0);
  get diagnostics n = row_count;
  return n;
end $function$;
CREATE OR REPLACE FUNCTION public.taager_sections_import(p_store text, p_sections jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s text; v jsonb; n integer; v_out jsonb := '{}'::jsonb; v_batch uuid; v_lists integer := 0; v_short boolean;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if jsonb_typeof(p_sections) is distinct from 'object' then raise exception 'invalid_payload' using errcode = '22023'; end if;
  for s, v in select * from jsonb_each(p_sections) loop
    if s not in ('best_seller', 'featured') then
      if s !~ '^list:[a-z0-9_-]{1,60}$' or v_lists >= 20 then continue; end if;
      v_lists := v_lists + 1;
    end if;
    begin
    if jsonb_typeof(v->'skus') is distinct from 'array' or jsonb_array_length(v->'skus') > 5000 then raise exception 'invalid_payload' using errcode = '22023'; end if;
    -- How it was read (sync v9). An older file never replaces a newer reading.
    -- Less than half of a list read in the last 7 days, or marked so by the button: not sure, and the old one stays.
    v_short := coalesce(v->>'state' = 'unsure' or (v->>'state' in ('read', 'empty') and (select (count(*) >= 4 or (count(*) > 0 and jsonb_array_length(v->'skus') = 0)) and count(*) > 2 * jsonb_array_length(v->'skus') and max(coalesce(t.read_at, t.imported_at)) > now() - interval '7 days'
                  from public.taager_sections t where t.market = p_store and t.section = s)), false);
    if v_short then v := v || '{"state": "unsure", "complete": false}'::jsonb; end if;
    if v->>'state' in ('read', 'empty', 'missing', 'failed', 'unsure') then
      insert into public.taager_list_reads as r (market, section, state, read_at, products, pages, complete, prices, stop)
      values (p_store, s, v->>'state', coalesce(nullif(v->>'read_at', '')::timestamptz, now()), jsonb_array_length(v->'skus'),
              least(500, greatest(0, case when jsonb_typeof(v->'pages') = 'number' then (v->>'pages')::numeric else 0 end))::integer, coalesce(v->'complete' = 'true'::jsonb, false),
              case when jsonb_typeof(v->'prices') = 'object' then v->'prices' else '{}'::jsonb end, case when jsonb_typeof(v->'stop') = 'object' then v->'stop' end)
      on conflict (market, section) do update set state = excluded.state, read_at = excluded.read_at, products = excluded.products, pages = excluded.pages, complete = excluded.complete, stop = excluded.stop, prices = case when excluded.state = 'unsure' then r.prices else excluded.prices end
       where excluded.read_at >= r.read_at;
    end if;
    -- A list that came back empty (the page did not load) never erases the stored one.
    if v_short or jsonb_array_length(v->'skus') = 0 then v_out := v_out || jsonb_build_object(s, 'kept'); continue; end if;
    -- An older file never replaces a newer list.
    if coalesce(nullif(v->>'read_at', '')::timestamptz, now()) < (select max(coalesce(t.read_at, t.imported_at)) from public.taager_sections t where t.market = p_store and t.section = s) then v_out := v_out || jsonb_build_object(s, 'kept'); continue; end if;
    -- New in a list we already knew: the first reading of a list is not news.
    if exists (select 1 from public.taager_sections t where t.market = p_store and t.section = s) then
      select b.id into v_batch from public.taager_sync_batches b where b.market = p_store and b.completed_at is not null order by b.completed_at desc limit 1;
      insert into public.taager_changes(market, sku, batch_id, kind, now)
      select p_store, x.sku, v_batch, case s when 'best_seller' then 'new_best_seller' when 'featured' then 'new_featured' else 'new_in_list' end, jsonb_build_object('list', s, 'rank', min(x.n))
        from jsonb_array_elements_text(v->'skus') with ordinality as x(sku, n)
       where x.sku ~ '^[A-Za-z0-9_-]{1,80}$' and not exists (select 1 from public.taager_sections t where t.market = p_store and t.section = s and t.sku = x.sku)
       group by x.sku on conflict do nothing;
    end if;
    delete from public.taager_sections where market = p_store and section = s;
    insert into public.taager_sections(market, section, sku, rank, read_at)
    select p_store, s, x.sku, min(x.n)::integer, nullif(v->>'read_at', '')::timestamptz
      from jsonb_array_elements_text(v->'skus') with ordinality as x(sku, n)
     where x.sku ~ '^[A-Za-z0-9_-]{1,80}$'
     group by x.sku;
    get diagnostics n = row_count;
    v_out := v_out || jsonb_build_object(s, n);
    -- Only this list is undone; the ones before and after it stay.
    exception when others then v_out := v_out || jsonb_build_object(s, 'failed: ' || left(sqlerrm, 160)); end;
  end loop;
  insert into public.taager_list_checks(market, checked_at, result) values (p_store, '-infinity', '{}'::jsonb) on conflict (market) do update set checked_at = '-infinity';
  return v_out;
end $function$;
CREATE OR REPLACE FUNCTION public.taager_stock_finish(p_store text, p_batch uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_rows integer; v_prices integer; v_steps integer := 0;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  -- The work after a sync (prices, offers) runs only when Taager changed a price of a product on sale. No Telegram report for a stock run.
  select count(*) into v_prices from public.taager_catalog t join public.brain_listings b on (b.store_code, b.sku) = (t.market, t.sku) and b.paused is null
   where t.market = p_store and t.batch_id = p_batch and t.price_changed_at >= (select y.imported_at from public.taager_sync_batches y where y.id = p_batch);
  update public.taager_sync_batches y set completed_at = clock_timestamp(), imported_at = clock_timestamp(), is_full = false, handled_at = case when v_prices = 0 then now() end,
      -- Quiet, unless the message of a sync just before it is still to come: that one is then told with it.
      reported_at = case when v_prices = 0 or not exists (select 1 from public.taager_sync_batches n where n.market = p_store and n.handled_at is null and n.completed_at is not null and n.id <> p_batch) then now() end
   where y.id = p_batch and y.market = p_store and y.completed_at is null and y.source = 'taager-stock' returning y.rows_received into v_rows;
  if v_rows is null then raise exception 'unknown_or_closed_batch' using errcode = '22023'; end if;
  if (select r.enabled from public.stock_rules r where r.store_code = p_store) then perform public.stock_counts_refresh(p_store); v_steps := public.stock_steps_refresh(p_store); end if;
  delete from public.taager_sync_batches y where y.market = p_store and y.source = 'taager-stock' and y.imported_at < now() - interval '3 days' and y.handled_at is not null
     and not exists (select 1 from public.taager_catalog t where t.market = p_store and t.batch_id = y.id) and not exists (select 1 from public.taager_changes g where g.batch_id = y.id);
  return jsonb_build_object('rows', v_rows, 'prices', v_prices, 'steps', v_steps, 'closed', (select count(*) from public.stock_steps s where s.store_code = p_store and s.step = 'closed'), 'low', (select count(*) from public.stock_steps s where s.store_code = p_store and s.step = 'low'));
end $function$;
CREATE OR REPLACE FUNCTION public.taager_stock_rows(p_store text, p_batch uuid, p_rows jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_read timestamptz; v_n integer;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  select case when finished_at < now() - interval '1 hour' then finished_at else now() end into v_read from public.taager_sync_batches where id = p_batch and market = p_store and completed_at is null and source = 'taager-stock';
  if v_read is null then raise exception 'unknown_or_closed_batch' using errcode = '22023'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) not between 1 and 500 then raise exception 'rows_must_be_1_to_500' using errcode = '22023'; end if;
  if exists (select 1 from jsonb_array_elements(p_rows) r where coalesce(r->>'sku', '') !~ '^[A-Za-z0-9_-]{4,64}$' or jsonb_typeof(r->'stock') is distinct from 'object' and r->'stock' is distinct from 'null'::jsonb or jsonb_typeof(r->'financials') is distinct from 'object') then
    raise exception 'invalid_rows' using errcode = '22023';
  end if;
  update public.taager_catalog c set
      listing = c.listing || jsonb_build_object('stockAvailability', r.stock, 'financials', r.fin), batch_id = p_batch, synced_at = v_read,
      previous_financials = case when c.financials is distinct from r.fin then c.financials else c.previous_financials end,
      price_changed_at = case when c.financials is not null and c.financials is distinct from r.fin then now() else c.price_changed_at end, financials = r.fin
    from (select distinct on (x->>'sku') x->>'sku' as sku, x->'stock' as stock, x->'financials' as fin from jsonb_array_elements(p_rows) x) r
   where c.market = p_store and c.sku = r.sku and (c.listing->'stockAvailability' is distinct from r.stock or c.financials is distinct from r.fin
      or exists (select 1 from public.brain_listings b where b.store_code = p_store and b.sku = c.sku and b.paused is null) or exists (select 1 from public.stock_counts k where k.store_code = p_store and k.sku = c.sku));
  get diagnostics v_n = row_count;
  update public.taager_sync_batches set rows_received = rows_received + jsonb_array_length(p_rows) where id = p_batch;
  return v_n;
end $function$;
CREATE OR REPLACE FUNCTION public.woo_site_apply(p_store text, p_skus text[], p_hooks jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_required integer; v_missing text[]; v_hidden integer := 0; v_back integer := 0; v_refused boolean := false;
  v_site integer := coalesce(array_length(p_skus, 1), 0); v_hooks_ok boolean := coalesce((p_hooks->>'ok')::boolean, true); v_detail text;
begin
  if p_store not in (select code from public.stores) then raise exception 'unknown store'; end if;
  create temporary table _need on commit drop as
    select distinct s.listing_id, s.sku from public.brain_listing_state(p_store) s
     where s.sku is not null and (s.hidden_reason is null or s.hidden_reason in ('in_family', 'out_of_stock', 'margin_below_floor', 'below_supplier_cost', 'stale_sync', 'few_left_old_sync', 'stock_closed', 'under_supplier_minimum', 'over_supplier_maximum', 'margin_below_share', 'bundle_contents_changed'))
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
end $function$;
drop table if exists public.taager_price_holds, public.taager_file_rows, public.taager_file_limits;
alter table public.taager_sync_batches drop column if exists verdict, drop column if exists checks, drop column if exists judged_at, drop column if exists decided_by;
