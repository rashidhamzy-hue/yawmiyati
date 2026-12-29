-- The owner's three fixes of 29 December 2026.
--   1. The price audit is told at which profit level the nightly price step sells a product (normal or flexible), so it judges it there. The
--      other half, the same cost of undelivered orders for daily offers and audit, is in the functions (brain/daily-offers.ts, withPlanningCost).
--   2. UAE 12398, three mask sticks: the main picture shows all three (looked at again), and the page says so.
--   3. The 20 Saudi look-alike pairs, compared picture by picture: 19 are different products; 17566 is the same beige table and chairs as 21892.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql set check_function_bodies = off as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin
  if n <> 1 then raise exception '%: % matches for %', p_fn, n, left(p_old, 90); end if;
  execute replace(v, p_old, p_new);
end $$;
select pg_temp.swap('public.price_audit_input_core(text)', $o$'not_featured', b.not_featured, 'synced_at'$o$, $n$'not_featured', b.not_featured, 'profit_level', b.pricing->'profit_level'->>'level', 'synced_at'$n$);

do $m$
declare b record; c jsonb; r jsonb; n integer; v_old text := 'تصلك 3 عصيّات متماثلة من ماسك الوجه بالشاي الأخضر. الصورة الرئيسية تعرض عصا واحدة منها.';
begin
  if not exists (select 1 from public.brain_listings where store_code = 'ae' and taager_product_id = 12398) then raise notice 'a copy without the real products: nothing to do'; return; end if;
  -- 2. UAE 12398
  select * into b from public.brain_listings where store_code = 'ae' and taager_product_id = 12398;
  if b.media->0->>'id' is distinct from 'studio-a62f6abc-7d16-55f3-b672-6440bbc61300.jpg' then raise exception 'ae 12398: another main picture'; end if;
  select a.content into c from public.brain_product_analysis a where (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, 'ae', b.taager_product_id, b.taager_variant_id);
  if c->'faq'->2->>'a' is distinct from v_old then raise exception 'ae 12398: another answer'; end if;
  c := jsonb_set(c, '{faq,2,a}', to_jsonb('تصلك 3 عصيّات متماثلة من ماسك الوجه بالشاي الأخضر، كما في الصورة الرئيسية.'::text));
  r := public.brain_revise_page_core('ae', b.listing_id, c);
  update public.brain_listings set extras = extras || jsonb_build_object('bundle_picture_ok', media->0->>'id'), updated_at = now() where store_code = 'ae' and listing_id = b.listing_id and media = b.media;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'ae 12398: the pictures moved'; end if;
  -- 3. The pairs
  insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
  select 'sa', least(x.listing_id, y.listing_id), greatest(x.listing_id, y.listing_id), 'different', 'Looked at side by side on 29 Dec 2026: different products', now()
    from (values (13205, 21892), (22269, 12904), (21889, 21892), (21889, 12904), (22263, 23009), (23009, 15313), (23009, 23080), (23009, 21878), (21892, 20116), (21892, 18163),
                 (21892, 12904), (21892, 9591), (18167, 21892), (19952, 12904), (21626, 21892), (19525, 23084), (13684, 23084), (11160, 23084), (17629, 21892)) as p(a, b)
    join public.brain_listings x on x.store_code = 'sa' and x.taager_product_id = p.a join public.brain_listings y on y.store_code = 'sa' and y.taager_product_id = p.b
  on conflict (store_code, listing_a, listing_b) do update set reason = excluded.reason, reviewed_at = excluded.reviewed_at;
  get diagnostics n = row_count;
  if n <> 19 then raise exception '% of 19 pairs', n; end if;
  -- The twentieth pair is one product: the one with far more stock and the measured sizes on its page stays.
  n := public.brain_retire_listing('sa', array(select listing_id from public.brain_listings where store_code = 'sa' and taager_product_id = 17566), 'duplicate: the same beige folding table with two chairs as 21892, which has more stock');
  if n <> 1 then raise exception 'retired %', n; end if;
end $m$;
