-- A set is sold only whole (owner, 30 Dec 2026; docs/handoff/SESSION-33.md).
--   1. A Taager set with a part that Taager's last full file does not hold (or whose contents were never read) is hidden, 'set_part_unknown', until a full file
--      holds every part again. Until now it was sold on Taager's own flag. It comes back by itself.
--   2. The number of pieces a page states is Taager's. The publish step left a part out when Taager did not list it alone; now every part counts, and a page
--      whose count differs is hidden as 'bundle_contents_changed'.
--   3. The five pages that stated one piece too few get the missing part, in the words the page itself already uses.
create function pg_temp.swap(p_fn text, p_now text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(d) - length(replace(d, p_now, ''))) / length(p_now);
begin
  if n <> 1 then raise exception '%: expected the text once, found % times: %', p_fn, n, left(p_now, 90); end if;
  execute replace(d, p_now, p_new);
end $$;

/* What the page says it holds is what Taager sends. A page that lists no parts states no number. */
create function public.bundle_count_true(p_extras jsonb, p_detail jsonb) returns boolean language sql immutable set search_path = '' as $$
  select x.said is null or x.said = (select coalesce(sum((e->>'n')::numeric), 0) from jsonb_array_elements(public.taager_contents(p_detail)) e)
    from (select sum(case when jsonb_typeof(e->'quantity') = 'number' then (e->>'quantity')::numeric else 1 end) as said
            from jsonb_array_elements(case when jsonb_typeof(p_extras->'bundle') = 'array' then p_extras->'bundle' else '[]'::jsonb end) e) x
$$;
revoke all on function public.bundle_count_true(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.bundle_count_true(jsonb, jsonb) to service_role;

-- The publish step: every part of the set, listed alone or not.
select pg_temp.swap(p.oid::regprocedure::text, $o$          join lateral (select x.name from public.taager_catalog x where x.market = p_store and x.sku = i->>'sku' order by x.synced_at desc limit 1) c on true
          where jsonb_typeof(i->'quantity') = 'number' and (i->>'quantity')::int between 1 and 50 and length(btrim(coalesce(c.name, ''))) > 0)$o$,
  $n$          where jsonb_typeof(i->'quantity') = 'number' and (i->>'quantity')::int between 1 and 50)$n$) from pg_proc p where p.proname = 'brain_publish_approved_core' and p.pronamespace = 'public'::regnamespace;

create temporary table fixed_sets(store text, sku text, part text, name text) on commit drop;
insert into fixed_sets values
  ('eg', 'EG050701MHB70000', 'EG050106SAFN99', 'إسفنجة تنظيف الزجاج'),
  ('eg', 'EG050701SBLT99', 'EG050401TFBC99', 'حقيبة عدة بكشاف'),
  ('eg', 'EG050701BMMK99', 'EG030107JHJ99', 'علبة ملمّع خشب بشمع النحل'),
  ('sa', 'SA040503DHLU0099', 'SA040303DH0099', 'جل تقشير بخلاصة الخوخ'),
  ('om', 'OM050701WCR999', 'OM0501102PBFC99', 'جامب ستارتر مع كابل الملاقط');
update public.brain_product_analysis a
   set content = jsonb_set(a.content, '{set_pieces}', (case when jsonb_typeof(a.content->'set_pieces') = 'array' then a.content->'set_pieces' else '[]'::jsonb end) || jsonb_build_object('sku', f.part, 'name', f.name)), updated_at = now()
  from fixed_sets f join public.brain_listings b on b.store_code = f.store and b.sku = f.sku
 where (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, b.store_code, b.taager_product_id, b.taager_variant_id) and jsonb_typeof(a.content) = 'object'
   and not coalesce(a.content->'set_pieces' @> jsonb_build_array(jsonb_build_object('sku', f.part, 'name', f.name)), false);
update public.brain_listings b
   set extras = jsonb_set(b.extras, '{bundle}', (b.extras->'bundle') || jsonb_build_object('name', f.name, 'what', null, 'quantity', (i->>'quantity')::integer,
         'image', substring(i->>'thumbnail' from '^https://media\.taager\.com/([0-9a-f-]{36}\.(?:jpe?g|png|webp))$'))), updated_at = now()
  from fixed_sets f join public.taager_catalog t on t.market = f.store and t.sku = f.sku
       cross join lateral jsonb_array_elements(case when jsonb_typeof(t.detail->'variant'->'bundleItems') = 'array' then t.detail->'variant'->'bundleItems' else '[]'::jsonb end) i
 where b.store_code = f.store and b.sku = f.sku and i->>'sku' = f.part and jsonb_typeof(b.extras->'bundle') = 'array' and not public.bundle_count_true(b.extras, t.detail);

select pg_temp.swap('public.brain_listing_state_base(text)', $o$      when sy.step <> 'fresh' and public.taager_nearly_out(t) then$o$, $n$      when t.item_type = 'bundle' and t.pieces_unknown then 'set_part_unknown'
      when sy.step <> 'fresh' and public.taager_nearly_out(t) then$n$);
select pg_temp.swap('public.brain_listing_state_base(text)', $o$public.taager_contents(t.detail) <> coalesce(bp.contents, '[]'::jsonb) then$o$, $n$(public.taager_contents(t.detail) <> coalesce(bp.contents, '[]'::jsonb) or not public.bundle_count_true(b.extras, t.detail)) then$n$);
-- A page is confirmed only when it states the number of pieces Taager sends now.
select pg_temp.swap('public.brain_bundle_page_confirm(text, uuid)', $o$  if b.contents = coalesce(b.was, '[]'::jsonb) then return false; end if;$o$, $n$  if not (select public.bundle_count_true(l.extras, t.detail) from public.brain_listings l join public.taager_catalog t on (t.market, t.sku) = (l.store_code, l.sku) where l.store_code = p_store and l.listing_id = p_listing) then
    raise exception 'page_count_differs' using errcode = '22023'; end if;
  if b.contents = coalesce(b.was, '[]'::jsonb) then return false; end if;$n$);
-- Hidden for a while, not lost: still needed on the order site, and no "products disappeared" alarm.
select pg_temp.swap(p.oid::regprocedure::text, $o$'price_to_confirm', $o$, $n$'price_to_confirm', 'set_part_unknown', $n$) from pg_proc p where p.proname = 'woo_site_apply' and p.pronamespace = 'public'::regnamespace;
select pg_temp.swap('public.owner_channel_checks(timestamptz)', $o$'stock_closed', 'price_to_confirm');$o$, $n$'stock_closed', 'price_to_confirm', 'set_part_unknown');$n$);
insert into public.public_snapshot_changes(soft, store_code) select true, s.code from public.stores s;
