-- brain_offers_save(+_core) asked brain_offer_replaceable for every conflicting row, and that worked out the whole
-- store's offer state each time: with ~100 live offers the 3 Dec save hit the statement timeout and saved nothing.
-- The live offers that are still safe are now read once per save; the rule itself is unchanged (a live, safe offer is
-- never replaced by a new proposal).
do $$
declare fn text; v_def text; v_call text := 'public.brain_offer_replaceable(p_store, public.store_offers.id)';
  v_anchor text := 'jsonb_array_length(p_proposals) > 400 then raise exception ''invalid_proposals'' using errcode = ''22023''; end if;';
begin
  foreach fn in array array['public.brain_offers_save(text,jsonb)', 'public.brain_offers_save_core(text,jsonb)'] loop
    v_def := pg_get_functiondef(fn::regprocedure);
    if position(v_call in v_def) = 0 then raise exception '% has no replaceable check', fn; end if;
    if (length(v_def) - length(replace(v_def, v_anchor, ''))) / length(v_anchor) <> 1 then raise exception '% anchor not found once', fn; end if;
    if position('declare p jsonb;' in v_def) = 0 then raise exception '% declare not found', fn; end if;
    v_def := replace(v_def, 'declare p jsonb;', 'declare v_keep uuid[]; p jsonb;');
    v_def := replace(v_def, v_anchor, v_anchor || E'\n  v_keep := coalesce((select array_agg(s.id) from public.store_offer_state(p_store) s where s.status = ''approved'' and (s.problem is null or s.problem = ''not_started'')), ''{}'');');
    v_def := replace(v_def, v_call, 'not (public.store_offers.id = any(v_keep))');
    execute v_def;
  end loop;
end $$;
