-- 9 Dec 2026: a photo with descriptive text only may lead when no clean photo can (bundles.ts orderPictures). This
-- applies the same rule to the pages of today's session builds that were held for "no photo fit to lead": where the
-- picture check judged a text photo to show the whole product (main = true), it leads; promo photos stay dropped.
update public.brain_product_analysis a
   set content = jsonb_set(a.content, '{pictures}', (a.content->'pictures') || jsonb_build_object(
         'order', x.lead || coalesce((select jsonb_agg(v->'id') from jsonb_array_elements(a.content->'pictures'->'verdicts') v
                                       where v->>'kind' in ('clean', 'text') and not (x.lead @> jsonb_build_array(v->'id'))), '[]'::jsonb),
         'main_ok', true, 'needs_owner_look', false, 'text_lead', true)),
       updated_at = now()
  from (select a2.run_id, a2.product_id, a2.variation_id,
               (select jsonb_agg(v->'id' order by (v->>'best')::boolean is true desc) from jsonb_array_elements(a2.content->'pictures'->'verdicts') v
                 where v->>'kind' = 'text' and (v->>'main')::boolean) as lead
          from public.brain_product_analysis a2
          join public.brain_runs r on r.id = a2.run_id and (r.summary->'build'->>'session')::boolean
         where a2.stage = 'selected' and a2.owner_decision is null and a2.content->'pictures'->>'main_ok' = 'false') x
 where (a.run_id, a.product_id, a.variation_id) = (x.run_id, x.product_id, x.variation_id)
   and x.lead is not null and jsonb_array_length(x.lead) > 0
   and not exists (select 1 from jsonb_array_elements(a.content->'pictures'->'verdicts') v where v->>'kind' = 'clean' and (v->>'main')::boolean);
