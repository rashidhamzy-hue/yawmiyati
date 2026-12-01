-- 1 Dec 2026: four Saudi products were shown in the wrong section. The keyword guess counted an accessory or a supplier
-- category ("with a bag" -> fashion, "toys" -> kids) and the page writer repeated the guess. Code now corrects both
-- (selection.ts mapCategory, prompts.ts "category" rule). This moves the four live products, in the published row and
-- in the approved page they were published from, so a later republish keeps the right section.
--   SA0301010000     camping chair that folds into a bag   fashion  -> home
--   SA010MECRO20099  digital microscope                    organize -> kids
--   SA050202QIE899   fitness trampoline                    kids     -> wellness
--   SA050701OBD799   electronic boxing trainer             kids     -> wellness
with fix(sku, cat) as (values ('SA0301010000', 'home'), ('SA010MECRO20099', 'kids'),
                              ('SA050202QIE899', 'wellness'), ('SA050701OBD799', 'wellness')),
moved as (
  update public.brain_listings b set category = f.cat, updated_at = now()
    from fix f
   where b.store_code = 'sa' and b.sku = f.sku and b.category is distinct from f.cat
  returning b.run_id, b.taager_product_id, b.taager_variant_id, f.cat
)
update public.brain_product_analysis a
   set category = m.cat,
       content = case when jsonb_typeof(a.content) = 'object' then jsonb_set(a.content, '{category}', to_jsonb(m.cat)) else a.content end
  from moved m
 where a.run_id = m.run_id and a.product_id = m.taager_product_id and a.variation_id = m.taager_variant_id;
