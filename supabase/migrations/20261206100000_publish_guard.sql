-- Owner-page fault 4b (30 Nov 2026), the part still open: the publish action itself must refuse
--   (1) a page from a build older than the current language and money rules (#231/#232, 29 Nov 2026 12:00 UTC), and
--   (2) an older page for a product that is already on the store from a NEWER build.
-- owner_home() already stopped counting such pages as "approved but not on the store" (20261205100000); without this
-- guard, any path that publishes a build (Approve all on an old card, a retry) could still put an old page in the old
-- wording and old prices back over the newer one. Both become skip reasons the owner page already shows.
-- The function body is otherwise unchanged; it is rewritten in place from its own definition and the migration stops if
-- the anchor is not found exactly once.
do $$
declare
  v_def text := pg_get_functiondef('public.brain_publish_approved_core(text, uuid)'::regprocedure);
  v_old constant text := $q$    v_reason := case
      when t.sku is null then 'not_in_taager_catalogue'$q$;
  v_new constant text := $q$    v_reason := case
      when (select r.created_at from public.brain_runs r where r.id = p_run) < timestamptz '2026-11-29 12:00+00' then 'build_before_current_rules'
      when t.sku is not null and exists (
             select 1 from public.brain_listings bl join public.brain_runs nr on nr.id = bl.run_id
              where bl.store_code = p_store and bl.sku = t.sku and bl.run_id <> p_run
                and nr.created_at > (select r.created_at from public.brain_runs r where r.id = p_run)) then 'newer_page_on_store'
      when t.sku is null then 'not_in_taager_catalogue'$q$;
begin
  if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
    raise exception 'publish_reason_anchor_not_found_exactly_once';
  end if;
  execute replace(v_def, v_old, v_new);
end $$;
