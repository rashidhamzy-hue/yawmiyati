-- Undo of 20270206100000_page_facts_six.sql: the three pages as they were, the three questions gone. WARNING: the old page of 15919 states a power Taager contradicts itself on.
do $$ declare r jsonb; begin
  r := public.page_copy_back('page-facts-six'); raise notice '%', r;
  if jsonb_array_length(r->'left_out') > 0 then raise exception 'not put back: %', r; end if;
  delete from public.page_copies where copied_for = 'page-facts-six'; delete from public.page_questions where question ~ '^(15919|22593|19571):';
end $$;
