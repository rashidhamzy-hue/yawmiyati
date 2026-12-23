-- Session 20 (23 Dec 2026): the two page figures the nightly integrity step flagged, and ten look-alike pairs.
-- Saudi 21083 (dash cam): the page said 3.8 inches; the supplier's name says 3.18 and its specifications 3.83. The size comes off.
-- Egypt 18401 (qatayef press with a leaf roller): nothing from the supplier gives "30 x 9.5 cm" for the roller. The press's own
-- measures, printed on the supplier's photo (20 x 12 cm, 17 cm high), take its place.
do $$
declare r record; c jsonb; v_price bigint;
begin
  for r in select b.store_code, b.taager_product_id as p, b.listing_id, b.price_minor, a.content || jsonb_build_object('category', b.category) as content
             from public.brain_listings b
             join public.brain_product_analysis a on (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, b.store_code, b.taager_product_id, b.taager_variant_id)
            where (b.store_code, b.taager_product_id) in (('sa', 21083), ('eg', 18401)) and a.owner_decision = 'approved'
  loop
    c := r.content;
    if r.p = 21083 then
      c := jsonb_set(c, '{specs}', (select jsonb_agg(e order by o) from jsonb_array_elements(c->'specs') with ordinality s(e, o) where e->>'label' <> 'الشاشة'));
      c := replace(c::text, 'وشاشة 3.8 بوصة وواي فاي', 'وشاشة مدمجة وواي فاي')::jsonb;
      if c::text like '%3.8%' then raise exception 's20 figures: 21083 still names the screen size'; end if;
    else
      c := jsonb_set(c, '{specs}', '[{"label": "أبعاد مكبس القطايف", "value": "20 × 12 سم، والارتفاع 17 سم"}, {"label": "عدد القطع", "value": "قطعتان"}]'::jsonb);
      c := jsonb_set(c, '{faq}', (select jsonb_agg(case when e->>'a' like '%9.5%'
             then '{"q": "ما أبعاد مكبس القطايف؟", "a": "طول المكبس 20 سم وعرضه 12 سم وارتفاعه 17 سم."}'::jsonb else e end order by o)
             from jsonb_array_elements(c->'faq') with ordinality s(e, o)));
      if c::text like '%9.5%' then raise exception 's20 figures: 18401 still gives the roller''s size'; end if;
      update public.brain_listings b set extras = b.extras || '{"figures_ok": [20, 12, 17]}'::jsonb where b.store_code = 'eg' and b.listing_id = r.listing_id;
    end if;
    if coalesce((public.brain_revise_page_core(r.store_code, r.listing_id, c)->>'updated')::int, 0) <> 1 then raise exception 's20 figures: % not revised', r.p; end if;
    select b.price_minor into v_price from public.brain_listings b where b.store_code = r.store_code and b.listing_id = r.listing_id;
    if v_price is distinct from r.price_minor then raise exception 's20 figures: % price moved from % to %', r.p, r.price_minor, v_price; end if;
  end loop;
end $$;

-- Saudi 18163 (folding table, back on sale at a price that earns the floor) against ten camping products: all different.
insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select 'sa', least(a.listing_id, b.listing_id), greatest(a.listing_id, b.listing_id), 'different',
       'Looked at side by side on 23 Dec 2026 (session 20): different products', now()
  from public.brain_listings a join public.brain_listings b on b.store_code = 'sa' and b.taager_product_id in (15043, 21889, 20116, 12783, 9591, 21626, 17566, 16828, 17629, 12162)
 where a.store_code = 'sa' and a.taager_product_id = 18163
on conflict do nothing;
