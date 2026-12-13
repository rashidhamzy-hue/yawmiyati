begin;
-- Session 14 (13 Dec 2026): each nightly page check catches its own error, proven with a deliberately wrong fixture.
-- store_picture_check: a first picture no session approved; a bundle of 2+ pieces whose first picture nobody approved
-- for the count. store_integrity_check: a gallery photo nobody looked at; a section nobody confirmed; a repeated
-- photo. (Duplicates: twin-check-test.sql. Amounts: amount-check-test.sql. Prices: price-audit-test.sql. Page figures
-- and feminine forms: src/test/page-integrity.test.ts.)
do $$ declare s text := 'om'; l uuid := gen_random_uuid(); p uuid; v uuid := gen_random_uuid(); r uuid := gen_random_uuid();
  k jsonb; pc jsonb; ic jsonb; base_pc int; base_ic jsonb; begin
  insert into public.catalog_products default values returning id into p;
  insert into public.country_listings(store_code, id, product_id, slug, title, status) values (s, l, p, 't14-night', 'n', 'published');
  insert into public.listing_variants(store_code, id, listing_id, sku, price_minor) values (s, v, l, 'T14N', 9900);
  insert into public.brain_runs(id, store_code, stage, status, summary) values (r, s, 'content', 'awaiting_review', '{}');
  insert into public.brain_listings(store_code, listing_id, variant_id, sku, taager_product_id, taager_variant_id, run_id, price_minor, category, page, media, extras)
  values (s, l, v, 'T14N', 91402, 91402, r, 9900, 'home', '{"title":"n"}', '[{"id":"n1.jpg"},{"id":"n2.jpg"}]',
          '{"main_picture_ok":"n1.jpg","gallery_ok":["n1.jpg","n2.jpg"],"section_ok":"home","bundle":[{"name":"x","quantity":1}]}');
  insert into public.public_snapshot_pages(store_code, slug, listing_id, title, description, price_minor, currency, page)
  values (s, 't14-night', l, 'n', '', '9900', 'OMR', '{}');
  base_pc := (public.store_picture_check(s)->>'unapproved')::int;
  base_ic := public.store_integrity_check(s);
  -- the clean fixture adds nothing to either check
  update public.brain_listings set extras = extras - 'main_picture_ok' where listing_id = l;
  assert (public.store_picture_check(s)->>'unapproved')::int = base_pc + 1, 'fixture is counted when unapproved';
  update public.brain_listings set extras = extras || '{"main_picture_ok":"n1.jpg"}' where listing_id = l;
  assert (public.store_picture_check(s)->>'unapproved')::int = base_pc, 'approved fixture adds nothing';

  for k in select * from jsonb_array_elements(jsonb_build_array(
      jsonb_build_object('check', 'picture', 'key', 'unapproved', 'sql', format($q$update public.brain_listings set media = '[{"id":"n3.jpg"},{"id":"n1.jpg"}]' where listing_id = %L$q$, l)),
      jsonb_build_object('check', 'picture', 'key', 'bundle_unapproved', 'sql', format($q$update public.brain_listings set extras = jsonb_set(extras, '{bundle,0,quantity}', '2') where listing_id = %L$q$, l)),
      jsonb_build_object('check', 'picture', 'key', 'bundle_unapproved', 'sql', format($q$update public.brain_listings set extras = jsonb_set(extras, '{bundle}', extras->'bundle' || '[{"name":"y","quantity":1}]') where listing_id = %L$q$, l)),
      jsonb_build_object('check', 'integrity', 'key', 'galleries_unreviewed', 'sql', format($q$update public.brain_listings set media = media || '[{"id":"n9.jpg"}]' where listing_id = %L$q$, l)),
      jsonb_build_object('check', 'integrity', 'key', 'sections_unreviewed', 'sql', format($q$update public.brain_listings set category = 'kitchen' where listing_id = %L$q$, l)),
      jsonb_build_object('check', 'integrity', 'key', 'gallery_repeats', 'sql', format($q$update public.brain_listings set media = media || '[{"id":"n2.jpg"}]' where listing_id = %L$q$, l))))
  loop
    begin
      execute k->>'sql';
      if k->>'check' = 'picture' then
        pc := public.store_picture_check(s);
        assert (pc->>(k->>'key'))::int >= 1 and (pc->>'unapproved')::int = base_pc + 1, 'picture check caught ' || (k->>'key') || ': ' || pc::text;
      else
        ic := public.store_integrity_check(s);
        assert (ic->>(k->>'key'))::int = (base_ic->>(k->>'key'))::int + 1, 'integrity check caught ' || (k->>'key') || ': ' || ic::text;
      end if;
      raise exception 'rollback-fixture';
    exception when raise_exception then
      if sqlerrm <> 'rollback-fixture' then raise; end if;
    end;
  end loop;
  -- a bundle approved for its count passes
  update public.brain_listings set extras = jsonb_set(extras, '{bundle,0,quantity}', '2') || '{"bundle_picture_ok":"n1.jpg"}' where listing_id = l;
  assert (public.store_picture_check(s)->>'unapproved')::int = base_pc, 'an approved bundle passes';
end $$;
rollback;
