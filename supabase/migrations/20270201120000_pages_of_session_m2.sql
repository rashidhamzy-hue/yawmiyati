-- Page corrections of session M2 (owner, 1 Jan 2027), read against Taager's own pictures and data. Price, offers, stock, state and address stay (brain_apply_corrections checks it).
-- Saudi 20708: two cabinets of five levels (Taager's set lists its single cabinet twice), stacked into one of ten; each level has one door of two leaves on the photos, so the
-- count "10 doors" goes. Saudi 21586: four towels, one with each of the four bottles; how many the photo shows cannot be counted, so the page no longer says it.
-- Already right, left as they are: Saudi 19893 (120 W on the box), Saudi 22969 (EX-83706 on the box and three photos), Iraq 14011 (20 to 105 A on the box).
-- The old name of the store, written with a vowel mark so no check had found it, goes from every search title and description it was still in.
-- Undo: docs/handoff/undo/pages-of-session-m2-undo.sql. Test: docs/pages-of-session-m2-test.sql
do $do$
declare r jsonb; x record; c jsonb; n integer := 0;
begin
  for x in select b.store_code, b.listing_id, b.taager_product_id, b.page, b.media, a.content as build from public.brain_listings b
             join public.brain_product_analysis a on (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, b.store_code, b.taager_product_id, b.taager_variant_id)
            where b.store_code = 'sa' and coalesce(b.paused->>'kind', '') <> 'retired'
              and ((b.taager_product_id = 20708 and b.page->>'specs' like '%10 أبواب%') or (b.taager_product_id = 21586 and b.page->>'faq' like '%وتظهر واحدة منها فقط في الصورة%')) order by b.listing_id loop
    if x.taager_product_id = 20708 then
      c := jsonb_build_object('specs', replace(replace((x.page->'specs')::text, '"عدد الأبواب"', '"الأبواب"'), '"10 أبواب"', '"باب من درفتين لكل دور"')::jsonb,
        'description', replace(x.page->>'description', 'كل دور له باب يُفتح بمقبض،', 'لكل دور باب من درفتين بمقبضين،'));
    else c := jsonb_build_object('faq', replace((x.page->'faq')::text, '، وتظهر واحدة منها فقط في الصورة.', '، والصورة لا تعرضها كلها.')::jsonb);
    end if;
    perform public.page_copy_keep('pages-m2', array[x.listing_id]);
    r := public.brain_apply_corrections(x.store_code, jsonb_build_array(jsonb_build_object('listing_id', x.listing_id, 'product_id', x.taager_product_id,
      'was_page', md5(x.page::text), 'was_build', md5(x.build::text), 'was_main', x.media->0->>'id', 'content', c)));
    if (r->>'products')::integer <> 1 then raise exception 'not corrected: % %', x.listing_id, r; end if;
    n := n + 1;
  end loop;
  perform public.page_copy_keep('old-name-m2', array(select listing_id from public.brain_listings where (page->'seo')::text ~ 'يومي[ً-ْ]*اتي'));
  update public.brain_listings set page = jsonb_set(page, '{seo}', regexp_replace((page->'seo')::text, 'يومي[ً-ْ]*اتي', 'سوق هنا', 'g')::jsonb), updated_at = now()
   where (page->'seo')::text ~ 'يومي[ً-ْ]*اتي';
  update public.brain_product_analysis set content = regexp_replace(content::text, 'يومي[ً-ْ]*اتي', 'سوق هنا', 'g')::jsonb where content::text ~ 'يومي[ً-ْ]*اتي';
  if exists (select 1 from public.brain_listings where page::text ~ 'يومي[ً-ْ]*اتي') then raise exception 'a product page still says the old name'; end if;
  raise notice '% pages corrected', n;
end $do$;
