-- Which products may be advertised, in two levels; which country; when own money may be used (2 Jan 2027, session M11, docs/handoff/SESSION-M11.md).
--   A: the identical item at a real shop, and we pass, seen in the last days of ad_rules.check_days. Level A may later run on own money.
--   B: looked for, no identical item at a real shop; not dearer than the similar stores allow; no similar item at less than half our price. Credit money only.
--   Everything else: never. "Probably the same", sets added up from single pieces and low-confidence finds are weaker proof: neither PASS nor FAIL.
-- Percentages, days and counts stand here; amounts of money are empty here and are written in the database only. Empty = nothing may be advertised.
-- Undo: docs/handoff/undo/ad-levels-undo.sql. Test: docs/ad-levels-test.sql.

create function pg_temp.swap(p_fn regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn); begin
  if (length(d) - length(replace(d, p_old, ''))) <> length(p_old) then raise exception 'changed since: % (%)', p_fn, left(p_old, 60); end if;
  execute replace(d, p_old, p_new); end $$;

-- 1. The rules, one row per store.
create table public.ad_rules (
  store_code text primary key references public.stores(code),
  check_days integer not null default 14 check (check_days between 1 and 60),
  similar_above_bps integer not null default 500 check (similar_above_bps between 0 and 5000),
  cheaper_similar_bps integer not null default 5000 check (cheaper_similar_bps between 0 and 10000),
  start_pieces integer not null default 30 check (start_pieces >= 1),
  stock_days integer not null default 14 check (stock_days between 1 and 60),
  picture_min numeric not null default 4 check (picture_min between 1 and 5),
  own_money_delivered integer not null default 20 check (own_money_delivered >= 1),
  needs_proof boolean not null default true,
  right_orders integer not null default 3 check (right_orders >= 1),
  min_products integer not null default 5 check (min_products >= 1),
  min_earning_usd numeric(10, 2) check (min_earning_usd > 0),
  no_form_stop_usd numeric(10, 2) check (no_form_stop_usd > 0),
  no_order_stop_usd numeric(10, 2) check (no_order_stop_usd > 0),
  set_at timestamptz not null default now());
insert into public.ad_rules(store_code, needs_proof, min_products) select s.code, s.code <> 'sa', case when s.code = 'sa' then 1 else 5 end from public.stores s;

-- 2. What a person found when looking for a product at other shops: also "nothing", also a warning.
create table public.market_looks (
  store_code text not null references public.stores(code), sku text not null check (length(sku) between 1 and 120),
  looked_on date not null, result text not null check (result in ('same', 'none', 'weak_pass', 'weak_fail')),
  closest_minor bigint check (closest_minor > 0), closest_delivery_minor bigint check (closest_delivery_minor >= 0), closest_shop text, closest_url text check (closest_url ~ '^https?://' and length(closest_url) <= 600),
  warning text check (length(warning) between 3 and 300),
  -- The door price up to which it passes at the cheapest real shop, as last seen. Above it even at Taager's lowest price = it can never pass.
  pass_limit_minor bigint, primary key (store_code, sku));

-- 3. A fact on a page that Taager's own data and pictures do not settle. While it is open the product is not advertised.
create table public.page_questions (
  store_code text not null, listing_id uuid not null, question text not null check (length(question) between 5 and 300), opened_on date not null default current_date,
  settled_on date, settled_how text, primary key (store_code, listing_id, question),
  foreign key (store_code, listing_id) references public.country_listings(store_code, id) on delete cascade);

-- 4. Today's answer for every product.
create table public.ad_levels (
  store_code text not null, listing_id uuid not null, level text check (level in ('A', 'B')), reasons text[] not null default '{}', earning_usd numeric(10, 2), made_at timestamptz not null default now(),
  primary key (store_code, listing_id), foreign key (store_code, listing_id) references public.country_listings(store_code, id) on delete cascade);
alter table public.ad_verdicts add column level text check (level in ('A', 'B'));

create function public.plain_arabic(p text) returns text language sql immutable set search_path to '' as $$
  select btrim(regexp_replace(translate(regexp_replace(lower(normalize(coalesce(p, ''), NFKC)), '[\u064b-\u065f\u0670\u0640]', '', 'g'), 'أإآٱىةؤئ', 'اااايهوي'), '[^[:alnum:]]+', ' ', 'g')) $$;

-- The words on a page that no ad may stand behind. In doubt it says yes: a product left out costs less than a closed ad account.
create function public.ad_forbidden_words(p_text text) returns text language sql immutable set search_path to '' as $$
  with t as (select ' ' || regexp_replace(regexp_replace(public.plain_arabic(p_text), '(اذا|لو|عند) (شعرت|شعر|الشعور|استمر) (بالم|بالالم|بعدم راحه|الالتهاب|الالم)( |$)', ' ', 'g'), '(ليس|ليست|لا يعد|لا تعد|لا يغني|بديلا عن)( [[:alnum:]]+){0,2} (ال|لل)?(طبيا|طبيه|طبي|علاجيا|علاجي|علاجيه|علاج)( |$)', ' ', 'g') || ' ' as x)
  -- «آلام» (pains) and «الأم» (mother) are one word once the letters are made plain, so this one is read as it is written. "Stop if it hurts" is a caution, not a promise.
  select case when p_text ~ 'آلام' then 'claim_health'
    when t.x ~ ' (و|ف)?(ال|بال|لل|ب|ل)?(علاج|علاجي|علاجيه|يعالج|تعالج|الالم|الم|اوجاع|امراض|مرض|طبي|طبيه|التهاب|التهابات|روماتيزم|غضروف|دوالي|دمويه|ارق|شخير|الصداع|تسكين|يسكن|تشنج|تشنجات|تعقيم الجسم|مناعه|medical|therapy|pain|relief) | (علي|صحه|خشونه) المفاصل ' then 'claim_health'
    when t.x ~ ' (و|ف)?(ال|بال|لل|ب|ل)?(تخسيس|تنحيف|تنحيل|نحافه|رشاقه|سيلوليت|تكسير الدهون|حرق الدهون|انقاص الوزن|خساره الوزن|فقدان الوزن|slimming|weight loss) ' then 'claim_slimming'
    when t.x ~ ' (و|ف)?(ال|بال|لل|ب|ل)?(بصر|قصر النظر|ضعف النظر|تحسين النظر|اجهاد العين|اجهاد العينين|حمايه العين|حمايه العينين|eyesight) ' then 'claim_eyesight'
    when t.x ~ ' (و|ف)?(ال|بال|لل|ب|ل)?(تبييض|تفتيح|تصبغات|البقع الداكنه|whitening) ' then 'claim_whitening'
    when t.x ~ ' (كاميرا|كاميرات|كاميره)( [[:alnum:]]+){0,3} (مخفيه|خفيه|سريه|تجسس) | (تجسس|التجسس|spy|hidden camera) ' then 'hidden_camera'
    when t.x ~ ' (تقليد|هاي كوبي|طبق الاصل|ايربودز|airpods|دايسون|dyson|labubu|لابوبو|replica|copy) ' then 'copied_brand' end from t $$;

/** Works out every product of one store again. Cheap enough for the night, the owner's import and the morning's decision. */
create function public.ad_levels_rebuild(p_store text, p_now timestamptz default now()) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v jsonb;
begin
  if not exists (select 1 from public.ad_rules r where r.store_code = p_store) then raise exception 'unknown store' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('ad_levels:' || p_store, 0));
  with f as materialized (
    select r.*, c.delivery_fee_minor as fee, c.vat_added_profit_bps as vat, c.undelivered_cost_minor as lost, s.minor_digits as digits, public.reporting_per_usd(p_store) as per_usd, x.real_shop_above_bps, x.compare_days,
           (select min(o.price_minor) from public.store_offers o where o.store_code = p_store and o.kind = 'free_delivery' and o.status = 'approved' and (o.starts_at is null or o.starts_at <= p_now) and (o.ends_at is null or o.ends_at > p_now)) as free_from
      from public.ad_rules r join public.store_commerce_facts c using (store_code) join public.price_rules x using (store_code) join public.stores s on s.code = r.store_code where r.store_code = p_store),
  shown as materialized (select st.listing_id, st.hidden_reason from public.brain_listing_state(p_store) st),
  doors as materialized (select * from public.real_shop_doors(p_store)), sims as materialized (select * from public.similar_store_doors(p_store)),
  vel as materialized (select * from public.taager_stock_velocity(p_store)),
  a as materialized (
    select b.listing_id, b.sku, l.title, b.not_featured, b.price_minor, public.taager_minor(t.financials->'originalPrice', f.digits) as cost, public.taager_minor(t.financials->'price', f.digits) as least,
           least(b.price_minor, (select min(d.price_minor) from public.store_daily_offers d where d.store_code = p_store and d.listing_id = b.listing_id and d.offer_day = public.store_day(p_store) and d.status = 'approved' and d.quantity = 1),
             (select min(o.price_minor) from public.store_offers o where o.store_code = p_store and o.listing_id = b.listing_id and o.kind = 'sale' and o.status = 'approved' and (o.starts_at is null or o.starts_at <= p_now) and o.ends_at > p_now)) as low,
           b.price_minor + case when b.price_minor >= f.free_from then 0 else f.fee end as door, coalesce(t.stock_pieces, case when t.item_type is distinct from 'bundle' then public.taager_stock_low(t.listing->'stockAvailability'->>'stockBucket') end) as pieces, vel.per_day,
           d.total_minor as shop, d.seen_at, s.door_minor as similar_door, k.looked_on, k.result, k.warning, k.pass_limit_minor, k.closest_minor + coalesce(k.closest_delivery_minor, 0) as closest, coalesce(ps.owner_score, ps.score) as picture, b.page, h.hidden_reason, h.listing_id is not null as listed, f.*
      from public.brain_listings b cross join f join public.country_listings l on (l.store_code, l.id) = (b.store_code, b.listing_id) left join public.taager_catalog t on (t.market, t.sku) = (p_store, b.sku)
      left join shown h on h.listing_id = b.listing_id left join doors d on d.sku = b.sku left join sims s on s.sku = b.sku left join vel on vel.sku = b.sku left join public.market_looks k on (k.store_code, k.sku) = (p_store, b.sku) left join public.picture_scores ps on ps.picture = b.media->0->>'id'
     where b.store_code = p_store and l.status = 'published'),
  e as (select a.*, a.low - a.cost - ceil(greatest(0, a.low - coalesce(a.least, a.cost)) * a.vat / 10000.0) - case when a.low >= a.free_from then a.fee else 0 end - a.lost as net,
           a.looked_on > (p_now - make_interval(days => a.check_days))::date as looked, a.least + case when a.least >= a.free_from then 0 else a.fee end > a.pass_limit_minor as never from a),
  m as (
    select e.*, case when e.shop is not null and e.door * 10000 > e.shop * (10000 + e.real_shop_above_bps) then 'fails_real_shop'
                     when e.shop is not null and e.seen_at > p_now - make_interval(days => e.check_days) then 'A'
                     when e.shop is not null then 'check_too_old'
                     when e.result = 'weak_fail' and e.looked_on > (p_now - make_interval(days => e.compare_days))::date and not coalesce(e.door * 10000 <= e.closest * (10000 + e.real_shop_above_bps), false) then 'unsure_and_cheaper'
                     when e.result in ('none', 'weak_pass', 'weak_fail') and e.looked and e.similar_door is not null and e.door * 10000 > e.similar_door * (10000 + e.similar_above_bps) then 'over_similar_store'
                     when e.result in ('none', 'weak_pass', 'weak_fail') and e.looked and e.closest is not null and e.closest * 10000 < e.door * e.cheaper_similar_bps then 'much_cheaper_similar'
                     when e.result in ('none', 'weak_pass', 'weak_fail') and e.looked then 'B'
                     when e.looked_on is not null then 'check_too_old' else 'market_not_checked' end as mark from e),
  w as (
    select m.listing_id, case when m.mark in ('A', 'B') then m.mark end as grade, round(m.net / (power(10::numeric, m.digits) * m.per_usd), 2) as usd, m.min_earning_usd,
      array_remove(array[case when not m.listed or m.hidden_reason is not null then 'not_on_sale' end, case when m.mark not in ('A', 'B') then m.mark end, case when m.never then 'never_passes' end, case when m.warning is not null then 'check_has_warning' end,
        case when exists (select 1 from public.page_questions q where q.store_code = p_store and q.listing_id = m.listing_id and q.settled_on is null) then 'page_not_settled' end,
        case when public.season_fit(p_store, m.title, public.store_day(p_store)) = 0 then 'out_of_season' end, case when m.picture is null or m.picture < m.picture_min then 'picture_too_weak' end,
        case when m.pieces is not null and (m.pieces < m.start_pieces or m.pieces < ceil(coalesce(m.per_day, 0) * m.stock_days)) then 'stock_thin' end, case when coalesce(m.not_featured, false) then 'not_featured' end,
        -- The page is read only when nothing else speaks against the product.
        case when m.mark in ('A', 'B') then public.ad_forbidden_words(m.title || ' ' || coalesce(m.page - 'pictures', '{}'::jsonb)::text) end], null) as why from m),
  z as (select w.listing_id, w.usd, w.grade, case when w.min_earning_usd is null then w.why || 'earning_not_set'::text when w.usd is null or w.usd < w.min_earning_usd then w.why || 'profit_too_low'::text else w.why end as why from w),
  gone as (delete from public.ad_levels h where h.store_code = p_store and not exists (select 1 from z where z.listing_id = h.listing_id)),
  put as (insert into public.ad_levels as h (store_code, listing_id, level, reasons, earning_usd, made_at) select p_store, z.listing_id, case when cardinality(z.why) = 0 then z.grade end, z.why, z.usd, p_now from z
    on conflict (store_code, listing_id) do update set level = excluded.level, reasons = excluded.reasons, earning_usd = excluded.earning_usd, made_at = excluded.made_at returning h.level)
  select jsonb_build_object('store', p_store, 'a', count(*) filter (where put.level = 'A'), 'b', count(*) filter (where put.level = 'B'), 'products', count(*)) into v from put;
  return v;
end $$;

-- 5. Which country: products that may be advertised x middle earning per delivered order x proof of the order path. Nothing else counts.
create function public.ad_countries() returns table(store_code text, level_a integer, level_b integer, earning_usd numeric, right_orders integer, needed integer, proof numeric, points numeric, may boolean, why text) language sql stable security definer set search_path to '' as $$
  with l as (select x.store_code, count(*) filter (where x.level = 'A')::integer as a, count(*) filter (where x.level = 'B')::integer as b, round(percentile_cont(0.5) within group (order by x.earning_usd)::numeric, 2) as mid
               from public.ad_levels x join public.brain_listings b on (b.store_code, b.listing_id) = (x.store_code, x.listing_id) where x.level is not null and b.paused is null group by x.store_code),
  o as (select c.store_code, count(*)::integer as n from public.ad_order_checks c join public.store_orders s using (store_code, order_number) join public.order_tracking t on (t.store_code, t.woo_order_id) = (s.store_code, s.connector_order_id)
         where c.answer = 'right' and t.status = 'delivered' and s.created_at > coalesce((select g.since from public.ad_store_gates g where g.store_code = c.store_code), '-infinity') group by c.store_code),
  y as (select r.store_code, coalesce(l.a, 0) as a, coalesce(l.b, 0) as b, l.mid, coalesce(o.n, 0) as n, r.right_orders as needed, r.min_products, r.needs_proof, case when r.needs_proof then least(1, coalesce(o.n, 0)::numeric / r.right_orders) else 1 end as proof,
          coalesce((select g.state = 'stopped' from public.ad_store_gates g where g.store_code = r.store_code), false) as wrong from public.ad_rules r left join l using (store_code) left join o using (store_code))
  select y.store_code, y.a, y.b, y.mid, y.n, y.needed, round(y.proof, 2), round((y.a + y.b) * coalesce(y.mid, 0) * y.proof, 2), not y.wrong and y.proof >= 1 and y.a + y.b >= y.min_products,
         case when y.wrong then 'order_wrong' when y.proof < 1 then 'orders_not_proven' when y.a + y.b < y.min_products then 'too_few_products' end
    from y order by 8 desc, y.a + y.b desc, y.store_code $$;

-- 6. Money: level B never, level A only once its own delivered orders have shown that an order costs less than it earns.
create function public.ad_money_fault(p_store text, p_listing uuid, p_money text) returns text language plpgsql stable security definer set search_path to '' as $$
declare v_level text; v_need integer; n bigint; v_spent numeric; v_usd numeric;
begin
  if not coalesce((select c.may from public.ad_countries() c where c.store_code = p_store), false) then return 'country_not_ready'; end if;
  if p_listing is null then return null; end if;
  select d.level into v_level from public.ad_verdicts d where (d.store_code, d.listing_id) = (p_store, p_listing); if v_level is null then return 'ad_rule'; end if;
  if p_money = 'credit' then return null; end if;
  if v_level <> 'A' then return 'credit_only'; end if;
  select r.own_money_delivered into v_need from public.ad_rules r where r.store_code = p_store;
  select coalesce(sum(o.delivered), 0), coalesce(sum(public.ads_spent(c.id)), 0), coalesce(sum(o.delivered_usd), 0) into n, v_spent, v_usd
    from public.ad_campaigns c cross join lateral public.ads_orders(c.id) o where c.store_code = p_store and c.listing_id = p_listing and c.state in ('on', 'stopped');
  return case when n < v_need or v_spent <= 0 then 'own_money_early' when v_spent / n >= v_usd / n then 'own_money_costs_more' end;
end $$;

select pg_temp.swap('public.ads_approve(uuid, numeric, timestamptz)', $a$if v_ad is distinct from true then return 'ad_rule'; end if;$a$, $b$if v_ad is distinct from true then return 'ad_rule'; end if;
  v := public.ad_money_fault(c.store_code, c.listing_id, c.money); if v is not null then return v; end if;$b$);
select pg_temp.swap('public.ads_propose(text, text, uuid[], text[], numeric, text[], text, timestamptz)', $a$  for i in 1..cardinality(p_videos) loop$a$,
 $b$  if exists (select 1 from public.ad_videos x cross join public.ad_platforms p where x.id = any(p_videos) and p.channel = p_channel and public.ad_money_fault(p_store, x.listing_id, p.money) is not null) then return null; end if;
  for i in 1..cardinality(p_videos) loop$b$);

-- The code's answer and the database's must both be yes.
select pg_temp.swap('public.ads_verdicts_save(text, jsonb, timestamptz)', 'begin
  delete', 'begin
  perform public.ad_levels_rebuild(p_store, p_now);
  delete');
select pg_temp.swap('public.ads_verdicts_save(text, jsonb, timestamptz)', 'pieces, made_at)', 'pieces, made_at, level)');
select pg_temp.swap('public.ads_verdicts_save(text, jsonb, timestamptz)', $a$x.id, x.ok, coalesce(x.reasons, '{}'), coalesce(x.score, 0), x.profit, x.pieces, p_now from$a$,
 $b$x.id, x.ok and h.level is not null, array(select distinct y from unnest(coalesce(x.reasons, '{}') || coalesce(h.reasons, array['market_not_checked'])) y order by y), coalesce(x.score, 0), x.profit, x.pieces, p_now, case when x.ok then h.level end from$b$);
select pg_temp.swap('public.ads_verdicts_save(text, jsonb, timestamptz)', '= (p_store, x.id);', '= (p_store, x.id) left join public.ad_levels h on (h.store_code, h.listing_id) = (p_store, x.id);');
select pg_temp.swap('public.product_facts(text)', $a$'choice', ch.choice,$a$, $b$'choice', ch.choice, 'ad', case when al.listing_id is not null then jsonb_strip_nulls(jsonb_build_object('level', al.level, 'why', to_jsonb(al.reasons))) end,$b$);
select pg_temp.swap('public.product_facts(text)', 'left join public.product_rank rk on', 'left join public.ad_levels al on (al.store_code, al.listing_id) = (p_store, st.listing_id) left join public.product_rank rk on');

-- Worked out again each night after the rank.
select pg_temp.swap('public.store_rank_rebuild(text)', 'v := public.store_rank_place(p_store);', 'v := public.store_rank_place(p_store); perform public.ad_levels_rebuild(p_store);');

-- 7. The import takes one more list, "looked": what was looked for and not found, weaker proof, and warnings. The same checks and the same log for everybody who brings a file.
select pg_temp.swap('public.owner_comparisons_import(jsonb, boolean)', 'FUNCTION public.owner_comparisons_import(p_file jsonb, p_save boolean DEFAULT false)', 'FUNCTION public.comparisons_import(p_file jsonb, p_save boolean, p_who uuid, p_via text)');
select pg_temp.swap('public.comparisons_import(jsonb, boolean, uuid, text)', $a$  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
$a$, '');
select pg_temp.swap('public.comparisons_import(jsonb, boolean, uuid, text)', $a$values (auth.uid(), 'admin', 'Price comparisons', n_real || ' real shops, ' || n_similar || ' similar stores')$a$, $b$values (p_who, p_via, 'Price comparisons', n_real || ' real shops, ' || n_similar || ' similar stores, ' || n_looked || ' looked for')$b$);
select pg_temp.swap('public.comparisons_import(jsonb, boolean, uuid, text)', 'n_rules integer := 0;', 'n_rules integer := 0; n_looked integer := 0;');
select pg_temp.swap('public.comparisons_import(jsonb, boolean, uuid, text)', $a$or coalesce(jsonb_typeof(p_file->'rules'), 'object') <> 'object'$a$, $b$or coalesce(jsonb_typeof(p_file->'looked'), 'array') <> 'array' or coalesce(jsonb_array_length(p_file->'looked'), 0) > 3000 or coalesce(jsonb_typeof(p_file->'rules'), 'object') <> 'object'$b$);
select pg_temp.swap('public.comparisons_import(jsonb, boolean, uuid, text)', $a$'similar', n_similar, 'rules'$a$, $b$'similar', n_similar, 'looked', n_looked, 'rules'$b$);
select pg_temp.swap('public.comparisons_import(jsonb, boolean, uuid, text)', $a$  if p_save then
    perform public.store_market_apply(s.code) from public.stores s;$a$, $b$  for r in select x.v, x.n from jsonb_array_elements(coalesce(p_file->'looked', '[]'::jsonb)) with ordinality x(v, n) loop
    v_kind := 'looked row ' || r.n;
    select s.minor_digits into v_digits from public.stores s where s.code = r.v->>'store';
    if v_digits is null or coalesce(r.v->>'result', '') not in ('same', 'none', 'weak_pass', 'weak_fail') or coalesce(r.v->>'date', '') !~ '^\d{4}-\d\d-\d\d$' or coalesce(r.v->>'url', 'https://x') !~ '^https?://[^ ]+$' or coalesce(r.v->>'price', '1') !~ '^\d{1,9}(\.\d{1,3})?$'
       or coalesce(r.v->>'delivery', '0') !~ '^\d{1,7}(\.\d{1,3})?$' or length(coalesce(r.v->>'warning', 'none')) not between 3 and 300 or (r.v->>'date')::date > current_date + 1 then raise exception 'wrong_row: %', v_kind using errcode = '22023'; end if;
    if not exists (select 1 from public.brain_listings b where b.store_code = r.v->>'store' and b.sku = r.v->>'sku') then n_unknown := n_unknown + 1; continue; end if;
    n_looked := n_looked + 1; continue when not p_save;
    insert into public.market_looks(store_code, sku, looked_on, result, closest_minor, closest_delivery_minor, closest_shop, closest_url, warning)
      values (r.v->>'store', r.v->>'sku', (r.v->>'date')::date, r.v->>'result', nullif(round((r.v->>'price')::numeric * power(10, v_digits)), 0), round((r.v->>'delivery')::numeric * power(10, v_digits)), r.v->>'shop', r.v->>'url', r.v->>'warning')
      on conflict (store_code, sku) do update set looked_on = excluded.looked_on, result = excluded.result, closest_minor = excluded.closest_minor, closest_delivery_minor = excluded.closest_delivery_minor, closest_shop = excluded.closest_shop, closest_url = excluded.closest_url, warning = excluded.warning
      where excluded.looked_on >= market_looks.looked_on;
    -- A person looked and found no proof of the same item: an older "same item" counts no more.
    if r.v->>'result' <> 'same' then update public.market_price_evidence e set match = 'similar', credible = false where (e.store_code, e.sku) = (r.v->>'store', r.v->>'sku') and e.match = 'exact' and e.seen_at < (r.v->>'date')::date + 1; end if;
  end loop;
  if p_save then
    insert into public.market_looks(store_code, sku, looked_on, result)
      select x.v->>'store', x.v->>'sku', max((x.v->>'date')::date), 'same' from jsonb_array_elements(coalesce(p_file->'real', '[]'::jsonb)) x(v) join public.brain_listings b on (b.store_code, b.sku) = (x.v->>'store', x.v->>'sku') where x.v->>'sure' in ('high', 'medium') group by 1, 2
      on conflict (store_code, sku) do update set looked_on = excluded.looked_on, result = 'same', warning = case when market_looks.looked_on = excluded.looked_on then market_looks.warning end where excluded.looked_on >= market_looks.looked_on;
    update public.market_looks k set pass_limit_minor = floor(d.total_minor * (10000 + p.real_shop_above_bps) / 10000.0) from public.price_rules p cross join lateral public.real_shop_doors(p.store_code) d where (k.store_code, k.sku) = (p.store_code, d.sku);
    perform public.store_market_apply(s.code) from public.stores s; perform public.ad_levels_rebuild(s.code) from public.stores s;$b$);
create or replace function public.owner_comparisons_import(p_file jsonb, p_save boolean default false) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  return public.comparisons_import(p_file, p_save, auth.uid(), 'admin');
end $$;
-- Weaker proof that the same thing is sold much cheaper: it judges nothing, but the product greets nobody.
select pg_temp.swap('public.store_market_apply(text)', ') as look_alike,', $b$ or exists (select 1 from public.market_looks k where (k.store_code, k.sku) = (p_store, b.sku) and k.result = 'weak_fail' and k.looked_on > (now() - make_interval(days => f.compare_days))::date
             and not coalesce(g.door * 10000 <= (k.closest_minor + coalesce(k.closest_delivery_minor, 0)) * (10000 + f.real_shop_above_bps), false))) as look_alike,$b$);

-- The research prompt never asks again about a product that cannot pass.
create function public.market_never_passes(p_store text, p_sku text) returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.market_looks k join public.taager_catalog t on (t.market, t.sku) = (k.store_code, k.sku) join public.stores s on s.code = k.store_code join public.store_commerce_facts c on c.store_code = k.store_code
    cross join lateral (select public.taager_minor(t.financials->'price', s.minor_digits) as least, (select min(o.price_minor) from public.store_offers o where o.store_code = p_store and o.kind = 'free_delivery' and o.status = 'approved') as free_from) x
   where (k.store_code, k.sku) = (p_store, p_sku) and x.least + case when x.least >= x.free_from then 0 else c.delivery_fee_minor end > k.pass_limit_minor) $$;
select pg_temp.swap('public.owner_master_research(bigint, jsonb, boolean)', $a$where k.store_code = 'sa' and b.paused is null order by$a$, $b$where k.store_code = 'sa' and b.paused is null and not public.market_never_passes('sa', b.sku) order by$b$);
select pg_temp.swap('public.owner_master_research(bigint, jsonb, boolean)', $a$not in ('real', 'similar'))) then v_wrong := 'The file may hold only the lists "real" and "similar".'$a$, $b$not in ('real', 'similar', 'looked'))) then v_wrong := 'The file may hold only the lists "real", "similar" and "looked".'$b$);
select pg_temp.swap('public.owner_master_research(bigint, jsonb, boolean)', $a$(v->>'similar')::integer = 0$a$, $b$(v->>'similar')::integer + (v->>'looked')::integer = 0$b$);

do $$ declare t text; begin
  foreach t in array array['ad_rules', 'market_looks', 'page_questions', 'ad_levels'] loop
    execute format('alter table public.%I enable row level security; revoke all on table public.%I from public, anon, authenticated; grant select, insert, update, delete on table public.%I to service_role;', t, t, t); end loop;
  foreach t in array array['plain_arabic(text)', 'ad_forbidden_words(text)', 'ad_levels_rebuild(text, timestamptz)', 'ad_countries()', 'ad_money_fault(text, uuid, text)', 'comparisons_import(jsonb, boolean, uuid, text)', 'market_never_passes(text, text)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated; grant execute on function public.%s to service_role;', t, t); end loop;
end $$;
-- The other countries start small like Iraq and have their first orders checked by the owner.
insert into public.ad_store_gates(store_code, day_usd) select x.code, g.day_usd from public.ad_store_gates g cross join (values ('ae'), ('om'), ('eg')) x(code) where g.store_code = 'iq' on conflict do nothing;
