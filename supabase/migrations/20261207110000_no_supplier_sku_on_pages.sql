-- 2 Dec 2026: two live Saudi pages showed Taager's own product code in their specs («رمز المنتج: SA050302TY0099»
-- on the playpen, «الكود: SA050502KAEH99» on the baby rocker): anyone could look the product up at the supplier.
-- A manufacturer's model number (DX4205, MDFM400) is a product fact and stays. Now:
--   * publish never copies a spec line whose label or value holds a supplier code (market code + digits);
--   * the two live pages and the approved pages they came from lose that line now;
--   * the store check names any live page that still shows one ("supplier_code_on_page").
-- The page checker drops such lines too (prompts.ts SUPPLIER_SKU). In-place rewrites with exactly-once anchors.
do $$
declare
  v text; s text;
  a1 constant text := $a$'specs', coalesce(a.content->'specs', '[]'::jsonb)$a$;
  b1 constant text := $b$'specs', (select coalesce(jsonb_agg(e), '[]'::jsonb) from jsonb_array_elements(case when jsonb_typeof(a.content->'specs') = 'array' then a.content->'specs' else '[]'::jsonb end) e
                 where coalesce(e->>'value', '') !~ '(SA|AE|OM|EG|IQ)0[0-9][0-9A-Z]{5,}' and coalesce(e->>'label', '') !~ '(SA|AE|OM|EG|IQ)0[0-9][0-9A-Z]{5,}')$b$;
  a2 constant text := $a$      case when p.category is null then 'no_category' end,$a$;
  b2 constant text := $b$      case when p.category is null then 'no_category' end,
      case when exists (select 1 from public.brain_listings bl, jsonb_array_elements(case when jsonb_typeof(bl.page->'specs') = 'array' then bl.page->'specs' else '[]'::jsonb end) e
                         where bl.store_code = p_store and bl.listing_id = p.listing_id
                           and (coalesce(e->>'value', '') ~ '(SA|AE|OM|EG|IQ)0[0-9][0-9A-Z]{5,}' or coalesce(e->>'label', '') ~ '(SA|AE|OM|EG|IQ)0[0-9][0-9A-Z]{5,}')) then 'supplier_code_on_page' end,$b$;
begin
  v := pg_get_functiondef('public.brain_publish_approved_core(text, uuid)'::regprocedure);
  if position('(SA|AE|OM|EG|IQ)0' in v) = 0 then
    if (length(v) - length(replace(v, a1, ''))) / length(a1) <> 1 then raise exception 'publish_specs_anchor'; end if;
    execute replace(v, a1, b1);
  end if;
  s := pg_get_functiondef('public.store_check_core(text)'::regprocedure);
  if position('supplier_code_on_page' in s) = 0 then
    if (length(s) - length(replace(s, a2, ''))) / length(a2) <> 1 then raise exception 'store_check_anchor'; end if;
    execute replace(s, a2, b2);
  end if;
end $$;

-- The live pages, and the approved pages they were published from.
update public.brain_listings b
   set page = jsonb_set(b.page, '{specs}', (select coalesce(jsonb_agg(e), '[]'::jsonb) from jsonb_array_elements(b.page->'specs') e
                                             where coalesce(e->>'value', '') !~ '(SA|AE|OM|EG|IQ)0[0-9][0-9A-Z]{5,}' and coalesce(e->>'label', '') !~ '(SA|AE|OM|EG|IQ)0[0-9][0-9A-Z]{5,}')),
       updated_at = now()
 where jsonb_typeof(b.page->'specs') = 'array'
   and exists (select 1 from jsonb_array_elements(b.page->'specs') e
                where coalesce(e->>'value', '') ~ '(SA|AE|OM|EG|IQ)0[0-9][0-9A-Z]{5,}' or coalesce(e->>'label', '') ~ '(SA|AE|OM|EG|IQ)0[0-9][0-9A-Z]{5,}');
update public.brain_product_analysis a
   set content = jsonb_set(a.content, '{specs}', (select coalesce(jsonb_agg(e), '[]'::jsonb) from jsonb_array_elements(a.content->'specs') e
                                                    where coalesce(e->>'value', '') !~ '(SA|AE|OM|EG|IQ)0[0-9][0-9A-Z]{5,}' and coalesce(e->>'label', '') !~ '(SA|AE|OM|EG|IQ)0[0-9][0-9A-Z]{5,}'))
 where jsonb_typeof(a.content) = 'object' and jsonb_typeof(a.content->'specs') = 'array'
   and exists (select 1 from jsonb_array_elements(a.content->'specs') e
                where coalesce(e->>'value', '') ~ '(SA|AE|OM|EG|IQ)0[0-9][0-9A-Z]{5,}' or coalesce(e->>'label', '') ~ '(SA|AE|OM|EG|IQ)0[0-9][0-9A-Z]{5,}');
