begin;
-- Session 16 (13 Dec 2026): studio_restore brings back a product hidden for its main picture only with a registered
-- studio picture that is in the bucket, the product's own section, a description, and (for a bundle) a counted picture.
-- After it, the nightly picture and integrity checks count the product as approved; a later change of the first
-- picture is caught again.
do $$ declare s text := 'iq'; l uuid := gen_random_uuid(); p uuid; v uuid := gen_random_uuid(); r uuid := gen_random_uuid();
  pid text := 'studio-11111111-2222-4333-8444-555555555555.jpg'; ok boolean; pc jsonb; ic jsonb; base_pc int; base_ic jsonb; m jsonb; begin
  insert into public.catalog_products default values returning id into p;
  insert into public.country_listings(store_code, id, product_id, slug, title, status) values (s, l, p, 't16-studio', 'n', 'published');
  insert into public.listing_variants(store_code, id, listing_id, sku, price_minor) values (s, v, l, 'T16S', 9900);
  insert into public.brain_runs(id, store_code, stage, status, summary) values (r, s, 'content', 'awaiting_review', '{}');
  insert into public.brain_listings(store_code, listing_id, variant_id, sku, taager_product_id, taager_variant_id, run_id, price_minor, category, page, media, extras, paused)
  values (s, l, v, 'T16S', 91602, 91602, r, 9900, 'kitchen', '{"title":"n"}',
          '[{"id":"aaaaaaaa-0000-4000-8000-000000000001.jpg","alt":"poster"},{"id":"aaaaaaaa-0000-4000-8000-000000000002.jpg","alt":"scene"}]',
          '{"bundle":[{"name":"x","quantity":1}]}', '{"kind":"main_picture","by":"brain","seen":[]}');
  insert into public.public_snapshot_pages(store_code, slug, listing_id, title, description, price_minor, currency, page)
  values (s, 't16-studio', l, 'n', '', '9900', 'IQD', '{}');
  base_pc := (public.store_picture_check(s)->>'unapproved')::int;
  base_ic := public.store_integrity_check(s);

  -- refused: not registered
  begin perform public.studio_restore(s, l, pid, 'قطاعة على خلفية بيضاء', array['aaaaaaaa-0000-4000-8000-000000000002.jpg'], 'kitchen', false, 't');
    raise exception 'unregistered picture was accepted';
  exception when raise_exception then if sqlerrm not like 'studio picture % is not registered' then raise; end if; end;
  insert into public.studio_pictures(id, source_photo, variant, process, side, sha256, sha256_360, approved_by)
  values (pid, 'aaaaaaaa-0000-4000-8000-000000000001.jpg', 'main', '{"model":"isnet-general-use"}', 900, repeat('a', 64), repeat('b', 64), 'session-16');
  -- refused: not in the bucket
  begin perform public.studio_restore(s, l, pid, 'قطاعة على خلفية بيضاء', array['aaaaaaaa-0000-4000-8000-000000000002.jpg'], 'kitchen', false, 't');
    raise exception 'picture outside the bucket was accepted';
  exception when raise_exception then if sqlerrm not like '%not in the product-media bucket' then raise; end if; end;
  insert into storage.objects(bucket_id, name) values ('product-media', 'studio/11111111-2222-4333-8444-555555555555.jpg'),
                                                     ('product-media', 'studio/360/11111111-2222-4333-8444-555555555555.jpg');
  -- refused: another section
  begin perform public.studio_restore(s, l, pid, 'قطاعة على خلفية بيضاء', array['aaaaaaaa-0000-4000-8000-000000000002.jpg'], 'home', false, 't');
    raise exception 'wrong section was accepted';
  exception when raise_exception then if sqlerrm not like 'section home is not the product''s%' then raise; end if; end;
  -- refused: a two-piece bundle whose picture nobody counted
  update public.brain_listings set extras = jsonb_set(extras, '{bundle,0,quantity}', '2') where listing_id = l;
  begin perform public.studio_restore(s, l, pid, 'قطاعة على خلفية بيضاء', array['aaaaaaaa-0000-4000-8000-000000000002.jpg'], 'kitchen', false, 't');
    raise exception 'uncounted bundle was accepted';
  exception when raise_exception then if sqlerrm not like 'a bundle of 2 pieces%' then raise; end if; end;

  ok := public.studio_restore(s, l, pid, 'قطاعة على خلفية بيضاء', array['aaaaaaaa-0000-4000-8000-000000000002.jpg', 'aaaaaaaa-0000-4000-8000-000000000001.jpg'], 'kitchen', true, 'session-16');
  assert ok, 'restored';
  select media into m from public.brain_listings where listing_id = l;
  assert m->0->>'id' = pid and m->1->>'id' = 'aaaaaaaa-0000-4000-8000-000000000002.jpg' and m->1->>'alt' = 'scene' and jsonb_array_length(m) = 3, 'studio first, gallery kept in the session''s order: ' || m::text;
  assert (select paused is null and extras->>'main_picture_ok' = pid and extras->>'bundle_picture_ok' = pid and (extras->'pictures_pinned')::boolean
            and extras->'main_picture_studio'->>'source_photo' = 'aaaaaaaa-0000-4000-8000-000000000001.jpg' and extras->'main_picture_studio'->'was_hidden'->>'kind' = 'main_picture'
            from public.brain_listings where listing_id = l), 'approvals and the record are written, product shown';
  pc := public.store_picture_check(s); ic := public.store_integrity_check(s);
  assert (pc->>'unapproved')::int = base_pc, 'picture check counts it approved: ' || pc::text;
  assert (ic->>'galleries_unreviewed')::int = (base_ic->>'galleries_unreviewed')::int and (ic->>'sections_unreviewed')::int = (base_ic->>'sections_unreviewed')::int, 'integrity check counts it reviewed: ' || ic::text;
  -- a shown product is never touched again by a restore
  assert not public.studio_restore(s, l, pid, 'قطاعة على خلفية بيضاء', array[]::text[], 'kitchen', true, 'session-16'), 'a shown product is left alone';
  -- the first picture changed later: caught
  update public.brain_listings set media = '[{"id":"aaaaaaaa-0000-4000-8000-000000000002.jpg"}]' || media where listing_id = l;
  assert (public.store_picture_check(s)->>'unapproved')::int = base_pc + 1, 'a changed first picture is caught again';
  -- a frame of the supplier's own video is a source (owner decision 3, 15 Dec 2026); anything else is not
  insert into public.studio_pictures(id, source_photo, variant, process, side, sha256, sha256_360, approved_by)
  values ('studio-' || gen_random_uuid() || '.jpg', 'aaaaaaaa-0000-4000-8000-000000000003.mp4#f262', 'main', '{"model":"isnet-general-use"}', 720, repeat('a', 64), repeat('b', 64), 'session-16');
  begin
    insert into public.studio_pictures(id, source_photo, variant, process, side, sha256, sha256_360, approved_by)
    values ('studio-' || gen_random_uuid() || '.jpg', 'https://example.com/photo.jpg', 'main', '{}', 720, repeat('a', 64), repeat('b', 64), 'session-16');
    raise exception 'a photo from elsewhere was accepted';
  exception when check_violation then null;
  end;
end $$;
rollback;
