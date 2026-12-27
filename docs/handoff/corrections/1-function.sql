-- Corrections of live pages that do not match their photos (prepared 27 Dec 2026, docs/handoff/CORRECTIONS-2026-12-27.md). NOT a migration yet: from
-- 29 December, after the egress reset, copy it into supabase/migrations/ with a new timestamp, merge, apply it with Staging SQL, then the lists the same way.
-- Test: docs/page-corrections-test.sql (rolls back).
--   p_items [{listing_id, product_id, was_page, was_build, was_main, was_pictures?: [ids], content?, pictures?: [{id, alt}, 1 to 12], alt?, figures?: [numbers]}]
-- content holds only the changed parts of the page; it goes through brain_revise_page_core. pictures is the whole new gallery, the main picture first.
-- was_pictures (second session, products with several pictures): every picture shown when the session read it, in order. A picture already shown may stay as it is.
-- A product is left out, never forced: a page, a build or a main picture that changed since the session read it, a product off sale, a photo that is not
-- Taager's for this product, a cleaned picture that is not in our bucket, a page the publish rules refuse. Price, offers, stock, state and address stay.
-- Every product stands alone: one that fails is undone and named, the others go on. Running it again changes nothing.
create or replace function public.brain_apply_corrections(p_store text, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i jsonb; p jsonb; b public.brain_listings%rowtype; n public.brain_listings%rowtype; c jsonb; v_images text; v_videos text; v_build jsonb; v_status text; v_stock jsonb;
  v_why text; v_stored boolean; v_extras jsonb; v_media jsonb; v_done integer := 0; v_pages integer := 0; v_pics integer := 0; v_same integer := 0; v_left jsonb := '[]'::jsonb;
  k_free constant text[] := array['page', 'media', 'extras', 'updated_at', 'page_changed_at'];
begin
  if now() < timestamptz '2026-12-29 00:00+00' and coalesce(current_setting('yawmiyati.corrections_test', true), '') <> 'on' then raise exception 'not_before_29_december' using errcode = '55000'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'invalid_items' using errcode = '22023'; end if;
  for i in select * from jsonb_array_elements(p_items) loop
    b := null; v_why := null; v_images := null; v_videos := null; v_build := null; c := i->'content';
    select * into b from public.brain_listings l where l.store_code = p_store and l.listing_id = (i->>'listing_id')::uuid and l.taager_product_id = (i->>'product_id')::bigint for update;
    if b.listing_id is null then v_left := v_left || jsonb_build_object('product_id', i->'product_id', 'reason', 'not_on_the_store'); continue; end if;
    -- Already corrected: every changed part and the pictures are as this item wants them.
    if (c is null or (
          (select coalesce(bool_and(b.page->x.key is not distinct from x.value), true) from jsonb_each(c) x where x.key not in ('seo', 'set_pieces'))
          and (not c ? 'seo' or (b.page->'seo'->>'title' = c->'seo'->>'title' and b.page->'seo'->>'description' = c->'seo'->>'meta_description'))
          and md5(b.page::text) <> i->>'was_page'))
       and (not i ? 'pictures' or b.media = i->'pictures')
       and (not i ? 'alt' or i ? 'pictures' or b.media->0->>'alt' = i->>'alt') then v_same := v_same + 1; continue; end if;
    select a.content into v_build from public.brain_product_analysis a
     where (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, p_store, b.taager_product_id, b.taager_variant_id);
    select t.detail->'variant'->>'images', t.detail->'variant'->>'videos' into v_images, v_videos from public.taager_catalog t where (t.market, t.sku) = (p_store, b.sku);
    v_why := case
      when b.paused->>'kind' = 'retired' then 'off_sale'
      when md5(b.page::text) is distinct from i->>'was_page' then 'page_changed'
      when c is not null and md5(v_build::text) is distinct from i->>'was_build' then 'build_changed'
      when b.media->0->>'id' is distinct from i->>'was_main' then 'main_picture_changed'
      when i ? 'was_pictures' and i->'was_pictures' is distinct from (select jsonb_agg(m->>'id' order by o) from jsonb_array_elements(b.media) with ordinality x(m, o)) then 'pictures_changed'
      when c is not null and (jsonb_typeof(c) <> 'object' or c = '{}'::jsonb or c ?| array['issues', 'category']) then 'invalid_content'
      when i ? 'pictures' and (jsonb_typeof(i->'pictures') <> 'array' or jsonb_array_length(i->'pictures') not between 1 and 12) then 'one_to_twelve_pictures'
      when i ? 'pictures' and (select count(distinct m->>'id') from jsonb_array_elements(i->'pictures') m) <> jsonb_array_length(i->'pictures') then 'repeated_picture'
      when i ? 'pictures' and exists (select 1 from jsonb_array_elements(i->'pictures') m where length(btrim(coalesce(m->>'alt', ''))) < 5) then 'no_description'
    end;
    if v_why is null and i ? 'pictures' then
      for p in select * from jsonb_array_elements(i->'pictures') loop
        continue when exists (select 1 from jsonb_array_elements(b.media) m where m->>'id' = p->>'id');
        if p->>'id' ~ '^studio-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$' then
          execute 'select count(*) = 2 from storage.objects where bucket_id = ''product-media'' and name in ($1, $2)' into v_stored
            using 'studio/' || substr(p->>'id', 8), 'studio/360/' || substr(p->>'id', 8);
          if not v_stored then v_why := 'cleaned_picture_not_stored'; end if;
        elsif coalesce(p->>'id', '') !~ '^[0-9a-fA-F-]{36}\.[A-Za-z]{3,4}$' or position(p->>'id' in coalesce(v_images, '')) = 0 then v_why := 'not_taagers_photo';
        end if;
      end loop;
    end if;
    if v_why is not null then v_left := v_left || jsonb_build_object('product_id', i->'product_id', 'reason', v_why); continue; end if;
    begin
      select status into v_status from public.country_listings where store_code = p_store and id = b.listing_id;
      select to_jsonb(v) into v_stock from public.listing_variants v where v.store_code = p_store and v.id = b.variant_id;
      if c is not null then
        -- The page shown today goes on top of the build's page, so a later edit of the live page is never lost.
        p := public.brain_revise_page_core(p_store, b.listing_id, v_build || (b.page - 'seo') || jsonb_build_object('seo', coalesce(v_build->'seo', '{}'::jsonb)
               || jsonb_strip_nulls(jsonb_build_object('title', b.page->'seo'->'title', 'meta_description', b.page->'seo'->'description'))) || c || '{"issues": [], "language_notes": []}'::jsonb);
        if coalesce((p->>'updated')::integer, 0) <> 1 then raise exception '%', coalesce(p->'skipped'->0->>'reason', 'not_republished'); end if;
        -- The republish marks the product as in stock and shown and rebuilds its extras; only the page may change.
        update public.country_listings set status = v_status where store_code = p_store and id = b.listing_id and status is distinct from v_status;
        update public.listing_variants set stock_state = r.stock_state, stock_checked_at = r.stock_checked_at from jsonb_populate_record(null::public.listing_variants, v_stock) r
         where public.listing_variants.store_code = p_store and public.listing_variants.id = b.variant_id;
      end if;
      select * into n from public.brain_listings l where l.store_code = p_store and l.listing_id = b.listing_id;
      v_extras := coalesce(b.extras, '{}'::jsonb) || case when c ? 'set_pieces' then jsonb_build_object('bundle', n.extras->'bundle') else '{}'::jsonb end;
      if i ? 'figures' then v_extras := v_extras || jsonb_build_object('figures_ok', (select jsonb_agg(distinct f) from jsonb_array_elements((case when jsonb_typeof(b.extras->'figures_ok') = 'array' then b.extras->'figures_ok' else '[]'::jsonb end) || (i->'figures')) f)); end if;
      v_media := b.media;
      if i ? 'pictures' then
        v_media := i->'pictures';
        v_extras := v_extras || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', v_media->0->'id', 'gallery_ok', (select jsonb_agg(m->>'id' order by o) from jsonb_array_elements(v_media) with ordinality x(m, o)));
        if v_extras ? 'bundle_picture_ok' then v_extras := v_extras || jsonb_build_object('bundle_picture_ok', v_media->0->'id'); end if;
      elsif i ? 'alt' then v_media := jsonb_set(b.media, '{0,alt}', i->'alt'); end if;
      update public.brain_listings l set media = v_media, extras = v_extras, published_by = b.published_by, updated_at = now() where l.store_code = p_store and l.listing_id = b.listing_id returning * into n;
      if exists (select 1 from jsonb_each(b.page) x where not coalesce(c ? x.key, false) and n.page->x.key is distinct from x.value) then raise exception 'another_page_part_changed'; end if;
      if (to_jsonb(b) - k_free) is distinct from (to_jsonb(n) - k_free) or (v_stock - 'updated_at') is distinct from (select to_jsonb(v) - 'updated_at' from public.listing_variants v where v.store_code = p_store and v.id = b.variant_id) then
        raise exception 'something_else_changed'; end if;
      v_done := v_done + 1; v_pages := v_pages + (c is not null)::integer; v_pics := v_pics + (i ? 'pictures')::integer;
    exception when others then v_left := v_left || jsonb_build_object('product_id', i->'product_id', 'reason', left(sqlerrm, 200));
    end;
  end loop;
  return jsonb_build_object('store', p_store, 'products', v_done, 'pages', v_pages, 'new_main_pictures', v_pics, 'already_done', v_same, 'left_out', v_left);
end $$;
revoke all on function public.brain_apply_corrections(text, jsonb) from public, anon, authenticated;
grant execute on function public.brain_apply_corrections(text, jsonb) to service_role;
