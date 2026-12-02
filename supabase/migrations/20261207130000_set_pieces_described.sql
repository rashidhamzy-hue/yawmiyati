-- 2 Dec 2026, owner on the boxing set (20326): "what is the other product? I don't even know what it is." Taager's
-- "Magic Flying Ball" (a light-up ball that flies back to the hand) was published as «لعبة كرة طائرة», a volleyball.
-- Now every set piece carries one Arabic sentence saying what it is ("what", written from the piece's own Taager
-- description, checked by the page checker), and:
--   * publish copies "what" into the set's pieces on the page;
--   * the store check counts a set as not described while any piece lacks its sentence;
--   * brain_claude_publish: Claude approves and publishes a build's pages, only those with no checker issue at all
--     and a lead photo that passed, recorded as Claude's (decided_via = 'claude'). Service role only.
-- In-place rewrites stop if an anchor is not found exactly once.
-- A listing Claude published has no person as publisher (published_by empty; the page row says decided_via = 'claude').
alter table public.brain_listings alter column published_by drop not null;
alter table public.brain_product_analysis add column if not exists decided_via text;
alter table public.brain_product_analysis drop constraint if exists brain_product_analysis_decided_via_check;
alter table public.brain_product_analysis add constraint brain_product_analysis_decided_via_check check (decided_via in ('owner', 'autopilot', 'claude'));

do $$
declare
  v text; s text;
  a1 constant text := $a$              'quantity', (i->>'quantity')::int,$a$;
  b1 constant text := $b$              'quantity', (i->>'quantity')::int,
              'what', (select left(btrim(sp->>'what'), 200) from jsonb_array_elements(case when jsonb_typeof(a.content->'set_pieces') = 'array' then a.content->'set_pieces' else '[]'::jsonb end) sp
                where sp->>'sku' = i->>'sku' and btrim(coalesce(sp->>'what', '')) <> '' and (sp->>'what') !~ '[A-Za-z]{4,}' limit 1),$b$;
  a2 constant text := $a$where btrim(coalesce(e->>'name', '')) = '')) then 'set_not_described' end$a$;
  a3 constant text := $a$if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;$a$;
  b3 constant text := $b$if not (public.brain_is_member(p_store) or coalesce(current_setting('yawmiyati.claude_publish', true), '') = p_store) then raise exception 'forbidden' using errcode = '42501'; end if;$b$;
  b2 constant text := $b$where btrim(coalesce(e->>'name', '')) = '' or btrim(coalesce(e->>'what', '')) = '')) then 'set_not_described' end$b$;
begin
  v := pg_get_functiondef('public.brain_publish_approved_core(text, uuid)'::regprocedure);
  if position($q$'what', (select left(btrim(sp->>'what')$q$ in v) = 0 then
    if (length(v) - length(replace(v, a1, ''))) / length(a1) <> 1 then raise exception 'publish_bundle_anchor'; end if;
    execute replace(v, a1, b1);
  end if;
  -- The publish core accepts Claude's own publish action: a transaction-only marker that brain_claude_publish sets for
  -- one store and clears (the core is callable only by the service role and by the member functions).
  v := pg_get_functiondef('public.brain_publish_approved_core(text, uuid)'::regprocedure);
  if position('yawmiyati.claude_publish' in v) = 0 then
    if (length(v) - length(replace(v, a3, ''))) / length(a3) <> 1 then raise exception 'publish_member_anchor'; end if;
    execute replace(v, a3, b3);
  end if;
  s := pg_get_functiondef('public.store_check_core(text)'::regprocedure);
  if position(b2 in s) = 0 then
    if (length(s) - length(replace(s, a2, ''))) / length(a2) <> 1 then raise exception 'store_check_anchor'; end if;
    execute replace(s, a2, b2);
  end if;
end $$;

create or replace function public.brain_claude_publish(p_store text, p_run uuid, p_product_ids bigint[] default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare n integer; r jsonb;
begin
  update public.brain_product_analysis a set owner_decision = 'approved', decided_by = null, decided_via = 'claude', decided_at = now(), updated_at = now()
   where a.run_id = p_run and a.store_code = p_store and a.stage = 'selected' and a.owner_decision is null
     and (p_product_ids is null or a.product_id = any(p_product_ids))
     and jsonb_typeof(a.content) = 'object' and coalesce(jsonb_array_length(case when jsonb_typeof(a.content->'issues') = 'array' then a.content->'issues' end), 0) = 0
     and coalesce(a.content->'pictures'->>'main_ok', 'true') <> 'false';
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
