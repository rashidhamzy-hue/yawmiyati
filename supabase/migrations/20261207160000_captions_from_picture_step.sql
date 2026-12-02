-- 2 Dec 2026: photo captions (alt text) on product pages were written by the page writer, which never sees the photos,
-- and matched to photos by position, so captions described other photos (a closed tea case captioned "800 ml kettle and
-- folding stove"; a slicer body captioned "the three blades"). From now on a photo's caption is the one the picture
-- step wrote while LOOKING at that exact photo (content.pictures.verdicts[].alt, matched by photo id), else the title.
do $$
declare
  d text;
  old_expr constant text := 'a.content->''image_alt''->>((m.n - 1)::int)';
  new_expr constant text := '(select v->>''alt'' from jsonb_array_elements(case when jsonb_typeof(a.content->''pictures''->''verdicts'') = ''array'' then a.content->''pictures''->''verdicts'' else ''[]''::jsonb end) v where v->>''id'' = m.id limit 1)';
begin
  d := pg_get_functiondef('public.brain_publish_approved_core(text,uuid)'::regprocedure);
  if position(new_expr in d) > 0 then return; end if;
  if (length(d) - length(replace(d, old_expr, ''))) / length(old_expr) <> 1 then
    raise exception 'brain_publish_approved_core: caption expression not found exactly once';
  end if;
  execute replace(d, old_expr, new_expr);
end $$;
