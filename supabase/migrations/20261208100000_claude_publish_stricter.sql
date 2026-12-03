-- 3 Dec 2026 (Claude), before the big catalogue build: brain_claude_publish publishes only pages with nothing for
-- anyone to look at. Besides "no checker issue" and "a lead photo that passed" (20261207130000), now also: the page was
-- written (no error, a title), the product has a price, the picture step did not ask for a look, and the price step did
-- not ask for one (decision.needs_owner_review). Everything else stays in the owner queue.
create or replace function public.brain_claude_publish(p_store text, p_run uuid, p_product_ids bigint[] default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare n integer; r jsonb;
begin
  update public.brain_product_analysis a set owner_decision = 'approved', decided_by = null, decided_via = 'claude', decided_at = now(), updated_at = now()
   where a.run_id = p_run and a.store_code = p_store and a.stage = 'selected' and a.owner_decision is null
     and (p_product_ids is null or a.product_id = any(p_product_ids))
     and jsonb_typeof(a.content) = 'object' and coalesce(jsonb_array_length(case when jsonb_typeof(a.content->'issues') = 'array' then a.content->'issues' end), 0) = 0
     and coalesce(a.content->'pictures'->>'main_ok', 'true') <> 'false'
     -- 3 Dec: and nothing else for anyone to look at (stricter than the owner's card, before the big build).
     and a.content->>'error' is null and btrim(coalesce(a.content->>'title', '')) <> ''
     and jsonb_typeof(a.decision->'price_minor') = 'number'
     and coalesce(a.content->'pictures'->>'needs_owner_look', 'false') <> 'true'
     and coalesce(a.decision->>'needs_owner_review', 'false') <> 'true';
  get diagnostics n = row_count;
  update public.brain_runs set status = 'done', finished_at = coalesce(finished_at, now()), updated_at = now()
   where id = p_run and store_code = p_store and status = 'awaiting_review'
     and not exists (select 1 from public.brain_product_analysis where run_id = p_run and stage = 'selected' and owner_decision is null);
  perform set_config('yawmiyati.claude_publish', p_store, true);
  r := public.brain_publish_approved_core(p_store, p_run);
  perform set_config('yawmiyati.claude_publish', '', true);
  -- The pictures in the order the picture check chose (as brain_publish_approved does for the owner).
  update public.brain_listings b set media = x.media
    from (select bl.listing_id,
                 (select jsonb_agg(m.value order by ord.n) from jsonb_array_elements(bl.media) m
                    join jsonb_array_elements_text(a.content->'pictures'->'order') with ordinality ord(id, n) on ord.id = m.value->>'id') as media
            from public.brain_listings bl
            join public.brain_product_analysis a on (a.run_id, a.store_code, a.product_id, a.variation_id) = (bl.run_id, p_store, bl.taager_product_id, bl.taager_variant_id)
           where bl.store_code = p_store and bl.run_id = p_run and jsonb_typeof(a.content->'pictures'->'order') = 'array') x
   where b.store_code = p_store and b.listing_id = x.listing_id and x.media is not null and jsonb_array_length(x.media) > 0 and x.media <> b.media;
  return coalesce(r, '{}'::jsonb) || jsonb_build_object('approved', n);
end $$;
revoke all on function public.brain_claude_publish(text, uuid, bigint[]) from public, anon, authenticated;
grant execute on function public.brain_claude_publish(text, uuid, bigint[]) to service_role;
