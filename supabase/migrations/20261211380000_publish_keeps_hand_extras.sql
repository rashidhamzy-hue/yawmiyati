-- 6 Dec 2026: publishing a page again rebuilt brain_listings.extras from scratch, so what was set by hand on a live
-- product was lost on the next automatic rewrite: the pinned photo order (extras.pictures_pinned, PR #389) and the
-- facts the writer must keep (extras.page_facts, PR #396). The photo order itself survived (media is kept on the same
-- build), but without its pin the picture check could sort it again, and without its facts the writer dropped them.
-- A republish now keeps those two keys.
do $$
declare f regprocedure := 'public.brain_publish_approved_core(text,uuid)'::regprocedure; d text;
  old_line constant text := 'else v_media end, extras = v_extras,';
  new_line constant text := 'else v_media end, extras = v_extras || jsonb_strip_nulls(jsonb_build_object(''page_facts'', b.extras->''page_facts'', ''pictures_pinned'', b.extras->''pictures_pinned'')),';
begin
  d := pg_get_functiondef(f);
  if position(new_line in d) > 0 then return; end if;
  if (length(d) - length(replace(d, old_line, ''))) / length(old_line) <> 1 then raise exception 'publish_keeps_hand_extras: anchor not found once'; end if;
  execute replace(d, old_line, new_line);
end $$;
