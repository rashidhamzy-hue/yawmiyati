-- Extra gallery pictures (prepared 26 Dec 2026, docs/handoff/PICTURES-2026-12-26.md). NOT a migration yet: from 29 December, after the egress reset,
-- copy it into supabase/migrations/ with a new timestamp, merge, apply it with Staging SQL, then the lists <store>.sql the same way, one store at a time.
-- Test: docs/gallery-add-test.sql (rolls back).
--   p_items [{listing_id, product_id, main, add:[{id, alt}, ...1 to 4]}]
-- The picture shown today stays first, with its approval. The new ones follow it and the whole gallery is recorded as looked at (extras.gallery_ok).
-- A product is left out, never forced: another main picture than the one the session saw, a gallery that changed since, a photo that is no longer
-- Taager's for this product, a cleaned picture that is not in our bucket. Running it again changes nothing.
create or replace function public.brain_add_gallery(p_store text, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i jsonb; b public.brain_listings%rowtype; v_images text; v_why text; v_new jsonb; v_done integer := 0; v_pics integer := 0; v_left jsonb := '[]'::jsonb; p jsonb; v_stored boolean;
begin
  if now() < timestamptz '2026-12-29 00:00+00' and coalesce(current_setting('yawmiyati.gallery_test', true), '') <> 'on' then raise exception 'not_before_29_december' using errcode = '55000'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'invalid_items' using errcode = '22023'; end if;
  for i in select * from jsonb_array_elements(p_items) loop
    b := null; v_why := null; v_images := null;
    select * into b from public.brain_listings l where l.store_code = p_store and l.listing_id = (i->>'listing_id')::uuid and l.taager_product_id = (i->>'product_id')::bigint for update;
    select coalesce(c.detail->'variant'->>'images', '') into v_images from public.taager_catalog c where (c.market, c.sku) = (p_store, b.sku);
    v_new := jsonb_build_array(b.media->0) || coalesce(i->'add', '[]'::jsonb);
    v_why := case
      when b.listing_id is null then 'not_on_the_store'
      when b.media->0->>'id' is distinct from i->>'main' then 'main_picture_changed'
      when jsonb_typeof(i->'add') is distinct from 'array' or jsonb_array_length(i->'add') not between 1 and 4 then 'one_to_four_pictures'
      when b.media = v_new then 'already_added'
      when jsonb_array_length(b.media) <> 1 then 'gallery_changed'
      when (select count(distinct m->>'id') from jsonb_array_elements(v_new) m) <> jsonb_array_length(v_new) then 'repeated_picture'
      when exists (select 1 from jsonb_array_elements(i->'add') m where length(btrim(coalesce(m->>'alt', ''))) < 5) then 'no_description'
    end;
    if v_why is null then
      for p in select * from jsonb_array_elements(i->'add') loop
        if p->>'id' ~ '^studio-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$' then
          execute 'select count(*) = 2 from storage.objects where bucket_id = ''product-media'' and name in ($1, $2)' into v_stored
            using 'studio/' || substr(p->>'id', 8), 'studio/360/' || substr(p->>'id', 8);
          if not v_stored then v_why := 'cleaned_picture_not_stored'; end if;
        elsif coalesce(p->>'id', '') !~ '^[0-9a-fA-F-]{36}\.[A-Za-z]{3,4}$' or position(p->>'id' in coalesce(v_images, '')) = 0 then v_why := 'not_taagers_photo';
        end if;
      end loop;
    end if;
    if v_why is not null then v_left := v_left || jsonb_build_object('product_id', i->'product_id', 'reason', v_why); continue; end if;
    update public.brain_listings l
       set media = v_new, updated_at = now(),
           extras = coalesce(l.extras, '{}'::jsonb) || jsonb_build_object('pictures_pinned', true, 'gallery_ok', (select jsonb_agg(m->>'id' order by n) from jsonb_array_elements(v_new) with ordinality x(m, n)))
     where l.store_code = p_store and l.listing_id = b.listing_id;
    v_done := v_done + 1; v_pics := v_pics + jsonb_array_length(i->'add');
  end loop;
  return jsonb_build_object('store', p_store, 'products', v_done, 'pictures', v_pics, 'left_out', v_left);
end $$;
revoke all on function public.brain_add_gallery(text, jsonb) from public, anon, authenticated;
grant execute on function public.brain_add_gallery(text, jsonb) to service_role;
