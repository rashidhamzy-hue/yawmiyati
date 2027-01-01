-- Undo of 20270201120000_pages_of_session_m2.sql: the two pages and their source pages as they were, and the search words with the old name; the kept copies stay.
do $$ declare r jsonb := public.page_copy_back('pages-m2', true); begin if jsonb_array_length(r->'left_out') > 0 then raise exception 'not all came back: %', r; end if; end $$;
update public.brain_listings b set page = jsonb_set(b.page, '{seo}', k.page->'seo'), updated_at = now() from public.page_copies k where k.copied_for = 'old-name-m2' and k.listing_id = b.listing_id;
update public.brain_product_analysis a set content = k.build from public.page_copies k join public.brain_listings b on b.listing_id = k.listing_id
 where k.copied_for = 'old-name-m2' and k.build is not null and (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, b.store_code, b.taager_product_id, b.taager_variant_id);
