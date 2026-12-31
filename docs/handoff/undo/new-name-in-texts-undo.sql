-- Undo of 20270126090000_new_name_in_texts.sql: the old name back into the same texts. «سوق هنا» stood in no product text before it.
-- The general form («اطلبها» instead of «اطلبيها») stays: it is the store's rule.
update public.brain_listings set page = jsonb_set(page, '{seo}', replace(replace((page->'seo')::text, 'سوق هنا', 'يومياتي'), 'SouqHana', 'Yawmiyati')::jsonb)
 where (page->'seo')::text ~ '(سوق هنا|SouqHana)';
update public.brain_product_analysis set content = replace(replace(content::text, 'سوق هنا', 'يومياتي'), 'SouqHana', 'Yawmiyati')::jsonb
 where content::text ~ '(سوق هنا|SouqHana)';
