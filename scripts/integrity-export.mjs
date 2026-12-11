#!/usr/bin/env node
// Session 13 (catalogue integrity): writes, for each store, what a duplicate and main-picture audit needs to
// <out>/integrity/<store>.json on the branch "brain-session": every listing (title, Taager name and ids, section, price,
// Taager's minimum, picture ids in order, whether it is shown) plus the shown catalogue order and the live sets.
// Session 13b: also Taager's full photo list and texts, and the page, for the gallery and page-fact audits.
// Read-only. It never writes a supplier cost: Taager's minimum selling price is public to every Taager merchant, the
// cost is not exported. Usage: node integrity-export.mjs <out dir>   (all five stores, one after another)
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const PROJECT = "skhtunkknshvolturqlm", out = process.argv[2];
if (!out) { console.error("an output folder is required"); process.exit(2); }
async function query(sql) {
  const r = await fetch(`https://api.supabase.com/v1/projects/${PROJECT}/database/query`, { method: "POST",
    headers: { authorization: "Bearer " + process.env.SUPABASE_ACCESS_TOKEN, "content-type": "application/json" }, body: JSON.stringify({ query: sql }) });
  const t = await r.text();
  if (!r.ok) throw Error(r.status + ": " + t.slice(0, 400));
  return JSON.parse(t);
}
mkdirSync(join(out, "integrity"), { recursive: true });
for (const store of ["sa", "ae", "om", "eg", "iq"]) {
  const listings = [];
  for (let offset = 0; ; offset += 100) {
    const rows = await query(`
      select l.listing_id as id, l.sku, l.taager_product_id as pid, l.taager_variant_id as vid, l.category as cat,
             l.price_minor as price, l.paused->>'kind' as paused, l.published_at as published,
             l.page->>'title' as title, l.page->>'subtitle' as subtitle, l.page->'in_box' as in_box,
             (select jsonb_agg(m->>'id') from jsonb_array_elements(l.media) m) as media,
             (select jsonb_agg(m->>'alt') from jsonb_array_elements(l.media) m) as alts,
             l.extras->'quantity_offers' as deals, l.extras->'bundle' as bundle,
             t.name as tname, t.item_type as ttype, t.orderable, (t.financials->>'price')::numeric as tmin,
             t.listing->>'thumbnail' as tthumb,
             (select jsonb_agg(replace(i, 'https://media.taager.com/', '')) from jsonb_array_elements_text(t.detail->'variant'->'images') i) as timages,
             t.detail->'variant'->>'description' as tdesc, t.detail->'variant'->>'specifications' as tspecs,
             t.detail->'variant'->>'howToUse' as thow, t.detail->'variant'->'attributes' as tattrs,
             l.page - 'seo' - 'tags' as page, l.extras->'main_picture_ok' as main_ok, l.paused->'seen' as seen, t.listing->'stockAvailability' as stock, t.listing->'attributes' as attrs,
             p.slug, (p.listing_id is not null) as shown,
             (select c.head_listing_id from public.public_snapshot_colours c where (c.store_code, c.listing_id) = (l.store_code, l.listing_id)) as colour_head
        from public.brain_listings l
        left join public.taager_catalog t on (t.market, t.sku) = (l.store_code, l.sku)
        left join public.public_snapshot_pages p on (p.store_code, p.listing_id) = (l.store_code, l.listing_id)
       where l.store_code = '${store}'
       order by l.listing_id limit 100 offset ${offset}`);
    listings.push(...rows);
    if (rows.length < 100) break;
  }
  const [snap] = await query(`
    select built_at, store_offers, daily_offers,
           (select jsonb_agg(jsonb_build_object('id', c->>'listing_id', 'slug', c->>'slug', 'rank', c->'rank', 'image', c->>'image',
                   'price', c->>'price_minor', 'was', c->>'was_price_minor', 'sale', c->>'sale_price_minor', 'cats', c->'approved_category_slugs',
                   'is_new', c->'is_new', 'trending', c->'trending', 'offer', c->'offer', 'free_delivery', c->'free_delivery'))
              from jsonb_array_elements(catalog) c) as catalog
      from public.public_snapshot where store_code = '${store}'`);
  writeFileSync(join(out, "integrity", store + ".json"), JSON.stringify({ store, listings, snapshot: snap ?? null }));
  console.log(`${store}: ${listings.length} listings, ${snap?.catalog?.length ?? 0} shown`);
}
