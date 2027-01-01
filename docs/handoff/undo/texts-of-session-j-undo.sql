-- Undo of 20270129130000_texts_of_session_j.sql: every page, its pictures and its source page as they were; the kept copies stay.
do $$ declare r jsonb := public.page_copy_back('texts-j', true); begin if jsonb_array_length(r->'left_out') > 0 then raise exception 'not all came back: %', r; end if; end $$;
