-- 1 Dec 2026: products whose pictures all fail the picture rule (no photo shows the whole product, sharp, in one shot;
-- `content.pictures.main_ok = false`) come after every other product in the store's order ("اختيارات يومياتي", home
-- shelves), so the first products a visitor sees have good photos. They stay on the store and in search; the store
-- check lists them for a better photo or retirement. The function body is otherwise unchanged; it is rewritten in place
-- from its own definition and the migration stops if the anchor is not found exactly once.
do $$
declare
  v_def text := pg_get_functiondef('public.public_catalog_live(text)'::regprocedure);
  v_old constant text := $q$(row_number() over (order by (a.score is null),a.score*$q$;
  v_new constant text := $q$(row_number() over (order by (coalesce(a.content->'pictures'->>'main_ok','true')='false'),(a.score is null),a.score*$q$;
begin
  if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
    raise exception 'catalog_rank_anchor_not_found_exactly_once';
  end if;
  execute replace(v_def, v_old, v_new);
end $$;
