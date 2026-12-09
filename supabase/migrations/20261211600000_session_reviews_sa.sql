-- Shopper review by hand (9 Dec 2026, session on the owner's Max plan): the 7 shown Saudi pages that no review had
-- checked since their last change. Each was read against its photos and Taager's data; 3 are corrected, all 7 are
-- recorded as reviewed (listing_reviews.model = 'claude-session', cost 0). No AI was called.
create or replace function pg_temp.page_content(p_store text, p_sku text) returns jsonb language sql as $$
  select a.content from public.brain_listings bl
    join public.brain_product_analysis a
      on (a.run_id, a.store_code, a.product_id, a.variation_id) = (bl.run_id, bl.store_code, bl.taager_product_id, bl.taager_variant_id)
   where bl.store_code = p_store and bl.sku = p_sku and bl.paused is null and a.owner_decision = 'approved' limit 1
$$;
create or replace function pg_temp.revise(p_store text, p_sku text, p_content jsonb) returns void language plpgsql as $$
declare l uuid;
begin
  select listing_id into l from public.brain_listings where store_code = p_store and sku = p_sku and paused is null;
  if l is null or p_content is null then raise notice 'skipped %', p_sku; return; end if;
  perform public.brain_revise_page_core(p_store, l, p_content);
end $$;
create or replace function pg_temp.reviewed(p_store text, p_skus text[]) returns void language sql as $$
  insert into public.listing_reviews(store_code, listing_id, verdict, problems, model, cost_microusd)
  select p_store, bl.listing_id, 'ok', '[]'::jsonb, 'claude-session', 0
    from public.brain_listings bl where bl.store_code = p_store and bl.sku = any(p_skus) and bl.paused is null
$$;
do $$
declare c jsonb;
begin
  -- ── Saudi ──
  -- The basket comes in a random colour (supplier: «اللون: عشوائي»); the photos show it black.
  c := pg_temp.page_content('sa', 'SA030101GS10099');
  c := jsonb_set(c, '{specs}', (c->'specs') || jsonb_build_array(jsonb_build_object('label', 'لون السلة', 'value', 'يصل بلون عشوائي، وقد يختلف عن الصورة')));
  c := jsonb_set(c, '{description}', to_jsonb(replace(c->>'description', 'وتركيبها سهل دون أدوات.', 'وتركيبها سهل دون أدوات. يصل لون السلة عشوائيًا، وقد يختلف عن الصورة.')));
  perform pg_temp.revise('sa', 'SA030101GS10099', c);
  -- Colour: the supplier gives «أبيض» in one block and «عشوائي» in the other; the photos show white.
  c := pg_temp.page_content('sa', 'SA030404LC0099');
  c := jsonb_set(c, '{specs}', (c->'specs') || jsonb_build_array(jsonb_build_object('label', 'اللون', 'value', 'قد يصل بلون مختلف عن الصورة')));
  perform pg_temp.revise('sa', 'SA030404LC0099', c);
  -- A vibration plate: the fixed safety line for vibration devices is the last step.
  c := pg_temp.page_content('sa', 'SA050108WZSHLB0000');
  c := jsonb_set(c, '{how_to_use}', (c->'how_to_use') || to_jsonb('توقّفي عن الاستخدام إذا شعرتِ بألم أو دوار، واستشيري طبيبكِ قبل الاستخدام إن كنتِ حاملًا أو لديكِ مشكلة صحية.'::text));
  perform pg_temp.revise('sa', 'SA050108WZSHLB0000', c);
  perform pg_temp.reviewed('sa', array['SA030101GS10099','SA030302GZT699','SA030401NEWGOLDEN','SA030402JEF599','SA030402KY0099','SA030404LC0099','SA050108WZSHLB0000']);
end $$;
