-- A live deal for more pieces follows a new or changed deal for fewer pieces (4 Dec 2026, price audit after approving
-- the day's new deals: a Quran lamp and a car cup holder got a new "2 for 299" while their live "3 for 449" was kept,
-- since a live, safe deal is never replaced. 449 for 3 is then dearer per piece than 299 for 2, so the 3-piece deal
-- left the store and the audit flagged both products). When a batch proposes a new or changed deal for N pieces, the
-- product's live deals for MORE than N pieces may now be replaced by the batch's own proposals for them, worked out
-- beside the new smaller deal.
do $$
declare s text := pg_get_functiondef('public.brain_offers_save_core(text,jsonb)'::regprocedure); n text;
begin
  n := replace(s,
    '  v_keep := coalesce((select array_agg(s.id) from public.store_offer_state(p_store) s where s.status = ''approved'' and (s.problem is null or s.problem = ''not_started'')), ''{}'');',
    '  v_keep := coalesce((select array_agg(s.id) from public.store_offer_state(p_store) s where s.status = ''approved'' and (s.problem is null or s.problem = ''not_started'')), ''{}'');' || chr(10) ||
    '  -- A live deal for more pieces is not kept when this batch brings a new or changed deal for fewer pieces of the same product.' || chr(10) ||
    '  v_keep := array(select k from unnest(v_keep) k where not exists (' || chr(10) ||
    '    select 1 from public.store_offers o, jsonb_array_elements(p_proposals) x' || chr(10) ||
    '     where o.id = k and o.kind = ''quantity'' and x->>''kind'' = ''quantity'' and x->>''listing_id'' = o.listing_id::text' || chr(10) ||
    '       and coalesce(x->>''quantity'', '''') ~ ''^[0-9]{1,2}$'' and (x->>''quantity'')::integer < o.quantity' || chr(10) ||
    '       and not exists (select 1 from public.store_offers a where a.store_code = p_store and a.kind = ''quantity'' and a.status = ''approved''' || chr(10) ||
    '                         and a.listing_id = o.listing_id and a.quantity = (x->>''quantity'')::integer and a.price_minor::text = x->>''price_minor'')));');
  if n = s or position('unnest(v_keep)' in n) = 0 then raise exception 'brain_offers_save_core patch did not apply'; end if;
  execute n;
end $$;
