-- The stored texts listed in docs/handoff/SESSION-J.md, section 7 (owner, 1 Jan 2027). Price, offers, stock, state and address stay (brain_apply_corrections checks it).
-- Egypt: «نقدّمه هنا كريمًا» («هنا» reads as the helper's name); the kitchen set says «ستانلس ستيل» everywhere, lists what is in the box once, and its two piece pictures no longer
-- carry sales text. Oman: «عُمان» with its vowel mark in the search line. The search title of the UAE brush was already whole in the store.
-- Undo: docs/handoff/undo/texts-of-session-j-undo.sql. Test: docs/texts-of-session-j-test.sql
do $do$
declare r jsonb; x record; c jsonb; v_seo jsonb; t text; n integer := 0;
begin
  -- The Omani door closer was moved to "tools" after its page was built; its source still said "home", and republishing would have moved it back.
  update public.brain_product_analysis a set content = jsonb_set(a.content, '{category}', to_jsonb(b.category)) from public.brain_listings b
   where (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, b.store_code, b.taager_product_id, b.taager_variant_id)
     and b.store_code = 'om' and b.page->'seo'->>'description' like '%عمان%' and b.category is not null and a.content->>'category' is distinct from b.category;
  for x in select b.store_code, b.listing_id, b.sku, b.taager_product_id, b.page, b.media, a.content as build from public.brain_listings b
             join public.brain_product_analysis a on (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, b.store_code, b.taager_product_id, b.taager_variant_id)
            where coalesce(b.paused->>'kind', '') <> 'retired' and ((b.store_code = 'eg' and (b.page->>'faq' like '%نقدّمه هنا كريمًا للترطيب%' or (b.sku = 'EG030501LLLD99' and b.page::text like '%الاستيل%')))
               or (b.store_code = 'om' and b.page->'seo'->>'description' like '%عمان%')) order by b.listing_id loop
    if x.store_code = 'om' then c := jsonb_build_object('seo', (x.build->'seo') || jsonb_build_object('meta_description', replace(x.page->'seo'->>'description', 'عمان', 'عُمان')));
    elsif x.sku <> 'EG030501LLLD99' then c := jsonb_build_object('faq', replace((x.page->'faq')::text, 'نقدّمه هنا كريمًا للترطيب', 'نقدّمه كريمًا للترطيب')::jsonb);
    else
      v_seo := (x.build->'seo') || jsonb_build_object('title', x.page->'seo'->'title', 'meta_description', x.page->'seo'->'description');
      t := (x.page - 'seo' - 'in_box' || jsonb_build_object('set_pieces', x.build->'set_pieces', 'words', v_seo - 'keywords' - 'slug'))::text;
      t := replace(replace(replace(t, 'الاستيل المقاوم للصدأ', 'الستانلس ستيل'), 'استيل مقاوم للصدأ', 'ستانلس ستيل'), 'الاستيل', 'الستانلس ستيل');
      c := regexp_replace(t, 'ستانلس(?! ستيل)', 'ستانلس ستيل', 'g')::jsonb;
      c := (c - 'words') || jsonb_build_object('in_box', '[]'::jsonb, 'seo', v_seo || (c->'words'));
    end if;
    perform public.page_copy_keep('texts-j', array[x.listing_id]);
    r := public.brain_apply_corrections(x.store_code, jsonb_build_array(jsonb_build_object('listing_id', x.listing_id, 'product_id', x.taager_product_id,
      'was_page', md5(x.page::text), 'was_build', md5(x.build::text), 'was_main', x.media->0->>'id', 'content', c)));
    if (r->>'products')::integer <> 1 then raise exception 'not corrected: % %', x.listing_id, r; end if;
    n := n + 1;
  end loop;
  -- The set's two pieces: the clean photos already in its gallery, in place of Taager's posters with «اطلب الآن» on them.
  update public.brain_listings b set updated_at = now(), extras = jsonb_set(b.extras, '{bundle}', (select jsonb_agg(case i->>'image'
      when 'e60b4d66-27a9-485e-8a0d-23ee16842d07.png' then i || '{"image": "c15cdc88-0517-4c03-a6c8-90b07d23ac91.jpg"}'
      when '328e923a-d7db-4bb9-8af6-f5298c951744.jpg' then i || '{"image": "studio-9fbd7fef-89d7-5aee-82f0-a5fc5a053198.jpg"}' else i end order by o) from jsonb_array_elements(b.extras->'bundle') with ordinality y(i, o)))
   where b.store_code = 'eg' and b.sku = 'EG030501LLLD99' and jsonb_path_exists(b.extras, '$.bundle[0]') and b.media::text like '%c15cdc88-0517-4c03-a6c8-90b07d23ac91.jpg%' and b.media::text like '%studio-9fbd7fef-89d7-5aee-82f0-a5fc5a053198.jpg%';
  raise notice '% pages corrected', n;
end $do$;
