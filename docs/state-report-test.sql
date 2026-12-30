-- Rollback-only test of 20270112140000_state_report.sql: who may read it, that every figure follows the tables, and that nothing private is in it.
begin;
do $$
declare r jsonb; u uuid := gen_random_uuid(); u2 uuid := gen_random_uuid(); a uuid; ok boolean; t text; b uuid; sale integer;
  page jsonb := '{"title":"مغرفة ستيل","subtitle":"","description":"وصف المنتج.","benefit_line":"تغرف بسهولة.","bullets":["نقطة"],"specs":[{"label":"اللون","value":"فضي"}],"in_box":["مغرفة"],"how_to_use":["اغسلها قبل الاستخدام."],"faq":[{"q":"ما لونها؟","a":"فضي."}],"tags":["مطبخ"],"issues":[],"language_notes":[],"seo":{"slug":"state-ladle","title":"مغرفة","meta_description":"مغرفة ستيل للمطبخ.","keywords":["مغرفة"]}}';
begin
  -- A session reads everything.
  perform set_config('request.jwt.claims', '', true); perform set_config('request.jwt.claim.sub', '', true);
  r := public.store_state_report();
  if (select count(*) from jsonb_object_keys(r->'stores')) <> (select count(*) from public.stores) then raise exception 'stores missing: %', r; end if;
  if (r->'database'->>'mb')::numeric < 1 then raise exception 'database size'; end if;
  sale := (public.store_state_report('ae')->'stores'->'ae'->>'on_sale')::integer;

  insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials)
  values ('ae', 'STATE001', 900000961, 0, 'product', 'steel ladle', '{}', '{"variant":{"images":["https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg"]}}', '{"price":60,"originalPrice":40,"profit":20}');
  perform public.brain_publish_prepared('ae', jsonb_build_array(jsonb_build_object('product_id', 900000961, 'variation_id', 0, 'price_minor', 7900, 'category', 'kitchen', 'content', page, 'pictures', '[{"id":"11111111-2222-3333-4444-555555555555.jpg","alt":"مغرفة"}]'::jsonb)), 'test');
  select listing_id into a from public.brain_listings where store_code = 'ae' and sku = 'STATE001';
  if a is null then raise exception 'the test product is not on the store'; end if;
  update public.brain_listings set paused = '{"kind":"main_picture"}' where listing_id = a;
  insert into public.owner_channel_problems(key, kind, store_code, detail, bad, opened_at, seen_at) values ('nightly:ae', 'nightly', 'ae', '{"steps":["order_site"]}', 3, now(), now())
    on conflict (key) do update set opened_at = now(), closed_at = null, detail = excluded.detail;
  insert into public.brain_health(checked_at, trigger, ok, results, cost_microusd, store_code) values (now(), 'schedule', false, '[{"name":"nightly order_site","ok":false,"detail":"private words"},{"name":"nightly orders","ok":true}]', 0, 'ae');
  insert into public.taager_sync_batches(market, country, source, is_full, started_at, verdict, judged_at) values ('ae', 'ARE', 'practice', true, now(), 'held', now()) returning id into b;
  update public.reporting_rates set as_of = current_date - 20 where store_code = 'ae';
  r := public.store_state_report('ae')->'stores'->'ae';
  if (r->>'on_sale')::integer <> sale or (r->'hidden_why'->>'paused: main_picture')::integer < 1 then raise exception 'hidden product: %', r; end if;
  if r->'night'->'failed' <> '["nightly order_site"]'::jsonb or (r->'night'->>'ok')::boolean then raise exception 'night: %', r; end if;
  if r->>'held_files' <> '1' or r->'rate'->>'days_old' <> '20' or not exists (select 1 from jsonb_array_elements(r->'problems') p where p->>'problem' = 'nightly:ae') then raise exception 'held, rate or problem: %', r; end if;
  if (r->>'ordering')::boolean is distinct from (select checkout_enabled from public.stores where code = 'ae') or (r->>'stock_control')::boolean is distinct from (select enabled from public.stock_rules where store_code = 'ae') then raise exception 'switches: %', r; end if;
  -- Nothing private: no detail text, no money but the rate, no person.
  if r::text ~* 'private words|cost|profit|phone|email|minor|limit' then raise exception 'private words in the report: %', r; end if;

  -- An owner of one store sees that store; a signed-in stranger and a visitor see nothing.
  insert into auth.users(id) values (u), (u2);
  insert into public.dashboard_members(user_id, store_code) values (u, 'ae');
  perform set_config('request.jwt.claim.sub', u::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
  r := public.store_state_report();
  if (select array_agg(k) from jsonb_object_keys(r->'stores') k) <> array['ae'] then raise exception 'an owner sees another store: %', r; end if;
  perform set_config('request.jwt.claim.sub', u2::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', u2, 'role', 'authenticated')::text, true);
  ok := false; begin perform public.store_state_report(); exception when insufficient_privilege then ok := true; end; if not ok then raise exception 'a stranger read it'; end if;
  foreach t in array array['anon', 'service_role'] loop if has_function_privilege(t, 'public.store_state_report(text)', 'execute') then raise exception 'open to %', t; end if; end loop;
  if (select provolatile from pg_proc where oid = 'public.store_state_report(text)'::regprocedure) <> 's' then raise exception 'not read-only'; end if;
  raise notice 'state-report-test passed';
end $$;
rollback;
