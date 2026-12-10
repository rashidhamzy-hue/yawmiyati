-- 10 Dec 2026, session 10 (owner decision 1 + external review "home is too wide"): live products move into the new
-- sections by what their title says they are. Appliances and cleaning leave "home"; hand tools and fixings leave
-- "home"/"organize". Rules read the HEAD of the title (the product itself), never a feature named later.
-- A store gets a new section only when at least 4 of its products belong there (a section is listed from 3: one
-- product pausing must not empty it) and the section they leave keeps at least 4. Car accessories and men's grooming
-- wait for more products (Saudi has 2 and 3 today): they stay where they are, on the store, until a wave fills them.
-- The published row and the page it was published from both change, so a republish keeps the section
-- (same two updates as 20261212090000_no_fashion_retire.sql). Running it again moves nothing new.
do $$
declare r record; moved int := 0;
begin
  create temp table _moves on commit drop as
  with live as (
    select b.store_code, b.listing_id, b.run_id, b.taager_product_id, b.taager_variant_id, b.category,
           coalesce(nullif(b.page->>'title', ''), cl.title) as title
      from public.brain_listings b
      join public.country_listings cl on cl.id = b.listing_id and cl.status = 'published'
     where coalesce(b.paused->>'kind', '') <> 'retired'
  ), tagged as (
    select l.*, case
      when l.category in ('home', 'organize') and l.title ~ '^(طقم )?(مفك|مفكات|عدة|غراء|شريط لاصق|مثبت|مثبّت|مثبتات|قواعد لتحريك|كشاف|سلم|وصلة|مشترك كهرباء|مطرقة|متر قياس|مقص حدائق)' then 'tools'
      when l.category = 'home' and l.title ~ '^(مروحة|مكنسة|غسالة|مكواة|مدفأة|دفاية|مبرد|مكيف|مجفف|مرطب|روبوت|منظف بخار|ماكينة خياطة|ماكينة إزالة الوبر|جهاز (تنظيف|تدفئة|تبريد|كي|شفط))' then 'appliances'
      when l.category = 'home' and l.title ~ '^(ممسحة|منظف|إسفنج|أوراق التقاط|أوراق تنظيف|حبيبات|مزيل|منشر|حبل غسيل|سدادة|صفاية|شطاف|شطافة|مناشف|مناديل|رول مناديل|قماش|فرشاة تنظيف|فرشاة سيليكون لتنظيف|بخاخ (تنظيف|مزيل)|كريم تنظيف|طقم مناشف تنظيف)' then 'cleaning'
      else null end as dest
      from live l
  ), sized as (
    select t.*, count(*) filter (where t.dest is not null) over (partition by t.store_code, t.dest) as dest_n,
           (select count(*) from live x where x.store_code = t.store_code and x.category = t.category)
           - count(*) filter (where t.dest is not null) over (partition by t.store_code, t.category) as left_n,
           (select count(*) from live x where x.store_code = t.store_code and x.category = t.dest) as already_n
      from tagged t
  )
  select * from sized where dest is not null and dest <> category and dest_n + already_n >= 4 and left_n >= 4;

  for r in select * from _moves loop
    update public.brain_listings b set category = r.dest, updated_at = now()
     where b.store_code = r.store_code and b.listing_id = r.listing_id and b.category = r.category;
    if found then
      update public.brain_product_analysis a
         set category = r.dest,
             content = case when jsonb_typeof(a.content) = 'object' then jsonb_set(a.content, '{category}', to_jsonb(r.dest)) else a.content end
       where a.run_id = r.run_id and a.product_id = r.taager_product_id and a.variation_id = r.taager_variant_id;
      moved := moved + 1;
    end if;
  end loop;
  for r in select store_code, dest, count(*) n from _moves group by 1, 2 order by 1, 2 loop
    raise notice 'sections by use: % -> % : % products', r.store_code, r.dest, r.n;
  end loop;
  raise notice 'sections by use: % products moved', moved;
end $$;
