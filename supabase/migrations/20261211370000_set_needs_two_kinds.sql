-- A «طقم» (set) is two or more DIFFERENT pieces (5 Dec 2026, desktop walk-through). Three bottles of one hair-dye
-- shampoo carried the «طقم» chip; the title already says "3 عبوات", and a set of one thing reads as a mistake.
-- Packaging is still not a piece (bundle_pieces). The card is a set only with 2+ distinct real pieces.
create or replace function public.bundle_kinds(p_items jsonb)
returns integer language sql immutable set search_path to '' as $$
  select count(distinct lower(btrim(coalesce(i->>'name', i->>'sku', i->>'listing_id', ''))))::int
  from jsonb_array_elements(case when jsonb_typeof(p_items) = 'array' then p_items else '[]'::jsonb end) i
  where coalesce(i->>'name', '') !~ '^\s*(صندوق|علبة|كيس|حقيبة|غلاف|تغليف)\s*(ال)?هد(ية|ايا)'
    and btrim(coalesce(i->>'name', i->>'sku', i->>'listing_id', '')) <> ''
$$;
grant execute on function public.bundle_kinds(jsonb) to anon, authenticated, service_role;

do $$
declare f regprocedure; d text;
  old_line constant text := $q$case when public.bundle_pieces(b.extras->'bundle')>=2 then 'bundle' end as kind$q$;
  new_line constant text := $q$case when public.bundle_kinds(b.extras->'bundle')>=2 then 'bundle' end as kind$q$;
begin
  foreach f in array array['public.public_catalog_live(text)'::regprocedure, 'public.public_catalog_live_page(text,integer,integer)'::regprocedure] loop
    d := pg_get_functiondef(f);
    if position(old_line in d) = 0 then raise exception 'bundle_kinds: kind line not found in %', f; end if;
    execute replace(d, old_line, new_line);
  end loop;
end $$;
