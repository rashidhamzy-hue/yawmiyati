-- The main pictures (prepared 27 Dec 2026, docs/handoff/MAIN-PICTURES-2026-12-27.md). NOT a migration yet: from 29 December, after the egress reset and AFTER the two
-- correction lists, BEFORE the extra pictures (pictures-gallery): copy it into supabase/migrations/ with a new timestamp, merge, apply it with Staging SQL, then the lists.
-- Test: docs/main-pictures-test.sql (rolls back).
--   p_items [{listing_id, product_id, was_title, was_pictures: [ids], was_page?, pictures?: [{id, alt}, 1 to 12], alt?, last?: true}]
-- pictures is the whole new gallery, the new main picture first (extra pictures that waited for the product are already in it). alt is a new description of today's
-- main picture. last: no honest picture exists, or only a weak one (then together with
-- pictures); not in ads, not on the home page, last in lists.
-- was_pictures and was_title are what the product shows after the correction lists; was_page (md5) is given only when no list touches its text.
-- A product that changed in the meantime is left out and named, never forced. Price, offers, stock, state, address and text stay. Running it again changes nothing, also
-- after the extra pictures were added.
create or replace function public.brain_set_main_pictures(p_store text, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i jsonb; p jsonb; b public.brain_listings%rowtype; n public.brain_listings%rowtype; v_images text; v_why text; v_stored boolean; v_extras jsonb; v_ok text;
  v_new integer := 0; v_alt integer := 0; v_last integer := 0; v_same integer := 0; v_left jsonb := '[]'::jsonb;
begin
  if now() < timestamptz '2026-12-29 00:00+00' and coalesce(current_setting('yawmiyati.main_pictures_test', true), '') <> 'on' then raise exception 'not_before_29_december' using errcode = '55000'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'invalid_items' using errcode = '22023'; end if;
  for i in select * from jsonb_array_elements(p_items) loop
    b := null; v_why := null; v_images := null; v_ok := null;
    select * into b from public.brain_listings l where l.store_code = p_store and l.listing_id = (i->>'listing_id')::uuid and l.taager_product_id = (i->>'product_id')::bigint for update;
    if b.listing_id is null then v_left := v_left || jsonb_build_object('product_id', i->'product_id', 'reason', 'not_on_the_store'); continue; end if;
    select a.content->'pictures'->>'main_ok' into v_ok from public.brain_product_analysis a
     where (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, p_store, b.taager_product_id, b.taager_variant_id);
    v_why := case
      when not (i ? 'pictures' or i ? 'alt' or i ? 'last') or (i ? 'pictures' and i ? 'alt') then 'invalid_item'
      when b.paused->>'kind' = 'retired' then 'off_sale'
      when i ? 'pictures' and (jsonb_typeof(i->'pictures') <> 'array' or jsonb_array_length(i->'pictures') not between 1 and 12) then 'one_to_twelve_pictures'
      when i ? 'pictures' and (select count(distinct m->>'id') from jsonb_array_elements(i->'pictures') m) <> jsonb_array_length(i->'pictures') then 'repeated_picture'
      when i ? 'pictures' and exists (select 1 from jsonb_array_elements(i->'pictures') m where length(btrim(coalesce(m->>'alt', ''))) < 5) or i ? 'alt' and length(btrim(coalesce(i->>'alt', ''))) < 5 then 'no_description'
    end;
    -- Already done: the new gallery, or today's main picture with its new description and its place in the lists.
    if v_why is null and (case when i ? 'pictures' then b.media = i->'pictures' and (i ? 'last' or coalesce(v_ok, 'true') = 'true')
         else b.media->0->>'id' = i->'was_pictures'->>0 and (not i ? 'alt' or b.media->0->>'alt' = i->>'alt') end)
       and (not i ? 'last' or (b.not_featured and coalesce(v_ok, 'false') = 'false')) then
      v_same := v_same + 1; continue; end if;
    v_why := coalesce(v_why, case
      when b.page->>'title' is distinct from i->>'was_title' or (i ? 'was_page' and md5(b.page::text) is distinct from i->>'was_page') then 'page_changed'
      when i ? 'pictures' and i->'was_pictures' is distinct from (select jsonb_agg(m->>'id' order by o) from jsonb_array_elements(b.media) with ordinality x(m, o)) then 'pictures_changed'
      when b.media->0->>'id' is distinct from i->'was_pictures'->>0 then 'main_picture_changed' end);
    if v_why is null and i ? 'pictures' then
      select t.detail->'variant'->>'images' into v_images from public.taager_catalog t where (t.market, t.sku) = (p_store, b.sku);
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
      v_extras := coalesce(b.extras, '{}'::jsonb);
      if i ? 'pictures' then
        v_extras := v_extras || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', i->'pictures'->0->'id', 'gallery_ok', (select jsonb_agg(m->>'id' order by o) from jsonb_array_elements(i->'pictures') with ordinality x(m, o)));
        if v_extras ? 'bundle_picture_ok' then v_extras := v_extras || jsonb_build_object('bundle_picture_ok', i->'pictures'->0->'id'); end if;
      end if;
      update public.brain_listings l set media = case when i ? 'pictures' then i->'pictures' when i ? 'alt' then jsonb_set(b.media, '{0,alt}', i->'alt') else b.media end,
             extras = v_extras, not_featured = b.not_featured or i ? 'last', updated_at = now()
       where l.store_code = p_store and l.listing_id = b.listing_id returning * into n;
      -- The list order reads the build's own verdict on the main picture.
      if i ? 'last' or (i ? 'pictures' and v_ok = 'false') then
        update public.brain_product_analysis a set content = jsonb_set(jsonb_set(a.content, '{pictures}', coalesce(a.content->'pictures', '{}'::jsonb)), '{pictures,main_ok}', to_jsonb(not i ? 'last'))
         where (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, p_store, b.taager_product_id, b.taager_variant_id) and jsonb_typeof(a.content) = 'object';
      end if;
      if (to_jsonb(b) - array['media', 'extras', 'not_featured', 'updated_at', 'page_changed_at']) is distinct from (to_jsonb(n) - array['media', 'extras', 'not_featured', 'updated_at', 'page_changed_at']) then raise exception 'something_else_changed'; end if;
      v_new := v_new + (i ? 'pictures')::integer; v_alt := v_alt + (i ? 'alt')::integer; v_last := v_last + (i ? 'last')::integer;
    exception when others then v_left := v_left || jsonb_build_object('product_id', i->'product_id', 'reason', left(sqlerrm, 200));
    end;
  end loop;
  return jsonb_build_object('store', p_store, 'new_main_pictures', v_new, 'descriptions', v_alt, 'last_in_lists', v_last, 'already_done', v_same, 'left_out', v_left);
end $$;
revoke all on function public.brain_set_main_pictures(text, jsonb) from public, anon, authenticated;
grant execute on function public.brain_set_main_pictures(text, jsonb) to service_role;
