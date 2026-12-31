-- Takes 20270128110000_tent_17607.sql back: the page and the pictures as they were. They say 430 x 305 cm for 6 to 8 people, which Taager no longer says.
do $$ declare r jsonb; begin
  r := public.page_copy_back('tent-17607'); raise notice '%', r;
  if jsonb_array_length(coalesce(r->'left_out', '[]')) > 0 then raise exception 'not put back: %', r; end if;
  delete from public.page_copies where copied_for = 'tent-17607';
end $$;
