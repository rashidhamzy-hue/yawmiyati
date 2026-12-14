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

// Session 13b: the market comparison of the most visible products (150 in Saudi, 30 in each smaller store) against
// the cheapest IDENTICAL item another shop sells, from the saved shop prices (market_price_evidence: web search by
// sessions and the nightly reseller read). Door totals: ours = price + our delivery fee unless delivery is inside
// the price; theirs = price + the delivery fee the shop states (0 when it states none, which flatters the shop).
// Written as a table with links to integrity/market.md. Prices only, never a cost.
const M = { sa: { fee: 2800, perUsd: 3.75, d: 2, top: 150 }, ae: { fee: 1900, perUsd: 3.6725, d: 2, top: 30 }, om: { fee: 3000, perUsd: 0.3845, d: 3, top: 30 },
  eg: { fee: 10000, perUsd: 48, d: 2, top: 30 }, iq: { fee: 7000000, perUsd: 1310, d: 3, top: 30 } };
let md = "# Market comparison of the most visible products (door totals in US dollars)\n\n";
for (const store of ["sa", "ae", "om", "eg", "iq"]) {
  const m = M[store], usd = (v) => "$" + (Number(v) / 10 ** m.d / m.perUsd).toFixed(2);
  const rows = await query(`
    with top as (select (c->>'listing_id')::uuid listing_id, row_number() over (order by (c->>'rank')::numeric desc nulls last) n
                   from public.public_snapshot s, jsonb_array_elements(s.catalog) c where s.store_code = '${store}'),
    mine as (select t.n, b.listing_id, b.sku, b.page->>'title' as title, p.slug,
                    b.price_minor + case when coalesce((b.pricing->>'delivery_included')::boolean, false) then 0 else ${m.fee} end as door
               from top t join public.brain_listings b on b.store_code = '${store}' and b.listing_id = t.listing_id
               left join public.public_snapshot_pages p on (p.store_code, p.listing_id) = (b.store_code, b.listing_id) where t.n <= ${m.top}),
    ev as (select m.listing_id, e.retailer, e.url, e.source, e.seen_at::date as seen, e.delivery_minor, e.price_minor + greatest(coalesce(e.delivery_minor, 0), 0) as sdoor,
                  row_number() over (partition by m.listing_id order by e.price_minor + greatest(coalesce(e.delivery_minor, 0), 0)) r
             from mine m join public.market_price_evidence e on e.store_code = '${store}' and e.sku = m.sku and e.match = 'exact' and e.credible and e.price_minor > 0
              and coalesce(e.confidence, 1) >= 0.6 and e.source is distinct from 'taager_reseller' and e.url !~* '^https?://([a-z0-9-]+[.])*souqwaffar[.]com/')
    select m.n, m.title, m.slug, m.door, e.retailer, e.url, e.source, e.seen, e.sdoor, e.delivery_minor
      from mine m left join ev e on e.listing_id = m.listing_id and e.r = 1 order by m.n`);
  const withSeller = rows.filter((r) => r.sdoor != null), dearer = withSeller.filter((r) => Number(r.door) > Number(r.sdoor) * 1.15);
  md += `## ${store.toUpperCase()}: ${rows.length} products, ${withSeller.length} with an identical item at another shop, ${dearer.length} more than 15% dearer at the door\n\n`;
  md += "| # | Product | Our door total | Cheapest identical | Their door total | Difference | Seen |\n|---|---|---|---|---|---|---|\n";
  for (const r of rows) {
    const pct = r.sdoor != null ? Math.round((Number(r.door) / Number(r.sdoor) - 1) * 100) : null;
    md += `| ${r.n} | [${String(r.title).replace(/\|/g, " ")}](https://yawmiyati.shop/${store}/p/${r.slug ?? ""}) | ${usd(r.door)} | ${r.sdoor != null ? `[${String(r.retailer).replace(/\|/g, " ")}](${r.url})` : "none found"} | `
      + `${r.sdoor != null ? usd(r.sdoor) + (r.delivery_minor == null || Number(r.delivery_minor) === 0 ? " (no delivery fee stated)" : "") : ""} | ${pct == null ? "" : (pct > 0 ? "+" : "") + pct + "%" + (pct > 15 ? " **dearer**" : "")} | ${r.seen ?? ""} |\n`;
  }
  md += "\n";
  console.log(`${store}: market table ${rows.length} rows, ${withSeller.length} with a seller, ${dearer.length} over 15%`);
}
writeFileSync(join(out, "integrity", "market.md"), md);
