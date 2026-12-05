-- A "set" (طقم) on a product card means two or more real pieces (5 Dec 2026, owner walk-through).
-- Taager declares a curling brush "with gift box" as a two-item bundle, so the card said «طقم». Packaging (gift box,
-- gift bag, wrapping) is not a piece. A pack of three of one product stays a set (three pieces), as before.
create or replace function public.bundle_pieces(p_items jsonb)
returns integer language sql immutable set search_path to '' as $$
  select coalesce(sum(case when coalesce(i->>'quantity','') ~ '^[0-9]+$' then (i->>'quantity')::int else 1 end), 0)::int
  from jsonb_array_elements(case when jsonb_typeof(p_items) = 'array' then p_items else '[]'::jsonb end) i
  where coalesce(i->>'name', '') !~ '^\s*(صندوق|علبة|كيس|حقيبة|غلاف|تغليف)\s*(ال)?هد(ية|ايا)'
$$;
grant execute on function public.bundle_pieces(jsonb) to anon, authenticated, service_role;

-- The card's kind follows that count. The two catalogue functions are rewritten from their live definitions, so no
-- other line of them changes.
do $$
declare f regprocedure; d text;
  old_line constant text := $q$case when jsonb_array_length(coalesce(b.extras->'bundle','[]'::jsonb))>0 then 'bundle' end as kind$q$;
  new_line constant text := $q$case when public.bundle_pieces(b.extras->'bundle')>=2 then 'bundle' end as kind$q$;
begin
  foreach f in array array['public.public_catalog_live(text)'::regprocedure, 'public.public_catalog_live_page(text,integer,integer)'::regprocedure] loop
    d := pg_get_functiondef(f);
    if position(old_line in d) = 0 then raise exception 'bundle_pieces: kind line not found in %', f; end if;
    execute replace(d, old_line, new_line);
  end loop;
end $$;
