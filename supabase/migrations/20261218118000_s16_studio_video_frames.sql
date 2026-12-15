-- Session 16 (15 Dec 2026, owner decision 3): a product whose supplier photos all fail the main-picture standard may get
-- its studio picture from a frame of Taager's own product video (media.taager.com/<uuid>.mp4). The source of such a
-- picture is written "<uuid>.mp4#f<n>": frame n (from 0) of that video, which scripts/picture-studio.py decodes again,
-- exactly, when the workflow "Studio pictures upload" re-makes the picture. Photos from other shops are never used.
alter table public.studio_pictures drop constraint if exists studio_pictures_source_photo_check;
alter table public.studio_pictures add constraint studio_pictures_source_photo_check
  check (source_photo ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpe?g|png|webp)$'
      or source_photo ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.mp4#f[0-9]{1,6}$');
