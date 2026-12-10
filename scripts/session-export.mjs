#!/usr/bin/env node
// Session mode: writes a store's live pages (not retired, with the content each was published from) to
// <out>/export/<store>/pages.json, for a Claude session to read on the branch "brain-session"
// (workflow "Brain session export"). Read-only: public.brain_session_export. Usage: STORE=sa node session-export.mjs <out dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const PROJECT = "skhtunkknshvolturqlm", store = process.env.STORE, out = process.argv[2];
if (!/^(sa|ae|om|eg|iq)$/.test(String(store)) || !out) { console.error("STORE=sa|ae|om|eg|iq and an output folder are required"); process.exit(2); }
async function query(sql) {
  const r = await fetch(`https://api.supabase.com/v1/projects/${PROJECT}/database/query`, { method: "POST",
    headers: { authorization: "Bearer " + process.env.SUPABASE_ACCESS_TOKEN, "content-type": "application/json" }, body: JSON.stringify({ query: sql }) });
  const t = await r.text();
  if (!r.ok) throw Error(r.status + ": " + t.slice(0, 400));
  return JSON.parse(t);
}
const pages = [];
for (let offset = 0; ; offset += 100) {
  const [row] = await query(`select public.brain_session_export('${store}', 100, ${offset}) as pages`);
  const part = row?.pages ?? [];
  pages.push(...part);
  if (part.length < 100) break;
}
mkdirSync(join(out, "export", store), { recursive: true });
writeFileSync(join(out, "export", store, "pages.json"), JSON.stringify(pages));
console.log(`${store}: ${pages.length} pages exported`);
