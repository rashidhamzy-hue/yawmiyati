-- Learning without people (20270120110000): what refused parcels have in common by area, section and source. Figures only, and never a group
-- of fewer than ten orders. Invented orders. Rolled back.
begin;
-- One invented product on sale in the kitchen section (the recall test's way), so that "by section" has something to count.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; fin jsonb := '{"price":140,"originalPrice":77,"profit":63}';
begin
  select user_id into u from public.dashboard_members group by user_id having count(*) = 5 limit 1;
  perform set_config('request.jwt.claim.sub', u::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
  insert into public.brain_runs(store_code, stage, status) values ('sa', 'review', 'awaiting_review') returning id into r;
  insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials, synced_at) values
    ('sa', 'AREFUSED1', 900000901, 0, 'product', 'p1', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array('https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg'))), fin, now());
  insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
    (r, 'sa', 900000901, 0, 'p1', 'single', 'selected', 9, '{"state":"priced","price_minor":14900}', '{"title":"منتج 1","description":"وصف.","image_alt":["صورة"],"category":"kitchen","seo":{"slug":"arefused-item-1"},"issues":[]}'::jsonb, 'approved');
  perform public.brain_publish_approved('sa', r);
  if not exists (select 1 from public.country_listings c join public.brain_listings l on l.listing_id = c.id where c.store_code = 'sa' and c.slug = 'arefused-item-1-900000901' and l.category = 'kitchen') then raise exception 'the invented product is not on sale'; end if;
end $$;
do $$
declare u uuid; v jsonb; i integer; g jsonb; n integer := 0;
  function_text text := pg_get_functiondef('public.owner_refused_patterns(text,integer)'::regprocedure);
begin
  -- 12 orders from Riyadh through TikTok ads (6 refused), 9 from Jeddah directly (9 refused: a small group, never shown), 1 old order.
  for i in 1..22 loop
    insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, region, source, connector_order_id, created_at)
    values ('sa', 'SA-96' || lpad(i::text, 5, '0'), gen_random_uuid(), 'sent', 'allow', 9000, 1000, 10000, '[{"sku":"A","slug":"arefused-item-1-900000901","quantity":1}]', md5(i::text) || md5('x' || i), md5('b' || i) || md5('c' || i),
            case when i <= 12 then 'Riyadh' when i <= 21 then 'Jeddah' else 'Riyadh' end,
            case when i <= 12 then '{"source":"TikTok","medium":"paid","campaign":"c1"}'::jsonb else '{}'::jsonb end, 960000 + i, case when i = 22 then now() - interval '200 days' else now() - interval '10 days' end);
    insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at, phone_hash)
    values ('sa', 960000 + i, (960000 + i)::text, case when i <= 6 or i between 13 and 21 then 'refused' else 'delivered' end, now() - interval '10 days', now() - interval '5 days', md5(i::text) || md5('x' || i));
  end loop;

  -- A stranger and a signed-out browser get nothing.
  perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true), set_config('request.jwt.claims', '{"role":"authenticated"}', true);
  begin perform public.owner_refused_patterns('sa'); raise exception 'a stranger read the patterns'; exception when insufficient_privilege then null; end;
  if has_function_privilege('anon', 'public.owner_refused_patterns(text,integer)', 'execute') then raise exception 'open to visitors'; end if;

  select user_id into u from public.dashboard_members group by user_id having count(*) = 5 limit 1;
  perform set_config('request.jwt.claim.sub', u::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
  v := public.owner_refused_patterns('sa', 90);
  if (v->>'door')::integer <> 21 or (v->>'refused')::integer <> 15 or (v->>'least')::integer <> 10 then raise exception 'the store''s own figures: %', v; end if;
  -- Riyadh (12 at the door, 6 refused) and the TikTok ad (the same 12) are shown; Jeddah (9) and "direct" (9) are not, not even as a count.
  if not exists (select 1 from jsonb_array_elements(v->'groups') x where x->>'kind' = 'area' and x->>'key' = 'Riyadh' and (x->>'door')::integer = 12 and (x->>'refused')::integer = 6 and (x->>'refused_share')::integer = 50)
     or not exists (select 1 from jsonb_array_elements(v->'groups') x where x->>'kind' = 'source' and x->>'key' = 'tiktok (ad)' and (x->>'door')::integer = 12) then raise exception 'the groups: %', v; end if;
  -- By section: every one of the 21 orders holds the kitchen product.
  if not exists (select 1 from jsonb_array_elements(v->'groups') x where x->>'kind' = 'section' and x->>'key' = 'kitchen' and (x->>'door')::integer = 21 and (x->>'refused')::integer = 15) then raise exception 'by section: %', v; end if;
  if v::text like '%Jeddah%' or v::text like '%direct%' or (v->>'hidden_groups')::integer <> 2 then raise exception 'a group under ten orders is shown: %', v; end if;
  for g in select * from jsonb_array_elements(v->'groups') loop n := n + 1; if (g->>'door')::integer < 10 then raise exception 'a small group: %', g; end if; end loop;
  if n <> 3 then raise exception 'groups shown: %', n; end if;
  -- Figures only: no order number, no phone code, nothing of a person.
  if v::text ~ 'SA-[0-9]{7}' or v::text ~ '[0-9a-f]{32}' or v::text ~* 'phone|name|address|order_number' then raise exception 'something of a person or an order: %', v; end if;
  if function_text ~* 'customer_records|service_box|order_copies|phone_hash|address|customer_name' then raise exception 'the report reads people'; end if;
  if function_text ~* '\m(insert|update|delete)\M' then raise exception 'the report changes something'; end if;

  -- A store with fewer than ten orders at the door says nothing at all, not even its totals.
  v := public.owner_refused_patterns('ae', 90);
  if (v->>'enough')::boolean or v->'groups' <> '[]' or v->>'door' is not null or v->>'refused' is not null then raise exception 'a store with too few orders: %', v; end if;
  delete from public.order_tracking t where t.store_code = 'sa' and t.woo_order_id between 960004 and 960021;
  v := public.owner_refused_patterns('sa', 90);
  if (v->>'enough')::boolean or v->'groups' <> '[]' or v->>'door' is not null then raise exception 'three orders are shown: %', v; end if;
  begin perform public.owner_refused_patterns('sa', 1); raise exception 'one day'; exception when invalid_parameter_value then null; end;
end $$;
rollback;
