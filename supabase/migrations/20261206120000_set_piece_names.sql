-- 1 Dec 2026: a set's pieces were shown with Taager's own piece names, which are often English ("Magic Flying Ball Toy").
-- From now on the publish step takes each piece's name from the approved page (`content.set_pieces`, Arabic, written by
-- the brain and checked: see prompts.ts, set_pieces_missing / title_hides_set_piece). A piece without one is published
-- with no name (the store shows its picture and quantity only). The function body is otherwise unchanged; it is
-- rewritten in place from its own definition and the migration stops if the anchor is not found exactly once.
do $$
declare
  v_def text := pg_get_functiondef('public.brain_publish_approved_core(text, uuid)'::regprocedure);
  v_old constant text := $q$jsonb_build_object('name', left(c.name, 160), 'quantity', (i->>'quantity')::int,$q$;
  v_new constant text := $q$jsonb_build_object('name', (select left(btrim(sp->>'name'), 160) from jsonb_array_elements(case when jsonb_typeof(a.content->'set_pieces') = 'array' then a.content->'set_pieces' else '[]'::jsonb end) sp
                where sp->>'sku' = i->>'sku' and btrim(coalesce(sp->>'name', '')) <> '' and (sp->>'name') !~ '[A-Za-z]{4,}' limit 1),
              'sku', i->>'sku', 'quantity', (i->>'quantity')::int,$q$;
begin
  if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
    raise exception 'set_name_anchor_not_found_exactly_once';
  end if;
  execute replace(v_def, v_old, v_new);
end $$;

-- The 12 Saudi sets already on the store: drop the English piece names now (pictures and quantities stay). Their pages
-- are being rewritten with Arabic piece names and honest titles; approving those brings the names back.
update public.brain_listings b
   set extras = jsonb_set(b.extras, '{bundle}', (select jsonb_agg(case when (x->>'name') ~ '[A-Za-z]{4,}' then x - 'name' else x end order by n)
                                                    from jsonb_array_elements(b.extras->'bundle') with ordinality e(x, n)))
 where jsonb_typeof(b.extras->'bundle') = 'array' and jsonb_array_length(b.extras->'bundle') > 0
   and exists (select 1 from jsonb_array_elements(b.extras->'bundle') x where (x->>'name') ~ '[A-Za-z]{4,}');
