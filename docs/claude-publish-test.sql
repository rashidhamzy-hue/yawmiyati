-- Rollback-only test for 20261208100000_claude_publish_stricter.sql: Claude publishes only pages with nothing to look at.
begin;
do $$
declare r uuid; res jsonb;
  fin jsonb := '{"price":100,"originalPrice":60,"profit":40}';
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  tpl text := '{"title":"%s","description":"وصف.","category":"home","seo":{"slug":"%s"},"issues":[]}';
begin
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials)
 select 'ae', 'CLP' || n, 900000900 + n, 0, 'product', 'p' || n, jsonb_build_object('financials', fin),
        jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin from generate_series(1, 6) n;
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content) values
  (r, 'ae', 900000901, 0, 'a', 'single', 'selected', 9, '{"state":"priced","price_minor":14900}', format(tpl, 'منتج نظيف', 'clp-a')::jsonb),
  (r, 'ae', 900000902, 0, 'b', 'single', 'selected', 8, '{"state":"priced","price_minor":14900}', (format(tpl, 'منتج ب', 'clp-b')::jsonb) || '{"issues":["unsupported_claim","needs_fix"]}'),
  (r, 'ae', 900000903, 0, 'c', 'single', 'selected', 7, '{"state":"priced","price_minor":14900}', (format(tpl, 'منتج ج', 'clp-c')::jsonb) || '{"pictures":{"needs_owner_look":true}}'),
  (r, 'ae', 900000904, 0, 'd', 'single', 'selected', 6, '{"state":"priced","price_minor":14900,"needs_owner_review":true}', format(tpl, 'منتج د', 'clp-d')::jsonb),
  (r, 'ae', 900000905, 0, 'e', 'single', 'selected', 5, '{"state":"priced","price_minor":14900}', '{"error":"generation_failed"}'),
  (r, 'ae', 900000906, 0, 'f', 'single', 'selected', 4, '{"state":"blocked"}', format(tpl, 'منتج و', 'clp-f')::jsonb);

 res := public.brain_claude_publish('ae', r);
 if (res->>'approved')::int <> 1 then raise exception 'decisions %', res; end if;
 if not exists (select 1 from public.brain_listings where store_code = 'ae' and sku = 'CLP1') then raise exception 'clean page not published %', res; end if;
 if exists (select 1 from public.brain_listings where store_code = 'ae' and sku in ('CLP2', 'CLP3', 'CLP4', 'CLP5', 'CLP6')) then raise exception 'unclean page published'; end if;
 if (select decided_via from public.brain_product_analysis where run_id = r and product_id = 900000901) <> 'claude' then raise exception 'not recorded as Claude'; end if;
 if (select count(*) from public.brain_product_analysis where run_id = r and owner_decision is null) <> 5 then raise exception 'others touched'; end if;
 if (select status from public.brain_runs where id = r) <> 'awaiting_review' then raise exception 'build closed with pages waiting'; end if;
 if has_function_privilege('authenticated', 'public.brain_claude_publish(text, uuid, bigint[])', 'execute') then raise exception 'privileges'; end if;
end $$;
rollback;
