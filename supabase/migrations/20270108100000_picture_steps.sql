-- The four picture steps in the database (owner, 29 Dec 2026, docs/handoff/PICTURES-FOR-GOOD.md; the build's side is _shared/brain/picture-steps.ts).
-- Test: docs/picture-steps-test.sql (rolls back).
-- 1. A pick whose best photo is weak but honest (pictures.weak, step 4) may be published. It is not featured from its first second and stands last in lists.
--    It is still shown only when a session has approved its first picture (picture_not_approved, 20261231192000).
-- 2. A prepared product with "weak_main_picture" in its reasons gets the same two marks.
-- 3. brain_restore_pictures(store, items): brings back a product hidden for its main picture, with the approved picture, and only that kind.
-- A patch that no longer finds its place stops the whole migration, so another session's later version is never overwritten.
create or replace function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn::regprocedure);
begin
  if (length(d) - length(replace(d, p_old, ''))) / length(p_old) <> 1 then raise exception '% changed: the place to patch was not found once', p_fn; end if;
  execute replace(d, p_old, p_new);
end $$;

select pg_temp.swap('public.brain_claude_publish(text, uuid, bigint[])', $o$and coalesce(a.content->'pictures'->>'main_ok', 'true') <> 'false'$o$,
  $n$and (coalesce(a.content->'pictures'->>'main_ok', 'true') <> 'false' or a.content->'pictures'->>'weak' = 'true')$n$);
select pg_temp.swap('public.brain_claude_publish(text, uuid, bigint[])', $o$and coalesce(a.content->'pictures'->>'needs_owner_look', 'false') <> 'true'$o$,
  $n$and (coalesce(a.content->'pictures'->>'needs_owner_look', 'false') <> 'true' or a.content->'pictures'->>'weak' = 'true')$n$);
select pg_temp.swap('public.brain_claude_publish(text, uuid, bigint[])', $o$  return coalesce(r, '{}'::jsonb) || jsonb_build_object('approved', n);$o$,
  $n$  -- Step 4 of the picture steps: sold, never featured.
  update public.brain_listings b set not_featured = true, updated_at = now()
    from public.brain_product_analysis a
   where (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, p_store, b.taager_product_id, b.taager_variant_id)
     and b.store_code = p_store and b.run_id = p_run and a.content->'pictures'->>'main_ok' = 'false' and a.content->'pictures'->>'weak' = 'true' and not b.not_featured;
  return coalesce(r, '{}'::jsonb) || jsonb_build_object('approved', n);$n$);

select pg_temp.swap('public.brain_publish_prepared(text, jsonb, text)', $o$v_nf := coalesce((i->>'not_featured')::boolean, false);$o$,
  $n$v_nf := coalesce((i->>'not_featured')::boolean, false) or coalesce(i->'why' ? 'weak_main_picture', false);$n$);
select pg_temp.swap('public.brain_publish_prepared(text, jsonb, text)', $o$'pictures', jsonb_build_object('main_ok', true, 'order',$o$,
  $n$'pictures', jsonb_build_object('main_ok', not coalesce(i->'why' ? 'weak_main_picture', false), 'weak', coalesce(i->'why' ? 'weak_main_picture', false), 'order',$n$);
select pg_temp.swap('public.brain_publish_prepared(text, jsonb, text)', $o$set not_featured = coalesce((x.i->>'not_featured')::boolean, false), media$o$,
  $n$set not_featured = coalesce((x.i->>'not_featured')::boolean, false) or coalesce(x.i->'why' ? 'weak_main_picture', false), media$n$);

-- p_items [{listing_id, product_id, was_main, step: 1|2|4, pictures: [{id, alt}, the new main one first], pieces?, content?, not_featured?}]
--   was_main  the first picture the product had when the list was made: a product that changed since is left out and named.
--   pieces    for a set or a pack: how many pieces a session counted in the new picture; it must be the number the customer receives.
--   not_featured  true for another reason than the picture (step 4 sets it by itself); a flag the product already has stays.
--   content   a page checked against the new picture (parseContent); it goes on through the store's own brain_revise_page_core. Price and stock stay.
-- Refused: a product hidden for any other reason, never sold, not in Taager's catalogue, or whose price no longer keeps the money rules. Running it again changes nothing.
create or replace function public.brain_restore_pictures(p_store text, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare i jsonb; b public.brain_listings%rowtype; t public.taager_catalog%rowtype; f public.store_commerce_facts; v_digits smallint; v_cost bigint; v_min bigint; v_max bigint; v_net bigint;
  v_pieces integer; v_why text; r jsonb; v_n integer := 0; v_weak integer := 0; v_same integer := 0; v_left jsonb := '[]'::jsonb;
begin
  if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'invalid_items' using errcode = '22023'; end if;
  select * into f from public.store_commerce_facts where store_code = p_store;
  if f.store_code is null then raise exception 'unknown_store' using errcode = '22023'; end if;
  select minor_digits into v_digits from public.stores where code = p_store;
  for i in select * from jsonb_array_elements(p_items) loop
    b := null; t := null; v_why := null;
    select * into b from public.brain_listings l where l.store_code = p_store and l.listing_id = (i->>'listing_id')::uuid and l.taager_product_id = (i->>'product_id')::bigint for update;
    if b.paused is null and b.media->0->>'id' = i->'pictures'->0->>'id' and b.extras->>'main_picture_ok' = i->'pictures'->0->>'id' then v_same := v_same + 1; continue; end if;
    select * into t from public.taager_catalog c where c.market = p_store and c.sku = b.sku;
    v_cost := public.taager_minor(t.financials->'originalPrice', v_digits);
    v_min := public.taager_minor(t.financials->'price', v_digits);
    v_max := public.taager_minor(coalesce(t.financials->'pricingRange'->'max', t.financials->'maxPrice'), v_digits);
    v_net := public.store_profit(b.price_minor, v_cost, v_min, f.vat_added_profit_bps) - f.undelivered_cost_minor;
    v_pieces := coalesce((select sum(case when (e->>'quantity') ~ '^[0-9]+$' then (e->>'quantity')::integer else 1 end)
                            from jsonb_array_elements(case when jsonb_typeof(b.extras->'bundle') = 'array' then b.extras->'bundle' else '[]'::jsonb end) e), 0);
    v_why := case
      when b.listing_id is null then 'not_on_the_store'
      when b.paused->>'kind' is distinct from 'main_picture' then 'not_hidden_for_its_picture'
      when coalesce(i->>'step', '') not in ('1', '2', '4') then 'step_must_be_1_2_or_4'
      when jsonb_typeof(i->'pictures') is distinct from 'array' then 'no_picture'
      when b.media->0->>'id' is distinct from i->>'was_main' then 'main_picture_changed'
      when t.sku is null then 'not_in_taager_catalogue'
      when v_pieces >= 2 and (i->>'pieces') is distinct from v_pieces::text then 'pieces_not_counted'
      when v_cost is null or v_min is null then 'no_price'
      when b.price_minor < v_min then 'under_taager_minimum'
      when coalesce(v_max, 0) > 0 and b.price_minor > v_max then 'above_taager_maximum'
      when v_net < f.margin_floor_minor then 'under_profit_floor'
      when v_net * 10000 < 500 * b.price_minor or v_net * 10000 > 7000 * b.price_minor then 'outside_margin_limits'
    end;
    if v_why is null then
      begin
        if i ? 'content' then
          perform public.brain_revise_page_core(p_store, b.listing_id, (select a.content || (i->'content') || '{"issues": []}'::jsonb from public.brain_product_analysis a
            where (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, p_store, b.taager_product_id, b.taager_variant_id)));
          select * into b from public.brain_listings l where l.store_code = p_store and l.listing_id = b.listing_id;
        end if;
        r := public.brain_set_main_pictures(p_store, jsonb_build_array(jsonb_build_object('listing_id', b.listing_id, 'product_id', b.taager_product_id, 'was_title', b.page->>'title',
               'was_pictures', (select jsonb_agg(m->>'id' order by o) from jsonb_array_elements(b.media) with ordinality x(m, o)), 'pictures', i->'pictures')
               || case when i->>'step' = '4' then '{"last": true}'::jsonb else '{}'::jsonb end));
        if jsonb_array_length(r->'left_out') > 0 then raise exception '%', r->'left_out'->0->>'reason'; end if;
        update public.brain_listings l set paused = null, not_featured = l.not_featured or coalesce((i->>'not_featured')::boolean, false), updated_at = now(), extras = l.extras || jsonb_build_object('section_ok', l.category, 'picture_step', (i->>'step')::integer)
                 || case when v_pieces >= 2 then jsonb_build_object('bundle_picture_ok', i->'pictures'->0->'id') else '{}'::jsonb end
         where l.store_code = p_store and l.listing_id = b.listing_id returning * into b;
        if b.paused is not null then raise exception 'still_hidden: %', b.paused->>'reason'; end if;
        v_n := v_n + 1; v_weak := v_weak + (i->>'step' = '4')::integer;
      exception when others then v_why := left(sqlerrm, 200);
      end;
    end if;
    if v_why is not null then v_left := v_left || jsonb_build_object('product_id', i->'product_id', 'reason', v_why); end if;
  end loop;
  return jsonb_build_object('store', p_store, 'back_on_sale', v_n, 'of_them_not_featured', v_weak, 'already_done', v_same, 'left_out', v_left);
end $$;
revoke all on function public.brain_restore_pictures(text, jsonb) from public, anon, authenticated;
grant execute on function public.brain_restore_pictures(text, jsonb) to service_role;
notify pgrst, 'reload schema';
