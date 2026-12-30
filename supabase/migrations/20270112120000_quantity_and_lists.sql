-- Quantity prices only where people buy several, and offers Taager no longer gives (owner, 30 Dec 2026; docs/handoff/QUANTITY-AND-LISTS.md).
create function pg_temp.swap(p_fn text, p_now text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(d) - length(replace(d, p_now, ''))) / length(p_now);
begin
  if n <> 1 then raise exception '%: expected the text once, found % times: %', p_fn, n, left(p_now, 90); end if;
  execute replace(d, p_now, p_new);
end $$;

-- ---- 1. The written rule, word for word as in supabase/functions/_shared/pricing/quantity-type.ts (src/test/quantity-type.test.ts compares them). In doubt: no quantity price.
create function public.bought_in_several(p_store text, p_title text, p_price_minor bigint) returns boolean language sql immutable set search_path to '' as $f$
  select coalesce(p_price_minor <= case p_store when 'eg' then 119900 when 'iq' then 33000000 when 'sa' then 9900 when 'ae' then 9900 when 'om' then 9900 end
    and p_title ~ $p$^\s*(?:(?:\d+|طقم|مجموعة|عبوة|عبوتان|زوج)\s+)?(?:\S+\s+)?(?:ال)?(?:شامبو|بلسم|كريم|زيت|سيروم|صابون|صابونة|غسول|لوشن|معجون|بخاخ|قطرات|عطر|معطر|مزيل|منظف|ملمع|مجدد|بودرة|طمي|حناء|صبغة|قناع|ماسك|مقشر|مرطب|واقي|جل|أكياس|كيس|مناديل|لفة|ليفة|إسفنج|إسفنجة|شريط|لاصق|لاصقات|ملصقات|لصقات|رقع|فلتر|فلاتر|شفرات|بطاريات|شمع|شموع|بخور|أعواد|قلم|أقلام|طلاء|غراء|أقراص|كبسولات|مسحوق|سائل|رذاذ|مناشف|جوارب|قفازات|شرائط|رغوة|كيسان|موس|واكس|ورق|قماش|مصحح|منشفة|منظم|منظمات|علاقة|علاقات|خطاف|خطافات|مشبك|مشابك|سلة|سلال|علبة|علب|برطمان|برطمانات|حافظة|رف|شماعة|شماعات|قفل|أقفال|فرشاة|مصباح|مصابيح|كشاف|كشافات|لمبة|لمبات|إضاءة|ضوء|أضواء|فانوس|شمعة|كوب|أكواب|مج|ميدالية|محفظة|زجاجة|قارورة|مطارة|ترمس|دفتر|مسبحة|سبحة|إطار|مبخرة|مجسم)(?:\s|$|،)$p$
    and p_title !~ $p$(?:^|\s)[وبل]?(?:ال)?(?:كهربائي|كهربائية|لاسلكي|لاسلكية|واط|فولت|موتور|محرك|شاشة|باور بنك|باور بانك|بلوتوث|تجفيف|إسقاط|كاميرا|شحن|للشحن|USB|مساج|تدليك|بخزان|ملابس|أحذية|معدني|خشبي|خشبية|طبقات|أدراج|رفوف|أرفف|إلكتروني|إلكترونية|سشوار|تمليس|تصفيف|حرارية|حراري|لحام|دوارة|هاتف|جوال|تلقائي|تلقائية|أوتوماتيكي|أوتوماتيكية|جهاز|آلة|ماكينة|مسدس|موزع|صانع|صانعة|حامل|مروحة|نظام|خزان|شاحن|شاحنة|منفذ|مشغل|مرطب هواء|منظف أذن|منظف الأذن|ماسك الصحون|واقي رذاذ|واقي شمس دائري|أدوار|طوابق|بطابقين|بطبقتين|طبقتان|بعجلات|متحرك|حوض قابل|الدوار|دوار|أثقال|الأثقال|المقالي|مقعد|بالبخار|حافظة ماء|كيس ماء|فرشاة شعر|فرشاة الشعر|فرشاة توزيع|معلق)(?:\s|$|،)$p$, false)
$f$;
revoke all on function public.bought_in_several(text, text, bigint) from public, anon, authenticated;
grant execute on function public.bought_in_several(text, text, bigint) to service_role;
-- The one place every card, page and order reads its quantity prices from.
select pg_temp.swap('public.store_quantity_offers_compute(text)', $o$select d.listing_id, d.quantity, d.price_minor, d.sku from d
   where $o$, $n$select d.listing_id, d.quantity, d.price_minor, d.sku from d join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, d.listing_id)
   where public.bought_in_several(p_store, b.page->>'title', b.price_minor) and $n$);
-- A product that people buy once is not "without its quantity price".
select pg_temp.swap('public.store_check_core(text)', $o$             and not exists (select 1 from shown_deals sd2 where sd2.listing_id = p.listing_id) then 'no_quantity_deal' end,$o$,
  $n$             and not exists (select 1 from shown_deals sd2 where sd2.listing_id = p.listing_id)
             and public.bought_in_several(p_store, (select bs.page->>'title' from public.brain_listings bs where (bs.store_code, bs.listing_id) = (p_store, p.listing_id)), p.price_minor) then 'no_quantity_deal' end,$n$);

-- ---- 2. An offer Taager no longer gives is not shown and not counted on in an order.
-- Its lists hold a product under ONE heading and can miss a few, so a missing line alone proves nothing. An offer counts as over when all three agree: it is not in Taager's own list
-- (read to its end), its product page was read more than 12 hours before that list, and the main listing does not show it as the product's discount.
alter table public.taager_catalog add column offers_over text[] not null default '{}';
comment on column public.taager_catalog.offers_over is 'quantity, second: the page we read still states it, but it is older than Taager''s own list, which no longer has it (taager_offers_over).';
create function public.taager_offers_over(p_store text, p_now timestamptz default now()) returns integer language plpgsql security definer set search_path to '' as $$
declare n integer; v_digits smallint := case when p_store in ('om', 'iq') then 3 else 2 end;
begin
  with r as materialized (select x.section, x.read_at from public.taager_list_reads x where x.market = p_store and x.complete and x.state in ('read', 'empty') and x.read_at > p_now - interval '3 days' and x.section in ('list:discount-on-quantities', 'list:second-in-placement')),
  judged as (
    select t.sku, coalesce(t.detail_synced_at, t.synced_at) as page_at, k.kind, k.section, k.held, t.offers_over
      from public.taager_catalog t cross join lateral (values
        ('quantity', 'list:discount-on-quantities', public.taager_tiers(t.financials, v_digits) <> '[]'::jsonb),
        ('second', 'list:second-in-placement', public.taager_discount(t.detail, 'second_placement', v_digits) is not null and t.listing->'financials'->>'discountType' is distinct from 'second_placement')) k(kind, section, held)
     where t.market = p_store and (t.offers_over <> '{}' or k.held)),
  told as (
    select j.sku, array_agg(j.kind order by j.kind) filter (where case when r.section is null then j.kind = any(j.offers_over) and j.held   -- the list was not read: as it was
        else j.held and j.page_at < r.read_at - interval '12 hours' and not exists (select 1 from public.taager_sections s where (s.market, s.section, s.sku) = (p_store, j.section, j.sku)) end) as over
      from judged j left join r on r.section = j.section group by j.sku)
  update public.taager_catalog t set offers_over = coalesce(told.over, '{}') from told where t.market = p_store and t.sku = told.sku and t.offers_over <> coalesce(told.over, '{}');
  get diagnostics n = row_count; return n;
end $$;
revoke all on function public.taager_offers_over(text, timestamptz) from public, anon, authenticated;
grant execute on function public.taager_offers_over(text, timestamptz) to service_role;

-- What every price, offer, set and order is worked out from.
select pg_temp.swap('public.store_listing_costs_compute(text)', $o$public.taager_tiers(t.financials, s.minor_digits),
         public.taager_discount(t.detail, 'second_placement', s.minor_digits),$o$, $n$case when 'quantity' = any(t.offers_over) then '[]'::jsonb else public.taager_tiers(t.financials, s.minor_digits) end,
         case when 'second' = any(t.offers_over) then null else public.taager_discount(t.detail, 'second_placement', s.minor_digits) end,$n$);
do $$
declare d text := pg_get_functiondef('public.taager_order_expect()'::regprocedure);
begin
  d := replace(d, 't.financials, t.sale, t.detail, t.item_type', $n$case when 'quantity' = any(t.offers_over) then t.financials - 'tieredPricing' else t.financials end as financials, t.sale, case when 'second' = any(t.offers_over) then null else t.detail end as detail, t.item_type$n$);
  if d !~ 'offers_over' then raise exception 'taager_order_expect not changed'; end if;
  execute d;
end $$;
-- A page can state two second-product prices (174 in Egypt). Taager does not say which one it charges: we count with the dearer.
select pg_temp.swap('public.taager_discount(jsonb,text,smallint)', $o$::bigint > 0
  limit 1$o$, $n$::bigint > 0
  order by case when p_type = 'second_placement' then (d->>'price')::numeric - (d->>'profit')::numeric end desc nulls last
  limit 1$n$);

-- Marked as soon as a file is taken up, before its prices and offers are worked out; and again with every comparison.
select pg_temp.swap('public.taager_after_sync_take(timestamptz)', $o$  return jsonb_build_object('store', b.market, 'batch', b.id);$o$, $n$  perform public.taager_offers_over(b.market, p_now);
  return jsonb_build_object('store', b.market, 'batch', b.id);$n$);
select pg_temp.swap('public.taager_sync_check(text,timestamptz)', $o$    update public.taager_list_checks$o$, $n$    perform public.taager_offers_over(p_store, p_now);
    update public.taager_list_checks$n$);

-- ---- 3. The comparison says what differs, and only that.
--  * a product Taager took out of its catalogue is not compared: the stores hide it already;
--  * an offer marked over is not held any more;
--  * an offer its own page or the main listing confirms is real, whatever the list shows: said as "confirmed_by_page", never counted;
--  * a price is another price only when none of the page's prices for it is that one.
do $$
declare d text := pg_get_functiondef('public.taager_list_check(text,timestamptz)'::regprocedure); k text; x text[];
begin
  foreach x slice 1 in array array[
    ['held as (select t.sku, public.taager_sale_on(t.sale, p_now) as on_sale, public.taager_tiers(t.financials, d.digits) <> ''[]''::jsonb as tiered, public.taager_discount(t.detail, ''second_placement'', d.digits) is not null as second
      from public.taager_catalog t cross join d where t.market = p_store and t.orderable)',
     'latest as (select b.id from public.taager_sync_batches b where b.market = p_store and b.is_full and b.completed_at is not null order by b.completed_at desc limit 1),
  held as (select t.sku, public.taager_sale_on(t.sale, p_now) as on_sale, public.taager_tiers(t.financials, d.digits) <> ''[]''::jsonb and not ''quantity'' = any(t.offers_over) as tiered,
             public.taager_discount(t.detail, ''second_placement'', d.digits) is not null and not ''second'' = any(t.offers_over) as second, coalesce(t.detail_synced_at, t.synced_at) as page_at, t.listing->''financials''->>''discountType'' as headline
      from public.taager_catalog t cross join d where t.market = p_store and t.orderable and ((select id from latest) is null or t.seen_in_full_batch = (select id from latest)))'],
    ['''offers'', ''not_in_list'', h.sku', '''offers'', case when h.headline = ''sale'' or h.page_at >= (select r.read_at from r where r.section = ''list:offers'') - interval ''12 hours'' then ''confirmed_by_page'' else ''not_in_list'' end, h.sku'],
    ['''quantity'', ''not_in_list'', h.sku', '''quantity'', case when h.page_at >= (select r.read_at from r where r.section = ''list:discount-on-quantities'') - interval ''12 hours'' then ''confirmed_by_page'' else ''not_in_list'' end, h.sku'],
    ['''second'', ''not_in_list'', h.sku', '''second'', case when h.headline = ''second_placement'' or h.page_at >= (select r.read_at from r where r.section = ''list:second-in-placement'') - interval ''12 hours'' then ''confirmed_by_page'' else ''not_in_list'' end, h.sku'],
    ['public.taager_minor(seen->''second'', digits) <> (second->>''price_minor'')::bigint', 'not public.taager_minor(seen->''second'', digits) = any(seconds)'],
    ['public.taager_discount(t.detail, ''second_placement'', d.digits) as second,
           public', 'public.taager_discount(t.detail, ''second_placement'', d.digits) as second, public.taager_second_prices(t.detail, d.digits) as seconds,
           public'],
    ['public.taager_discount(t.detail, ''second_placement'', d.digits) as second
      from public.taager_catalog t cross join d where t.market = p_store and t.orderable and t.synced_at', 'public.taager_discount(t.detail, ''second_placement'', d.digits) as second, public.taager_second_prices(t.detail, d.digits) as seconds
      from public.taager_catalog t cross join d where t.market = p_store and t.orderable and t.synced_at'],
    ['where price <> (case kind when ''sale'' then sale else second end->>''price_minor'')::bigint', 'where case kind when ''sale'' then price <> (sale->>''price_minor'')::bigint else second is not null and not price = any(seconds) end']] loop
    if (length(d) - length(replace(d, x[1], ''))) / length(x[1]) <> 1 then raise exception 'taager_list_check: not found once: %', left(x[1], 120); end if;
    d := replace(d, x[1], x[2]);
  end loop;
  create function public.taager_second_prices(p_detail jsonb, p_digits smallint) returns bigint[] language sql immutable set search_path to '' as $f$
    select coalesce(array_agg(public.taager_minor(x->'price', p_digits)), '{}') from jsonb_array_elements(case when jsonb_typeof(p_detail->'variant'->'financials'->'discounts') = 'array' then p_detail->'variant'->'financials'->'discounts' else '[]'::jsonb end) x
     where x->>'type' = 'second_placement' and jsonb_typeof(x->'price') = 'number' $f$;
  execute d;
end $$;
revoke all on function public.taager_second_prices(jsonb, smallint) from public, anon, authenticated;
grant execute on function public.taager_second_prices(jsonb, smallint) to service_role;
select pg_temp.swap('public.taager_in_sync(text,timestamptz)', $o$k.key <> 'not_in_catalogue'$o$, $n$k.key not in ('not_in_catalogue', 'confirmed_by_page')$n$);

-- Now, with the lists that are here.
select public.taager_offers_over(s.code) from public.stores s;
update public.taager_list_checks set checked_at = '-infinity' where checked_at > '-infinity';
insert into public.public_snapshot_changes(soft, store_code) select false, s.code from public.stores s;
