-- Practice copy only: psql reads the prepared file (\ir), and the products are invented ones under the real numbers. Never run it with Staging SQL.
-- Rollback-only test for the prepared Iraqi prices (docs/handoff/after-2027-01-02/1-iraq-prices.sql). The rules one by one: owner-price-check. Made-up figures.
begin;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
create temporary table t_ids(pid bigint, listing uuid) on commit drop;
do $$
declare u uuid; r uuid; v jsonb; p bigint; b jsonb;
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
begin
 select user_id into u from public.dashboard_members where store_code = 'iq' limit 1;
 insert into public.brain_runs(store_code, stage, status) values ('iq', 'review', 'awaiting_review') returning id into r;
 foreach p in array array[16026, 15419, 22683] loop
  insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials)
   values ('iq', 'T' || p, p, 0, 'product', 'x', '{"financials":{"price":90000,"originalPrice":70000,"profit":20000}}', jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), '{"price":90000,"originalPrice":70000,"profit":20000}');
  insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision)
   values (r, 'iq', p, 0, 'a', 'single', 'selected', 9, '{"state":"priced","price_minor":120000000}', format('{"title":"رف مطبخ %s","description":"وصف.","image_alt":["صورة"],"category":"kitchen","seo":{"slug":"price-check-%s"},"issues":[]}', p, p)::jsonb, 'approved');
 end loop;
 perform set_config('request.jwt.claim.sub', u::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 v := public.brain_publish_approved('iq', r); if (v->>'published')::int <> 3 then raise exception 'publish %', v; end if;

end $$;
\ir handoff/after-2027-01-02/1-iraq-prices.sql
do $$
declare n integer;
begin
 select count(*) into n from public.brain_listings where store_code = 'iq' and (taager_product_id, price_minor) in ((16026, 107500000), (15419, 109500000), (22683, 113500000));
 if n <> 3 then raise exception 'the prepared file sets its three prices, not %', n; end if;
end $$;
rollback;
