-- Session 12, part 3 (11 Dec 2026): the owner's answers of 10 Dec (night) to the three borderline products.
--   ae c21c4ec5…  smart watch A8 MAX with earphones: removed ("watches count as fashion").
--   ae 1c480071…  V-shape face belt: removed (worn, a cosmetic claim).
--   om f23675b4…  workout board: kept; its title and description no longer say "to sculpt the abs", and the page moves
--                 from «المبتدئات» to the general wording (the store is for everyone).
-- A listing that is not there or already retired is skipped. The page goes through brain_revise_page_core, so the
-- page checker runs; a refused page stops the whole migration (nothing is changed).
do $$
declare
  rows text[][] := array[
    ['ae', 'c21c4ec5-276a-4c8e-b955-e9e72b0e9d52', 'Session 12: a smart watch is a watch; the owner counts watches as fashion (no fashion).'],
    ['ae', '1c480071-a65f-4610-8d85-9fbead1f5f04', 'Session 12: a belt worn on the face with a cosmetic claim; removed by the owner.']
  ];
  i int; n int := 0; c jsonb; t text; r jsonb;
begin
  for i in 1 .. array_length(rows, 1) loop
    if exists (select 1 from public.brain_listings where store_code = rows[i][1] and listing_id = rows[i][2]::uuid
                 and coalesce(paused->>'kind', '') <> 'retired') then
      perform public.brain_retire_listing(rows[i][1], array[rows[i][2]::uuid], rows[i][3]);
      n := n + 1;
    end if;
  end loop;
  raise notice 's12 owner answers: % retired', n;

  select a.content into c
    from public.brain_listings bl
    join public.brain_product_analysis a
      on (a.run_id, a.store_code, a.product_id, a.variation_id) = (bl.run_id, bl.store_code, bl.taager_product_id, bl.taager_variant_id)
   where bl.store_code = 'om' and bl.listing_id = 'f23675b4-1aeb-4753-92fa-365acfefd023'
     and coalesce(bl.paused->>'kind', '') <> 'retired' and jsonb_typeof(a.content) = 'object';
  if c is null then raise notice 's12 owner answers: the Oman workout board is not live, nothing to reword'; return; end if;
  t := c::text;
  t := replace(t, 'لوح تمارين متعدد لنحت البطن والذراعين في البيت', 'لوح تمارين متعدد للبطن والذراعين في البيت');
  t := replace(t, 'هل يناسب لوح التمارين المبتدئات؟', 'هل يناسب لوح التمارين المبتدئين؟');
  t := replace(t, 'نعم، فهو يناسب المبتدئات ومن تمارس الرياضة بانتظام.', 'نعم، فهو يناسب المبتدئين ومن يمارس الرياضة بانتظام.');
  t := replace(t, 'مناسب للمبتدئات ولمن تتمرن بانتظام', 'مناسب للمبتدئين ولمن يتمرن بانتظام');
  -- (the page's internal list of removed claims mentions «ونحت الجسم»; that note is not shown and is left alone)
  if t ~ 'لنحت|المبتدئات|للمبتدئات' then raise exception 's12 owner answers: the Oman page still carries the old wording'; end if;
  r := public.brain_revise_page_core('om', 'f23675b4-1aeb-4753-92fa-365acfefd023'::uuid, t::jsonb);
  if coalesce((r->>'updated')::int, 0) <> 1 then raise exception 's12 owner answers: page not saved: %', r::text; end if;
  raise notice 's12 owner answers: Oman workout board reworded';
end $$;
