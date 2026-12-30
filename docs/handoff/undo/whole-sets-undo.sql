-- Undo of 20270113090000_whole_sets.sql: a set with a part Taager does not list alone is sold on Taager's own flag again. The five corrected pages stay as they are: their number of pieces is true.
create function pg_temp.swap(p_fn text, p_now text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(d) - length(replace(d, p_now, ''))) / length(p_now);
begin
  if n <> 1 then raise exception '%: expected the text once, found % times: %', p_fn, n, left(p_now, 90); end if;
  execute replace(d, p_now, p_new);
end $$;
select pg_temp.swap(p.oid::regprocedure::text, $o$          where jsonb_typeof(i->'quantity') = 'number' and (i->>'quantity')::int between 1 and 50)$o$,
  $n$          join lateral (select x.name from public.taager_catalog x where x.market = p_store and x.sku = i->>'sku' order by x.synced_at desc limit 1) c on true
          where jsonb_typeof(i->'quantity') = 'number' and (i->>'quantity')::int between 1 and 50 and length(btrim(coalesce(c.name, ''))) > 0)$n$) from pg_proc p where p.proname = 'brain_publish_approved_core' and p.pronamespace = 'public'::regnamespace;
select pg_temp.swap('public.brain_listing_state_base(text)', $o$      when t.item_type = 'bundle' and t.pieces_unknown then 'set_part_unknown'
$o$, '');
select pg_temp.swap('public.brain_listing_state_base(text)', $o$(public.taager_contents(t.detail) <> coalesce(bp.contents, '[]'::jsonb) or not public.bundle_count_true(b.extras, t.detail)) then$o$, $n$public.taager_contents(t.detail) <> coalesce(bp.contents, '[]'::jsonb) then$n$);
select pg_temp.swap(p.oid::regprocedure::text, $o$'price_to_confirm', 'set_part_unknown', $o$, $n$'price_to_confirm', $n$) from pg_proc p where p.proname = 'woo_site_apply' and p.pronamespace = 'public'::regnamespace;
select pg_temp.swap('public.owner_channel_checks(timestamptz)', $o$'price_to_confirm', 'set_part_unknown');$o$, $n$'price_to_confirm');$n$);
select pg_temp.swap('public.brain_bundle_page_confirm(text, uuid)', $o$  if not (select public.bundle_count_true(l.extras, t.detail) from public.brain_listings l join public.taager_catalog t on (t.market, t.sku) = (l.store_code, l.sku) where l.store_code = p_store and l.listing_id = p_listing) then
    raise exception 'page_count_differs' using errcode = '22023'; end if;
  if b.contents = coalesce(b.was, '[]'::jsonb) then return false; end if;$o$, $n$  if b.contents = coalesce(b.was, '[]'::jsonb) then return false; end if;$n$);
drop function public.bundle_count_true(jsonb, jsonb);
insert into public.public_snapshot_changes(soft, store_code) select true, s.code from public.stores s;
