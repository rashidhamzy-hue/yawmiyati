-- Session 9 (7 Dec 2026), Part B: the Arabic mistakes found in the live pages of all five stores, corrected by hand
-- (no AI). Every live page is passed through the same ordered list of corrections; a page that changes is saved
-- through brain_revise_page_core, so the build's page, the store's page and the catalogue title stay one text.
-- A page's SEO keywords are left as they are: local search words (ترابيزة، سوستة …) may live there, never in text
-- she reads (docs/ARABIC-STYLE.md §2). The same mistakes are rules in language-rules.ts, so they cannot come back.
do $$
declare
  -- pattern, replacement: applied in this order, everywhere in the page text. (?<![ء-ي]) / (?![ء-ي]) are Arabic word edges.
  fixes text[][] := array[
    -- sentences whose grammar depends on the word being replaced
    ['سوستة تُغلق الحقيبة', 'سحّاب يُغلق الحقيبة'],
    ['(?<![ء-ي])ضع كل حقيبة', 'ضعي كل حقيبة'],
    ['مساحة السنكِ? في مطبخكِ', 'مساحة الحوض في مطبخكِ'],
    ['منظف الفوم السحري', 'المنظف الرغوي'],
    ['2 ضلفة باب', 'مصراعان للباب'],
    ['تتحكم بها من هاتفكِ', 'تتحكمين بها من هاتفكِ'],
    ['هذا الشازلونج', 'كرسي الاستلقاء هذا'],
    -- another maker's brand used for generic earphones
    ['[اإأ]يربودز لاسلكية', 'سماعات لاسلكية'],
    ['لل[اإأ]يربودز', 'للسماعات'],
    ['ال[اإأ]يربودز', 'السماعات'],
    ['[اإأ]يربودز', 'سماعات لاسلكية'],
    -- dialect and transliterated household words
    ['للسنكِ?(?![ء-ي])', 'لحوض المطبخ'],
    ['(?<![ء-ي])السنكِ?(?![ء-ي])', 'حوض المطبخ'],
    ['ترابيزة', 'طاولة'],
    ['سوستة', 'سحّاب'],
    ['فوطة', 'منشفة'],
    ['مخدة', 'وسادة'],
    ['خدادية', 'وسادة'],
    ['للتابلت', 'للجهاز اللوحي'],
    ['(?<![ء-ي])التابلت(?![ء-ي])', 'الجهاز اللوحي'],
    ['بضلفتين', 'ببابين'],
    ['ضلفتين', 'بابين'],
    ['ستاند(?![ء-ي])', 'حامل'],
    ['سبراي(?![ء-ي])', 'بخاخ'],
    ['للجيم(?![ء-ي])', 'للنادي الرياضي'],
    ['(?<![ء-ي])الجيم(?![ء-ي])', 'النادي الرياضي'],
    ['للشازلونج', 'لكرسي الاستلقاء'],
    ['بالشازلونج', 'بكرسي الاستلقاء'],
    ['الشازلونج', 'كرسي الاستلقاء'],
    ['شازلونج', 'كرسي استلقاء'],
    ['ديسبنسر', 'موزّع'],
    ['فيلفت', 'مخمل'],
    ['(?<![ء-ي])(ال)?كفر(?= )', '\1غطاء'],
    -- units and counted nouns
    ['(\d)\s*وات(?![ء-ي])', '\1 واط'],
    ['(?<![\d.,])([3-9]|10)\s*متر(?![ء-ي])', '\1 أمتار'],
    ['(?<![\d.,])([3-9]|10)\s*لتر(?![ء-ي])', '\1 لترات']
  ];
  p record; c jsonb; t text; kw jsonb; i int; done int := 0; failed int := 0;
begin
  for p in
    select bl.store_code, bl.listing_id, bl.sku, a.content
      from public.brain_listings bl
      join public.brain_product_analysis a
        on (a.run_id, a.store_code, a.product_id, a.variation_id) = (bl.run_id, bl.store_code, bl.taager_product_id, bl.taager_variant_id)
     where bl.paused is null and bl.published_at is not null and a.owner_decision = 'approved' and jsonb_typeof(a.content) = 'object'
     order by bl.store_code, bl.sku
  loop
    kw := p.content #> '{seo,keywords}';
    t := p.content::text;
    for i in 1 .. array_length(fixes, 1) loop
      t := regexp_replace(t, fixes[i][1], fixes[i][2], 'g');
    end loop;
    c := t::jsonb;
    if kw is not null then c := jsonb_set(c, '{seo,keywords}', kw); end if;
    if c is distinct from p.content then
      begin
        perform public.brain_revise_page_core(p.store_code, p.listing_id, c);
        done := done + 1;
        raise notice 's9 arabic: corrected % %', p.store_code, p.sku;
      exception when others then
        failed := failed + 1;
        raise notice 's9 arabic: NOT corrected % % (%)', p.store_code, p.sku, sqlerrm;
      end;
    end if;
  end loop;
  raise notice 's9 arabic: % pages corrected, % could not be saved', done, failed;
end $$;
