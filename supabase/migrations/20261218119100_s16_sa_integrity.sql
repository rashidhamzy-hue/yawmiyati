-- Session 16, Saudi nightly rerun after wave s16-1: two look-alike massager pairs and two pages with a figure Taager's
-- data does not give. The massagers were compared side by side: three different products. The figures are not on the
-- supplier's photos either, so they come off the pages (and a feminine form on the leg massager page is put right).
insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason)
select 'sa', least(a, b), greatest(a, b), 'different', r from (values
  ('36dfaddd-7f3c-4db0-80a7-080302f18696'::uuid, 'aeff5a66-df76-49e7-84d7-85b366bccca7'::uuid, 'Session 16: a cordless leg and arm wrap against a 24-ball handheld massager; another product.'),
  ('aeff5a66-df76-49e7-84d7-85b366bccca7'::uuid, 'f513f6cd-d27d-4af1-ad75-f6109756e87d'::uuid, 'Session 16: a 24-ball massager with one grip against a two-handle massager with six heads and a display; another model.')
) as t(a, b, r)
where exists (select 1 from public.brain_listings x where x.store_code = 'sa' and x.listing_id = t.a)
  and exists (select 1 from public.brain_listings x where x.store_code = 'sa' and x.listing_id = t.b)
on conflict do nothing;

-- Trunk organiser: dimensions and weight are not in Taager's data nor on its photos.
do $$
declare b record; c jsonb;
begin
  select * into b from public.brain_listings where store_code = 'sa' and listing_id = '8fb7906c-59b9-461e-8fe8-b892a03ffe56';
  if b.listing_id is null then raise notice 'trunk organiser not found'; return; end if;
  select a.content into c from public.brain_product_analysis a
   where (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, 'sa', b.taager_product_id, b.taager_variant_id)
     and a.owner_decision = 'approved';
  if c is null then c := b.page; end if;
  c := jsonb_set(c, '{subtitle}', to_jsonb('جلد أسود مقاوم للماء يُطوى بالكامل عند عدم الاستخدام'::text));
  c := jsonb_set(c, '{specs}', coalesce((select jsonb_agg(s) from jsonb_array_elements(c->'specs') s where s->>'label' not in ('الأبعاد', 'الوزن')), '[]'::jsonb));
  c := jsonb_set(c, '{faq}', coalesce((select jsonb_agg(f) from jsonb_array_elements(c->'faq') f where f->>'q' <> 'ما أبعاد منظم صندوق السيارة؟'), '[]'::jsonb));
  if c::text ~ '74\.9|27\.4|29\.9|1\.8 كجم' then raise exception 'trunk organiser: a figure is left'; end if;
  perform public.brain_revise_page_core('sa', b.listing_id, c);
end $$;

-- Leg and neck massager set: the number of air bags is not in Taager's data nor on its photos; «لفّي» is feminine.
do $$
declare b record; c jsonb; t text;
begin
  select * into b from public.brain_listings where store_code = 'sa' and listing_id = '18847bb8-b21f-4873-a3ec-e371f0a4e75b';
  if b.listing_id is null then raise notice 'leg massager not found'; return; end if;
  select a.content into c from public.brain_product_analysis a
   where (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, 'sa', b.taager_product_id, b.taager_variant_id)
     and a.owner_decision = 'approved';
  if c is null then c := b.page; end if;
  t := c::text;
  t := replace(t, 'يضغط بالهواء عبر 20 كيسًا هوائيًّا، ويقدّم', 'يضغط بالهواء عبر أكياس هوائية، ويقدّم');
  t := replace(t, 'لفّي جهاز الساقين', 'لُفّ جهاز الساقين');
  t := replace(t, 'ويضغط بالهواء عبر 20 كيسًا هوائيًّا، بـ3', 'ويضغط بالهواء عبر أكياس هوائية، بـ3');
  c := t::jsonb;
  c := jsonb_set(c, '{specs}', coalesce((select jsonb_agg(s) from jsonb_array_elements(c->'specs') s where s->>'label' <> 'عدد الأكياس الهوائية'), '[]'::jsonb));
  if c::text like '%20 كيس%' or c::text like '%لفّي%' then raise exception 'leg massager: not fully revised'; end if;
  perform public.brain_revise_page_core('sa', b.listing_id, c);
end $$;
