-- 2 Dec 2026: the shopper review's findings go back to the page writer (runner.ts reviseFromReviews).
-- 1. Publishing a build's page again (same build) keeps the price and the photos the product has on the store: before,
--    it reset the price to the build's first decision (undoing repricing) and the photos to Taager's order (undoing the
--    picture check). A newer build still brings its own price and photos.
-- 2. brain_revise_page_core replaces ONE live page with a rewritten, checker-clean page of the same build, through the
--    same publish rules (no page with checker issues, no price under cost, ...). Server only.
do $$
declare
  d text;
  procedure_name constant regprocedure := 'public.brain_publish_approved_core(text,uuid)'::regprocedure;
  a1 constant text := 'x.owner_decision = ''approved''
           order by';
  b1 constant text := 'x.owner_decision = ''approved''
             and (coalesce(current_setting(''yawmiyati.publish_only'', true), '''') = ''''
                  or (x.product_id::text || '':'' || x.variation_id::text) = current_setting(''yawmiyati.publish_only'', true))
           order by';
  a2 constant text := 'update public.listing_variants set price_minor = v_price, stock_state';
  b2 constant text := 'update public.listing_variants set price_minor = case when b.run_id = p_run then b.price_minor else v_price end, stock_state';
  a3 constant text := 'update public.brain_listings set run_id = p_run, price_minor = v_price, category = v_category, page = v_page, media = v_media,';
  b3 constant text := 'update public.brain_listings set run_id = p_run, price_minor = case when b.run_id = p_run then b.price_minor else v_price end, category = v_category, page = v_page,
        media = case when b.run_id = p_run and jsonb_typeof(b.media) = ''array'' and jsonb_array_length(b.media) > 0 then b.media else v_media end,';
  pair text[];
begin
  d := pg_get_functiondef(procedure_name);
  if position('yawmiyati.publish_only' in d) > 0 then return; end if;
  foreach pair slice 1 in array array[[a1, b1], [a2, b2], [a3, b3]] loop
    if (length(d) - length(replace(d, pair[1], ''))) / length(pair[1]) <> 1 then
      raise exception 'brain_publish_approved_core: anchor not found exactly once: %', left(pair[1], 60);
    end if;
    d := replace(d, pair[1], pair[2]);
  end loop;
  execute d;
end $$;

create or replace function public.brain_revise_page_core(p_store text, p_listing uuid, p_content jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare b public.brain_listings%rowtype; r jsonb;
begin
  if jsonb_typeof(p_content) <> 'object' then raise exception 'content must be an object' using errcode = '22023'; end if;
  if jsonb_typeof(p_content->'issues') = 'array' and jsonb_array_length(p_content->'issues') > 0 then raise exception 'page_has_checker_issues' using errcode = '22023'; end if;
  select * into b from public.brain_listings where store_code = p_store and listing_id = p_listing for update;
  if b.listing_id is null then raise exception 'unknown_listing' using errcode = '22023'; end if;
  update public.brain_product_analysis a set content = p_content, updated_at = now()
   where (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, p_store, b.taager_product_id, b.taager_variant_id)
     and a.owner_decision = 'approved';
  if not found then return jsonb_build_object('updated', 0, 'skipped', jsonb_build_array(jsonb_build_object('reason', 'page_not_approved'))); end if;
  perform set_config('yawmiyati.claude_publish', p_store, true);
  perform set_config('yawmiyati.publish_only', b.taager_product_id::text || ':' || b.taager_variant_id::text, true);
  r := public.brain_publish_approved_core(p_store, b.run_id);
  perform set_config('yawmiyati.publish_only', '', true);
  perform set_config('yawmiyati.claude_publish', '', true);
  -- All or nothing: a page the publish rules refuse leaves the store and the build's page exactly as they were.
  if coalesce((r->>'updated')::int, 0) <> 1 then raise exception 'not_republished: %', coalesce(r->>'skipped', r::text) using errcode = '22023'; end if;
  return r;
end $$;
revoke all on function public.brain_revise_page_core(text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.brain_revise_page_core(text, uuid, jsonb) to service_role;
