-- Session 19 (22 Dec 2026): page figures that Taager's data gives in words or on its photos are recorded as checked; two
-- pages lose a claim Taager no longer makes (Saudi ice cream maker 14586: size and dishwasher; Oman juicer 11590: 400 ml).
update public.brain_listings b
   set extras = b.extras || jsonb_build_object('figures_ok', to_jsonb(array(
         select distinct x from unnest(array(select jsonb_array_elements_text(coalesce(b.extras->'figures_ok', '[]'::jsonb))::numeric) || t.n) x))),
       updated_at = now()
  from (values
    ('sa', 14578, array[80]::numeric[]),  -- 80 W on Taager's specification photo
    ('sa', 14104, array[2]::numeric[]),   -- "two steam settings", in words
    ('sa', 21382, array[3]::numeric[]),   -- three colours listed in the contents
    ('sa', 20708, array[5]::numeric[]),   -- two cabinets of 5 tiers make the 10 tiers
    ('om', 22094, array[5]::numeric[]),   -- five bands on Taager's photo
    ('om', 19354, array[3]::numeric[]),   -- three tubes on Taager's photo
    ('eg', 22117, array[38]::numeric[])   -- Taager's name of the bit set in this bundle
  ) as t(s, p, n)
 where b.store_code = t.s and b.taager_product_id = t.p;

do $$
declare r record; f record; c jsonb; n int;
begin
  for r in select b.store_code, b.taager_product_id as p, b.listing_id, a.content || jsonb_build_object('category', b.category) as content
             from public.brain_listings b
             join public.brain_product_analysis a on (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, b.store_code, b.taager_product_id, b.taager_variant_id)
            where (b.store_code, b.taager_product_id) in (('sa', 14586), ('om', 11590)) and a.owner_decision = 'approved'
  loop
    c := r.content;
    c := jsonb_set(c, '{specs}', (select jsonb_agg(e order by o) from jsonb_array_elements(c->'specs') with ordinality s(e, o)
           where not ((r.p = 14586 and e->>'label' in ('الأبعاد', 'التنظيف')) or (r.p = 11590 and e->>'label' = 'السعة'))));
    c := jsonb_set(c, '{faq}', (select jsonb_agg(e order by o) from jsonb_array_elements(c->'faq') with ordinality s(e, o)
           where not (r.p = 14586 and e->>'a' like '%34.5%')));
    for f in select * from (values
        (14586, 'تُغسل في غسالة الصحون', 'تُغسل بالماء الدافئ والصابون'),
        (11590, 'سعتها 400 مل، وجسمها من مادة ABS وAS.', 'جسمها من مادة ABS وAS.'),
        (11590, 'سعتها 400 مل، وأبعادها', 'أبعادها'),
        (11590, 'صغيرة بسعة 400 مل، تُشحن', 'صغيرة تُشحن'),
        (11590, 'ما سعة العصارة وحجمها؟', 'ما حجم العصارة؟')) v(p, old, new) where v.p = r.p
    loop
      c := replace(c::text, f.old, f.new)::jsonb;
    end loop;
    if r.p = 14586 then c := replace(c::text, 'وقطع تُغسل في', 'وقطع قابلة للفك تُغسل في')::jsonb; end if;
    if c::text ~ '(34\.5|غسالة الصحون.{0,3}")' and r.p = 14586 or (r.p = 11590 and c::text like '%400 مل%') then
      raise exception 's19 figures: % still has the claim', r.p;
    end if;
    n := coalesce((public.brain_revise_page_core(r.store_code, r.listing_id, c)->>'updated')::int, 0);
    if n <> 1 then raise exception 's19 figures: % not revised', r.p; end if;
  end loop;
end $$;
