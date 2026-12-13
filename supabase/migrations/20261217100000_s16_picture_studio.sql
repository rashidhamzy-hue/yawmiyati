-- Session 16 (13 Dec 2026): the picture studio. A product hidden because no supplier photo met the main-picture
-- standard (docs/DESIGN-SYSTEM.md) can come back with a studio picture: the supplier's own photo of the product, cut
-- out locally (scripts/picture-studio.py, rembg ISNet on the CPU) and centred on pure white. Nothing is drawn or
-- generated. The files live in our own public Storage bucket "product-media" (studio/<uuid>.jpg, studio/360/<uuid>.jpg),
-- uploaded by the workflow "Studio pictures upload" after a session looked at each one at full size beside the original.
--
-- studio_pictures: one row per approved studio picture (its source photo, how it was made, its checksums).
-- studio_restore(): puts an approved studio picture first, keeps the gallery the session looked at after it, records the
-- approvals the nightly checks read (main_picture_ok, gallery_ok, bundle_picture_ok, section_ok) and shows the product.
-- It refuses a picture that is not registered or not in the bucket, a section that is not the product's, and a bundle
-- picture nobody counted.

create table if not exists public.studio_pictures (
  id text primary key check (id ~ '^studio-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'),
  source_photo text not null check (source_photo ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpe?g|png|webp)$'),
  variant text not null check (variant in ('all', 'main')),
  process jsonb not null,
  side integer not null check (side >= 500),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  sha256_360 text not null check (sha256_360 ~ '^[0-9a-f]{64}$'),
  approved_by text not null,
  approved_at timestamptz not null default now(),
  note text
);
alter table public.studio_pictures enable row level security;
revoke all on public.studio_pictures from anon, authenticated;
comment on table public.studio_pictures is 'Session 16: approved studio main pictures (supplier photo cut out on white), files in Storage bucket product-media/studio/.';

create or replace function public.studio_restore(p_store text, p_listing uuid, p_picture text, p_alt text, p_gallery text[],
                                                 p_section text, p_bundle_counted boolean, p_session text)
returns boolean
language plpgsql
security definer
set search_path to ''
as $function$
declare
  s public.studio_pictures;
  b public.brain_listings;
  pieces integer;
  kept jsonb;
begin
  select * into s from public.studio_pictures where id = p_picture;
  if not found then raise exception 'studio picture % is not registered', p_picture; end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'product-media' and o.name = 'studio/' || substring(p_picture from 8))
     or not exists (select 1 from storage.objects o where o.bucket_id = 'product-media' and o.name = 'studio/360/' || substring(p_picture from 8)) then
    raise exception 'studio picture % is not in the product-media bucket', p_picture;
  end if;
  select * into b from public.brain_listings where store_code = p_store and listing_id = p_listing for update;
  if not found then raise exception 'no listing % in %', p_listing, p_store; end if;
  if coalesce(b.paused->>'kind', '') <> 'main_picture' then return false; end if;  -- only a product hidden for its picture
  if p_section is distinct from b.category then raise exception 'section % is not the product''s (%): %', p_section, b.category, p_listing; end if;
  if coalesce(length(trim(p_alt)), 0) < 8 then raise exception 'an Arabic description of the picture is required: %', p_listing; end if;
  pieces := coalesce((select sum(case when (e->>'quantity') ~ '^[0-9]+$' then (e->>'quantity')::int else 1 end)
                        from jsonb_array_elements(case when jsonb_typeof(b.extras->'bundle') = 'array' then b.extras->'bundle' else '[]'::jsonb end) e), 0);
  if pieces >= 2 and not coalesce(p_bundle_counted, false) then
    raise exception 'a bundle of % pieces needs a picture that shows every piece: %', pieces, p_listing;
  end if;
  -- The gallery after it: the supplier photos the session looked at, in its order, with their existing descriptions.
  kept := coalesce((select jsonb_agg(coalesce((select m from jsonb_array_elements(b.media) m where m->>'id' = g.id limit 1), jsonb_build_object('id', g.id)) order by g.n)
                      from unnest(coalesce(p_gallery, '{}'::text[])) with ordinality as g(id, n)
                     where g.id <> p_picture), '[]'::jsonb);
  update public.brain_listings
     set media = jsonb_build_array(jsonb_build_object('id', p_picture, 'alt', p_alt)) || kept,
         extras = coalesce(extras, '{}'::jsonb)
                  || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', p_picture, 'section_ok', p_section,
                       'gallery_ok', jsonb_build_array(p_picture) || (select coalesce(jsonb_agg(m->>'id'), '[]'::jsonb) from jsonb_array_elements(kept) m),
                       'main_picture_studio', jsonb_build_object('id', p_picture, 'source_photo', s.source_photo, 'variant', s.variant,
                          'process', s.process, 'session', p_session, 'at', now(), 'was_hidden', paused))
                  || case when pieces >= 2 then jsonb_build_object('bundle_picture_ok', p_picture) else '{}'::jsonb end,
         paused = null, updated_at = now()
   where store_code = p_store and listing_id = p_listing;
  return true;
end
$function$;
revoke all on function public.studio_restore(text, uuid, text, text, text[], text, boolean, text) from public, anon, authenticated;
