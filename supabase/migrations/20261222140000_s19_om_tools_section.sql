-- Session 19 (22 Dec 2026), Oman thin sections: the wall-repair paint roller and the stick-on door closer move from home to
-- tools (home repair), so the section holds 4 shown products. One look-alike pair looked at: two different ironing boards.
update public.brain_listings set category = 'tools', extras = extras || '{"section_ok":"tools"}'::jsonb, updated_at = now()
 where store_code = 'om' and taager_product_id in (21245, 11593) and category = 'home';

insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select 'om', least(a.listing_id, b.listing_id), greatest(a.listing_id, b.listing_id), 'different',
       'Looked at on 22 Dec 2026 (session 19): long blue board with rest vs short tabletop board with wall hook.', now()
  from public.brain_listings a
  join public.brain_listings b on b.store_code = 'om' and b.taager_product_id = 21292
 where a.store_code = 'om' and a.taager_product_id = 21321
on conflict do nothing;

select public.brain_daily_rerun('om');
