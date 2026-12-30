-- Recall (owner, 30 December 2026; docs/handoff/RECALL.md): one product is stopped in every store at once, with every set that holds it, and stays stopped until
-- the owner lifts it: no sync, nightly step or picture brings it back. The orders and phones that have it are listed for the signed-in owner only.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;

create table public.product_recalls (id uuid primary key default gen_random_uuid(), recall uuid not null, store_code text not null references public.stores(code), sku text not null, title text,
  reason text not null check (length(btrim(reason)) between 3 and 300), at timestamptz not null default now(), by_user uuid, ended_at timestamptz, ended_by uuid);
create unique index product_recalls_one on public.product_recalls(store_code, sku) where ended_at is null;
alter table public.product_recalls enable row level security; revoke all on public.product_recalls from public, anon, authenticated;
create function public.recalled_now(p_store text) returns text[] language sql stable security definer set search_path to '' as $$
  select coalesce(array_agg(r.sku), '{}') from public.product_recalls r where r.store_code = p_store and r.ended_at is null $$;
/** The product itself, or a set of Taager's that holds it. */
create function public.is_recalled(p_store text, p_sku text) returns boolean language sql stable security definer set search_path to '' as $$
  select p_sku = any(c.skus) or (cardinality(c.skus) > 0 and exists (select 1 from public.taager_catalog t cross join lateral jsonb_array_elements(public.taager_contents(t.detail)) e
     where t.market = p_store and t.sku = p_sku and e->>'id' = any(c.skus))) from (select public.recalled_now(p_store) as skus) c $$;

-- Every page, list, set and order asks this one rule; an address of a recalled product answers "gone" at once.
select pg_temp.swap('public.brain_listing_state_base(text)', $o$  lost as materialized ($o$, $n$  called as materialized (select public.recalled_now(p_store) as skus),
  lost as materialized ($n$);
select pg_temp.swap('public.brain_listing_state_base(text)', $o$      when b.paused is not null then 'paused'$o$, $n$      when b.sku = any((select called.skus from called)::text[]) or ((select cardinality(called.skus) from called) > 0 and exists (select 1 from jsonb_array_elements(public.taager_contents(t.detail)) c where c->>'id' = any((select called.skus from called)::text[]))) then 'recalled'
      when b.paused is not null then 'paused'$n$);
select pg_temp.swap('public.public_product_status(text, text)', $o$  v_class := public.listing_pause_class(b.paused);$o$, $n$  if public.is_recalled(p_store, b.sku) then return jsonb_build_object('state', 'gone'); end if;
  v_class := public.listing_pause_class(b.paused);$n$);

/** The words of an address, for "the same product in another store": stores share neither codes nor pictures. */
create function public.recall_words(p_slug text) returns text[] language sql immutable set search_path to '' as $$
  select array(select distinct regexp_replace(w, '(s|es)$', '') from regexp_split_to_table(regexp_replace(p_slug, '-[0-9]+$', ''), '-') w where length(w) > 1 and w not in ('with', 'for', 'and', 'the', 'of', 'in', 'set', 'piece', 'pieces', 'pack')) $$;
create function public.owner_recall_find(p_store text, p_sku text) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v text[]; r jsonb;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  select public.recall_words(c.slug) into v from public.brain_listings b join public.country_listings c on (c.store_code, c.id) = (b.store_code, b.listing_id) where b.store_code = p_store and b.sku = p_sku limit 1;
  if v is null then raise exception 'unknown_product' using errcode = '22023'; end if;
  with a as (select b.store_code, b.sku, c.title, b.media->0->>'id' as image, public.recall_words(c.slug) as ws, c.status = 'published' and b.paused is null as open from public.brain_listings b join public.country_listings c on (c.store_code, c.id) = (b.store_code, b.listing_id)),
  s as (select a.*, case when a.sku = p_sku then 1.0 else 2.0 * cardinality(array(select unnest(a.ws) intersect select unnest(v))) / greatest(cardinality(a.ws) + cardinality(v), 1) end as near from a),
  k as (select s.*, row_number() over (partition by s.store_code order by s.near desc, s.open desc, s.sku) as n from s where s.near >= 0.45 or (s.store_code, s.sku) = (p_store, p_sku))
  select coalesce(jsonb_agg(jsonb_build_object('store', k.store_code, 'sku', k.sku, 'title', k.title, 'image', k.image, 'itself', (k.store_code, k.sku) = (p_store, p_sku), 'likely', k.near >= 0.65,
      'recalled', k.sku = any(public.recalled_now(k.store_code))) order by (k.store_code, k.sku) = (p_store, p_sku) desc, k.near desc), '[]') into r from k where k.n <= 4 or (k.store_code, k.sku) = (p_store, p_sku);
  return r;
end $$;
/** Stops them all in one step. An order that is being taken in this second is refused by the same rule. */
create function public.owner_recall(p_items jsonb, p_reason text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_id uuid := gen_random_uuid(); n integer;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 40 then raise exception 'nothing_chosen' using errcode = '22023'; end if;
  if length(btrim(coalesce(p_reason, ''))) not between 3 and 300 then raise exception 'a reason is required' using errcode = '22023'; end if;
  insert into public.product_recalls(recall, store_code, sku, title, reason, by_user)
    select distinct on (b.store_code, b.sku) v_id, b.store_code, b.sku, c.title, btrim(p_reason), auth.uid() from jsonb_array_elements(p_items) i join public.brain_listings b on b.store_code = i->>'store' and b.sku = i->>'sku'
      join public.country_listings c on (c.store_code, c.id) = (b.store_code, b.listing_id) order by b.store_code, b.sku
    on conflict (store_code, sku) where ended_at is null do nothing;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'nothing_to_stop' using errcode = '22023'; end if;
  insert into public.public_snapshot_changes(soft, store_code) select distinct false, r.store_code from public.product_recalls r where r.recall = v_id;
  insert into public.owner_channel_log(who, via, what, subject) select auth.uid(), 'admin', 'Product recalled in ' || n || case n when 1 then ' store entry' else ' store entries' end, left(max(r.title), 120) from public.product_recalls r where r.recall = v_id;
  return jsonb_build_object('recall', v_id, 'stopped', n);
end $$;
create function public.owner_recall_end(p_recall uuid) returns integer language plpgsql security definer set search_path to '' as $$
declare n integer;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.public_snapshot_changes(soft, store_code) select distinct false, r.store_code from public.product_recalls r where r.recall = p_recall and r.ended_at is null;
  update public.product_recalls set ended_at = now(), ended_by = auth.uid() where recall = p_recall and ended_at is null; get diagnostics n = row_count;
  if n > 0 then insert into public.owner_channel_log(who, via, what, subject) select auth.uid(), 'admin', 'Recall lifted', left(max(r.title), 120) from public.product_recalls r where r.recall = p_recall; end if;
  return n;
end $$;

/** Every order that has one of these products, on its own or inside a set, from our own list and from the order site's. No name, no phone. */
create function public.recall_orders(p_recall uuid) returns table(store_code text, order_number text, woo_order_id bigint, event_id uuid, placed_at timestamptz, state text, pieces numeric) language sql stable security definer set search_path to '' as $$
  with k as (select r.store_code, r.sku as code, 1::numeric as holds from public.product_recalls r where r.recall = p_recall
    union all select r.store_code, t.sku, sum(coalesce(nullif(e->>'n', '')::numeric, 1)) from public.product_recalls r join public.taager_catalog t on t.market = r.store_code and t.item_type = 'bundle' cross join lateral jsonb_array_elements(public.taager_contents(t.detail)) e
      where r.recall = p_recall and e->>'id' = r.sku group by 1, 2),
  o as (select s.store_code, s.order_number, s.connector_order_id as woo, s.event_id, s.created_at as at, s.status, s.items from public.store_orders s
    union all select w.store_code, w.order_number, w.woo_order_id, null, w.placed_at, w.status, w.items from public.order_tracking w),
  h as (select o.store_code, o.order_number, o.woo, o.event_id, o.at, o.status, sum((i->>'quantity')::numeric * k.holds) as pieces from o cross join lateral jsonb_array_elements(case when jsonb_typeof(o.items) = 'array' then o.items else '[]' end) i
      join k on k.store_code = o.store_code and k.code = i->>'sku' group by 1, 2, 3, 4, 5, 6)
  -- The order site's word on the state is the newer one; our own list knows the event of the safe copy.
  select g.store_code, coalesce(max(g.order_number) filter (where g.event_id is not null), max(g.order_number)), max(g.woo), (array_agg(g.event_id) filter (where g.event_id is not null))[1], min(g.at),
         coalesce(max(g.status) filter (where g.event_id is null), max(g.status)), max(g.pieces) from h g group by g.store_code, coalesce(g.woo::text, g.order_number) $$;
create function public.owner_recalls() returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('recall', x.recall, 'at', x.at, 'reason', x.reason, 'ended_at', x.ended_at, 'items', x.items, 'orders', (select count(*) from public.recall_orders(x.recall)))
      order by x.ended_at is null desc, x.at desc), '[]') from (select r.recall, min(r.at) as at, max(r.reason) as reason, case when bool_and(r.ended_at is not null) then max(r.ended_at) end as ended_at,
        jsonb_agg(jsonb_build_object('store', r.store_code, 'sku', r.sku, 'title', r.title) order by r.store_code) as items from public.product_recalls r group by 1 order by min(r.at) desc limit 20) x);
end $$;
/** For the order function only when the owner's own session asks: with the sealed copies of orders that are not at the order site yet. Every look is written down. */
create function public.owner_recall_orders(p_recall uuid) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v jsonb;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('store', o.store_code, 'order', o.order_number, 'site_id', o.woo_order_id, 'event_id', o.event_id, 'at', o.placed_at, 'state', o.state, 'pieces', o.pieces, 'box', k.box) order by o.placed_at desc), '[]') into v
    from (select * from public.recall_orders(p_recall) order by placed_at desc limit 1000) o left join public.order_copies k on (k.store_code, k.order_number) = (o.store_code, o.order_number);
  insert into public.owner_channel_log(who, via, what, subject) values (auth.uid(), 'admin', 'Recall: names and phones shown', jsonb_array_length(v) || ' orders');
  return v;
end $$;

do $$ declare f text; begin
  foreach f in array array['recalled_now(text)', 'is_recalled(text, text)', 'recall_words(text)', 'recall_orders(uuid)'] loop execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; end loop;
  foreach f in array array['owner_recall_find(text, text)', 'owner_recall(jsonb, text)', 'owner_recall_end(uuid)', 'owner_recalls()', 'owner_recall_orders(uuid)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated, service_role'; end loop;
end $$;
