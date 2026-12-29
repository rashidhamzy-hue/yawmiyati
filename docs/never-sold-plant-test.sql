-- Rollback-only test for 20261231192000: hemp, hashish, cannabis and CBD are never sold, and only an approved first picture is shown (owner, 29 Dec 2026).
begin;
do $$
declare t text; res jsonb; a uuid; b uuid; w text; v jsonb; m text := '11111111-2222-3333-4444-555555555557.jpg'; g text := '21111111-2222-3333-4444-555555555557.jpg';
  v_page jsonb := '{"title":"مرطبان تجربة الزمرد السابع","subtitle":"","description":"وصف المنتج.","bullets":["نقطة"],"specs":[],"faq":[],"seo":{"slug":"hair-care-oil-nsp"}}'; set_page jsonb;
begin
  -- The words, the same cases as src/test/brain-core.test.ts.
  foreach t in array array['Afghan Hemp & Rosemary Hair Growth Elixir', 'زيت الحشيش الأفغاني للشعر', 'زيت الحشيشة الأفغانية', 'كريم بزيت القنّب', 'CBD oil 30ml', 'Cannabis seed cream', 'زيت كانابيس', 'ماريجوانا', 'Hashish oil', repeat('وصف طويل ', 300) || 'زيت الحشيش', '{"d": "a\nhemp"}'] loop
    if not public.never_sold_plant(t) then raise exception 'let through: %', left(t, 60); end if; end loop;
  foreach t in array array['ماكينة قص الحشيش الكهربائية', 'سجادة حشيش صناعي', 'كريم بخلاصة حشيشة الملاك الصينية', 'قطاعة قنبيط', 'قنبلة فوار للحمام', 'Homestead lamp', 'https://media.taager.com/3cbd1111-2cbd-4thc-8888-aaaacbdaaaaa.jpg'] loop
    if public.never_sold_plant(t) then raise exception 'wrongly refused: %', t; end if; end loop;

  insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials)
  select 'ae', x.sku, x.id, 0, x.kind, 'emerald trial jar seven', '{}', jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array('https://media.taager.com/' || m, 'https://media.taager.com/' || g), 'bundleItems', x.items)), '{"price":60,"originalPrice":40,"profit":20}'
    from (values ('NSPL0001', 900000941, 'product', null::jsonb), ('NSPL0002', 900000942, 'product', null), ('NSPL0003', 900000943, 'product', null)) x(sku, id, kind, items);
  res := public.brain_publish_prepared('ae', jsonb_build_array(jsonb_build_object('product_id', 900000941, 'variation_id', 0, 'price_minor', 7900, 'category', 'beauty', 'content', v_page, 'pictures', jsonb_build_array(jsonb_build_object('id', m, 'alt', 'زجاجة زيت')))), 'test');
  select listing_id into a from public.brain_listings where store_code = 'ae' and sku = 'NSPL0001';
  if a is null then raise exception 'the test product is not on the store: %', res; end if;
  update public.stores set catalog_release_enabled = true where code = 'ae';
  if (select hidden_reason from public.brain_listing_state('ae') where listing_id = a) is not null then raise exception 'not shown: %', (select hidden_reason from public.brain_listing_state('ae') where listing_id = a); end if;

  -- The picture rule. No approval, or another first picture: not shown, also after it was out of stock and came back. Approved: shown.
  update public.brain_listings set extras = extras - 'main_picture_ok' where store_code = 'ae' and listing_id = a;
  select hidden_reason into w from public.brain_listing_state('ae') where listing_id = a; if w is distinct from 'picture_not_approved' then raise exception 'unapproved: %', w; end if;
  update public.taager_catalog set detail = detail || '{"gone": true}', listing = jsonb_build_object('availability', 'not_available') where market = 'ae' and sku = 'NSPL0001';
  update public.taager_catalog set listing = '{}' where market = 'ae' and sku = 'NSPL0001';
  if exists (select 1 from public.current_catalog_release('ae') where listing_id = a) then raise exception 'came back without an approved picture'; end if;
  perform public.public_snapshot_refresh('ae');
  if exists (select 1 from public.public_snapshot_pages where store_code = 'ae' and listing_id = a) then raise exception 'its page is still served'; end if;
  update public.brain_listings set extras = extras || jsonb_build_object('main_picture_ok', g) where store_code = 'ae' and listing_id = a;
  if (select hidden_reason from public.brain_listing_state('ae') where listing_id = a) is distinct from 'picture_not_approved' then raise exception 'another picture was approved'; end if;
  update public.brain_listings set extras = extras || jsonb_build_object('main_picture_ok', m) where store_code = 'ae' and listing_id = a;
  if (select hidden_reason from public.brain_listing_state('ae') where listing_id = a) is not null then raise exception 'approved, but not shown'; end if;

  -- A sync brings the word into Taager's text: off sale for good, and no switch brings it back.
  update public.taager_catalog set detail = detail || jsonb_build_object('description', E'زيت\nالحشيش الأفغاني') where market = 'ae' and sku = 'NSPL0001';
  select paused into v from public.brain_listings where store_code = 'ae' and listing_id = a;
  if v->>'kind' is distinct from 'retired' or public.listing_pause_class(v) <> 'never' then raise exception 'sync: %', v; end if;
  update public.brain_listings set paused = null where store_code = 'ae' and listing_id = a;
  if (select paused->>'kind' from public.brain_listings where store_code = 'ae' and listing_id = a) is distinct from 'retired' then raise exception 'switched on again'; end if;

  -- A publish: the word in Taager's text, in our page, or in a piece of a set.
  update public.taager_catalog set name = 'CBD drops' where market = 'ae' and sku = 'NSPL0002';
  update public.taager_catalog set item_type = 'bundle', detail = jsonb_set(detail, '{variant,bundleItems}', '[{"sku": "NSPL0002", "quantity": 1, "name": "drops"}, {"sku": "NSPL0009", "quantity": 1, "name": "comb"}]') where market = 'ae' and sku = 'NSPL0003';
  set_page := jsonb_set(jsonb_set(v_page, '{title}', '"صندوق تجربة المرجان التاسع"'), '{seo,slug}', '"drops-comb-nsp"');
  res := public.brain_publish_prepared('ae', jsonb_build_array(
    jsonb_build_object('product_id', 900000942, 'variation_id', 0, 'price_minor', 7900, 'category', 'beauty', 'content', jsonb_set(jsonb_set(v_page, '{title}', '"قارورة تجربة الياقوت الثامن"'), '{seo,slug}', '"drops-nsp"'), 'pictures', jsonb_build_array(jsonb_build_object('id', m, 'alt', 'زجاجة قطرات'))),
    jsonb_build_object('product_id', 900000943, 'variation_id', 0, 'price_minor', 7900, 'category', 'beauty', 'content', set_page, 'pictures', jsonb_build_array(jsonb_build_object('id', g, 'alt', 'طقم قطرات مع مشط')))), 'test');
  if exists (select 1 from public.brain_listing_state('ae') s where s.sku in ('NSPL0002', 'NSPL0003') and s.hidden_reason is null) then raise exception 'published: %', res; end if;
  if (select count(*) from public.brain_listings where store_code = 'ae' and sku in ('NSPL0002', 'NSPL0003') and paused->>'kind' = 'retired') <> 2 then raise exception 'not refused by this rule: %', res; end if;
  if not public.taager_never_sold('ae', 'NSPL0003') or public.taager_never_sold('ae', 'NSPL0009') then raise exception 'pieces of a set'; end if;
  select listing_id into b from public.brain_listings where store_code = 'ae' and paused is null and sku not like 'NSPL%' limit 1;
  if b is not null then
    update public.brain_listings set page = jsonb_set(page, '{description}', '"زيت بذور القنب"') where store_code = 'ae' and listing_id = b;
    if (select paused->>'kind' from public.brain_listings where store_code = 'ae' and listing_id = b) is distinct from 'retired' then raise exception 'our page'; end if;
  end if;
  if exists (select 1 from public.brain_listings l where l.paused is null and (public.never_sold_plant(l.page::text) or public.taager_never_sold(l.store_code, l.sku))) then raise exception 'one is still on sale'; end if;
  if has_function_privilege('anon', 'public.taager_never_sold(text,text)', 'execute') or has_function_privilege('authenticated', 'public.never_sold_plant(text)', 'execute') then raise exception 'rights'; end if;
end $$;
rollback;
