#!/usr/bin/env node
// Session 16 (15 Dec 2026): Taager's photo and video ids for the products in a market-check queue, so the picture check
// (scripts/picture-check.py, scripts/picture-studio.py) can run on them before Duet checks prices. Read-only.
// Reads <data>/queue/<store>-ids.txt (product ids, comma or newline separated) and writes <data>/queue/<store>-media.json:
// { "<product id>": { "photos": ["<uuid>.jpg", ...], "videos": ["<uuid>.mp4", ...] } } from supplier_offers (images and
// videos hosted on media.taager.com, in Taager's order). No price or cost is exported.
// Usage: node queue-media-export.mjs <data dir> <store>
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const PROJECT = "skhtunkknshvolturqlm", [data, store] = process.argv.slice(2);
if (!data || !/^(sa|ae|om|eg|iq)$/.test(store || "")) { console.error("usage: <data dir> <store>"); process.exit(2); }
async function query(sql) {
  const r = await fetch(`https://api.supabase.com/v1/projects/${PROJECT}/database/query`, { method: "POST",
    headers: { authorization: "Bearer " + process.env.SUPABASE_ACCESS_TOKEN, "content-type": "application/json" }, body: JSON.stringify({ query: sql }) });
  const t = await r.text();
  if (!r.ok) throw Error(r.status + ": " + t.slice(0, 400));
  return JSON.parse(t);
}
const ids = [...new Set(readFileSync(join(data, "queue", `${store}-ids.txt`), "utf8").split(/[\s,]+/).filter(x => /^\d+$/.test(x)))];
const out = {};
for (let i = 0; i < ids.length; i += 200) {
  const part = ids.slice(i, i + 200).join(",");
  const rows = await query(`
    select o.product_id::text as pid,
           coalesce((select jsonb_agg(regexp_replace(m->>'src', '^https://media\\.taager\\.com/', '') order by (m->>'position')::int nulls last)
                       from jsonb_array_elements(coalesce(o.images, '[]'::jsonb)) m
                      where m->>'src' ~ '^https://media\\.taager\\.com/[^/]+$'), '[]'::jsonb) as photos,
           coalesce((select jsonb_agg(regexp_replace(v->>'url', '^https://media\\.taager\\.com/', ''))
                       from jsonb_array_elements(coalesce(o.videos, '[]'::jsonb)) v
                      where v->>'url' ~ '^https://media\\.taager\\.com/[^/]+\\.mp4$'), '[]'::jsonb) as videos
      from (select distinct on (product_id) product_id, images, videos from public.supplier_offers
             where store_code = '${store}' and product_id::text = any (string_to_array('${part}', ','))
             order by product_id, last_seen_at desc) o`);
  for (const r of rows) out[r.pid] = { photos: r.photos, videos: r.videos };
}
writeFileSync(join(data, "queue", `${store}-media.json`), JSON.stringify(out));
console.log(`${store}: ${ids.length} ids asked, ${Object.keys(out).length} found, ` +
  `${Object.values(out).filter(x => !x.photos.length).length} without a photo`);
