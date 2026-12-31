-- look-alikes: the same titles, pictures and sections again and again; half the offers gone
update brain_listings set page = page || jsonb_build_object('title', (array['خيمة تخييم عائلية قابلة للطي خفيفة','خيمة تخييم عائلية قابلة للطي كبيرة','منظم أدراج بلاستيكي شفاف متعدد الأقسام','مصباح ليلي بمستشعر حركة لاسلكي','منظم أدراج بلاستيكي أبيض متعدد الأقسام'])[1 + abs(hashtext(sku)) % 5]) where abs(hashtext(sku)) % 4 = 0;
update brain_listings set media = jsonb_set(media, '{0,id}', to_jsonb('p' || abs(hashtext(sku)) % 60 || '.jpg')), extras = extras || jsonb_build_object('main_picture_ok', 'p' || abs(hashtext(sku)) % 60 || '.jpg') where abs(hashtext(sku)) % 6 = 0;
update brain_listings set category = null where abs(hashtext(sku)) % 29 = 0;
delete from store_offers where abs(hashtext(id::text)) % 2 = 0 and kind <> 'free_delivery';
delete from store_offers where store_code = 'om';
delete from store_daily_offers where store_code = 'ae';
-- the look-alikes are read from the prepared copy of a store (Saudi Arabia's would give 700,000 pairs here)
select public.public_snapshot_refresh(x) from unnest(array['ae', 'eg', 'om', 'iq']) x;
