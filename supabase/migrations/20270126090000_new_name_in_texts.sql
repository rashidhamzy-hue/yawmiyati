-- The store is «سوق هنا» since 31 Dec 2026. The old name stood in the search title or description of 112 products, and in the source pages
-- of 232 analysed products, from which a page is written again. Both say the new name now, so `former` in _shared/brand.ts is only a safety net.
-- The eight descriptions that also spoke to a woman («اطلبيها») get the general form of docs/ARABIC-STYLE.md. No price, offer, stock or switch is touched.
-- Undo: docs/handoff/undo/new-name-in-texts-undo.sql
update public.brain_listings set page = jsonb_set(page, '{seo}',
    replace(replace(replace(replace(replace(replace((page->'seo')::text, 'يومياتي', 'سوق هنا'), 'Yawmiyati', 'SouqHana'),
      'اطلبيهما', 'اطلبهما'), 'اطلبيها', 'اطلبها'), 'اطلبيه ', 'اطلبه '), 'تمنحكِ', 'تمنحك')::jsonb)
 where (page->'seo')::text ~ '(يومياتي|Yawmiyati)';

update public.brain_product_analysis set content = replace(replace(content::text, 'يومياتي', 'سوق هنا'), 'Yawmiyati', 'SouqHana')::jsonb
 where content::text ~ '(يومياتي|Yawmiyati)';

do $$
begin
  if exists (select 1 from public.brain_listings where page::text ~ '(يومياتي|Yawmiyati)') then raise exception 'a product page still says the old name'; end if;
  if exists (select 1 from public.brain_product_analysis where content::text ~ '(يومياتي|Yawmiyati)') then raise exception 'a source page still says the old name'; end if;
end $$;
