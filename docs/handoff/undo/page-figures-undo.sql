-- Undo of 20270112130000_page_figures.sql (30 Dec 2026): every page, picture and approval as it was before.
-- WARNING: the old pages state things Taager no longer says (among them a load of 150 kg for a chair and 50 kg for a child's car). Use it only if the new pages are wrong.
do $$ declare r jsonb; begin
  if exists (select 1 from public.page_copies where copied_for = 'page-figures-31') then
    r := public.page_copy_back('page-figures-31'); raise notice '%', r;
    if jsonb_array_length(r->'left_out') > 0 then raise exception 'not put back: %', r; end if;
  end if;
end $$;
drop function if exists public.page_copy_back(text, boolean);
drop function if exists public.page_copy_keep(text, uuid[]);
drop table if exists public.page_copies;
