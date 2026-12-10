-- Session mode, page rewrites (10 Dec 2026): a Claude session can read a store's live pages and send corrected ones
-- back, the same way it answers a build (branch brain-session + workflow "Brain session answers").
-- First use: every live page moves from the feminine address to the general address (owner: "Yawmiyati is for
-- everyone"). A rewrite goes through brain_revise_page_core, so the build's page, the store's page and the catalogue
-- title stay one text and the change sticks; a page the publish rules refuse is left exactly as it was.

-- What a session reads: every page of the store that is not retired, with the content it was published from.
create or replace function public.brain_session_export(p_store text, p_limit int default 100, p_offset int default 0)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('listing_id', x.listing_id, 'sku', x.sku, 'category', x.category, 'paused', x.paused_kind, 'content', x.content) order by x.sku), '[]'::jsonb)
    from (select b.listing_id, b.sku, b.category, b.paused->>'kind' as paused_kind, a.content
            from public.brain_listings b
            join public.brain_product_analysis a
              on (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, b.store_code, b.taager_product_id, b.taager_variant_id)
           where b.store_code = p_store and coalesce(b.paused->>'kind', '') <> 'retired' and a.owner_decision = 'approved'
             and jsonb_typeof(a.content) = 'object'
           order by b.sku limit greatest(1, least(p_limit, 200)) offset greatest(0, p_offset)) x
$$;
revoke all on function public.brain_session_export(text, int, int) from public, anon, authenticated;
grant execute on function public.brain_session_export(text, int, int) to service_role;

-- What a session sends: {"store":"sa","listing_id":"…","content":{…},"reviewed":true}. One page per call; a page that
-- cannot be saved answers {"error": "..."} and changes nothing (so one bad page never stops a file of good ones).
-- "reviewed": the session read the page as a shopper would (listing_reviews.model = 'claude-session', cost 0), so the
-- store check does not list the rewritten page as "changed since its last review".
create or replace function public.brain_session_revise(p jsonb)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare v_store text := p->>'store'; v_listing uuid; r jsonb;
begin
  if v_store is null or v_store !~ '^(sa|ae|om|eg|iq)$' then return jsonb_build_object('error', 'bad store'); end if;
  begin v_listing := (p->>'listing_id')::uuid; exception when others then return jsonb_build_object('error', 'bad listing_id'); end;
  if exists (select 1 from public.brain_listings where store_code = v_store and listing_id = v_listing and paused->>'kind' = 'retired') then
    return jsonb_build_object('error', 'retired');
  end if;
  begin
    r := public.brain_revise_page_core(v_store, v_listing, p->'content');
    if coalesce((r->>'updated')::int, 0) <> 1 then return jsonb_build_object('error', coalesce(r->>'skipped', r::text)); end if;
    if coalesce((p->>'reviewed')::boolean, false) then
      insert into public.listing_reviews(store_code, listing_id, verdict, problems, model, cost_microusd)
      values (v_store, v_listing, 'ok', '[]'::jsonb, 'claude-session', 0);
    end if;
    return jsonb_build_object('updated', 1);
  exception when others then
    return jsonb_build_object('error', left(sqlerrm, 300));
  end;
end $$;
revoke all on function public.brain_session_revise(jsonb) from public, anon, authenticated;
grant execute on function public.brain_session_revise(jsonb) to service_role;
