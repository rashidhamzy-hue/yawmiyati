-- Rollback-only test for 20261203110000_owner_home.sql: approving publishes in one call (only the approved items),
-- a second approval publishes the rest, a rejected item is never published, owner_home reports the steps, and
-- nobody but a member of the store reaches either function.
begin;
do $$
declare u uuid; r uuid; j jsonb; h jsonb; n int;
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
  fin jsonb := '{"price":14,"originalPrice":7,"profit":7}';
  tpl text := '{"title":"%s","description":"وصف.","image_alt":["صورة"],"category":"home","seo":{"slug":"%s"},"issues":[]}';
begin
 select user_id into u from public.dashboard_members where store_code = 'om' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 perform set_config('request.jwt.claim.sub', u::text, true);
 insert into public.brain_runs(store_code, stage, status) values ('om', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials)
 select 'om', 'OMT' || g, 990000 + g, 10 + g, 'product', 'منتج ' || g, jsonb_build_object('financials', fin),
        jsonb_build_object('active', true, 'variant', jsonb_build_object('images', jsonb_build_array(img), 'merchantInfo', jsonb_build_object('orderable', true), 'availability', 'available')), fin
   from generate_series(1, 3) g;
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, category, stage, score, decision, content)
 select r, 'om', 990000 + g, 10 + g, 'منتج ' || g, 'single', 'home', 'selected', 9 - g, '{"state":"priced","price_minor":15900}'::jsonb,
        format(tpl, 'منتج ' || g, 'owner-home-test-' || g)::jsonb from generate_series(1, 3) g;

 h := public.owner_home('om');
 if (h->'builds'->0->>'waiting')::int <> 3 or (h->'builds'->0->>'status') <> 'awaiting_review' then raise exception 'owner_home does not show the 3 waiting products: %', h->'builds'; end if;
 if h->'budget'->>'limit_microusd' is null or h->'sync'->>'max_age_hours' is null or (h->'sync'->>'hours_left')::numeric > 72 then raise exception 'owner_home shape: %', h; end if;

 -- Approved the old way (decision only): reported as approved and waiting, with nothing published by itself.
 perform public.brain_decide('om', r, 'approved', jsonb_build_array(jsonb_build_object('product_id', 990001, 'variation_id', 11)));
 h := public.owner_home('om');
 if (h->'builds'->0->>'approved_waiting')::int <> 1 or (h->'builds'->0->>'waiting')::int <> 2 then raise exception 'approved-but-unpublished not reported: %', h->'builds'->0; end if;
 n := (select count(*) from public.brain_listings where store_code = 'om');
 j := public.brain_approve_publish('om', r, jsonb_build_array(jsonb_build_object('product_id', 990001, 'variation_id', 11)));
 if (j->>'approved')::int <> 1 then raise exception 'one product must be approved: %', j; end if;
 if (j->>'published')::int <> 1 or jsonb_array_length(coalesce(j->'skipped', '[]')) <> 0 then raise exception 'approving must publish exactly that product: %', j; end if;
 if (select count(*) from public.brain_listings where store_code = 'om') <> n + 1 then raise exception 'published product has no listing'; end if;
 perform public.brain_decide('om', r, 'rejected', jsonb_build_array(jsonb_build_object('product_id', 990003, 'variation_id', 13)));
 j := public.brain_approve_publish('om', r, jsonb_build_array(jsonb_build_object('product_id', 990002, 'variation_id', 12)));
 if (j->>'published')::int <> 1 then raise exception 'the second approval must publish the second product: %', j; end if;
 if (select count(*) from public.brain_listings where store_code = 'om') <> n + 2 then raise exception 'exactly two products must be on the store (the rejected one never)'; end if;
 if (select status from public.brain_runs where id = r) <> 'done' then raise exception 'the build must be closed once every product is decided'; end if;
 h := public.owner_home('om');
 if (h->'builds'->0->>'waiting')::int <> 0 or (h->'builds'->0->>'approved_waiting')::int <> 0 then raise exception 'nothing may still wait: %', h->'builds'->0; end if;

 perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
 begin perform public.owner_home('om'); raise exception 'stranger read owner_home'; exception when insufficient_privilege then null; end;
 begin perform public.brain_approve_publish('om', r, null); raise exception 'stranger approved'; exception when insufficient_privilege then null; end;
 if has_function_privilege('anon', 'public.owner_home(text)', 'execute') or has_function_privilege('anon', 'public.brain_approve_publish(text,uuid,jsonb)', 'execute') then raise exception 'anon can execute'; end if;
end $$;
rollback;
