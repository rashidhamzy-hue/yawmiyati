#!/usr/bin/env node
// Writes a Claude session's answers (session mode, supabase/migrations/20261211570000_brain_session_mode.sql) into the
// database. Each answers file holds one answer or an array of them:
//   { "batch_id": "session_<uuid>", "custom_id": "r_123_0", "answer": { "content": [ ...blocks ] } }
//   { "batch_id": "...", "custom_id": "c_123_0", "answer": { "refused": "why the product cannot be sold" } }
// A file under control/ is one move: {"action":"start"|"publish"|"skip_research"|"reject"|"reword", ...} (brain_session_control).
// A file under revise/ holds rewritten live pages (brain_session_revise).
// Usage: node session-answers.mjs <file>...   (SUPABASE_ACCESS_TOKEN; one SQL call per file; an answer already
// written is left as it is, so sending a file twice changes nothing).
import { readFileSync } from "node:fs";

const PROJECT = "skhtunkknshvolturqlm";
const ID = /^session_[0-9a-f-]{36}$/, CUSTOM = /^[a-z]+_[0-9]+_[0-9]+$/;

export function answersOf(text) {
  const raw = JSON.parse(text), list = Array.isArray(raw) ? raw : [raw];
  for (const a of list) {
    if (!ID.test(String(a?.batch_id)) || !CUSTOM.test(String(a?.custom_id))) throw Error("bad batch_id/custom_id: " + JSON.stringify(a).slice(0, 120));
    const ans = a.answer;
    if (!ans || typeof ans !== "object" || !(Array.isArray(ans.content) || typeof ans.refused === "string")) throw Error("bad answer for " + a.custom_id);
  }
  return list;
}

/** One statement for a file: each answer as a dollar-quoted JSON literal with a tag that cannot occur inside it. */
export function sqlFor(list) {
  return "select count(*) filter (where ok) as written, count(*) as sent from (values " + list.map((a) => {
    const json = JSON.stringify(a.answer);
    let tag = "a"; while (json.includes("$" + tag + "$")) tag += "a";
    return `(public.brain_session_answer('${a.batch_id}', '${a.custom_id}', $${tag}$${json}$${tag}$::jsonb))`;
  }).join(", ") + ") v(ok)";
}

async function query(sql) {
  const r = await fetch(`https://api.supabase.com/v1/projects/${PROJECT}/database/query`, { method: "POST",
    headers: { authorization: "Bearer " + process.env.SUPABASE_ACCESS_TOKEN, "content-type": "application/json" }, body: JSON.stringify({ query: sql }) });
  const t = await r.text();
  if (!r.ok) throw Error(r.status + ": " + t.slice(0, 400));
  return JSON.parse(t);
}

export function controlSql(text) {
  const c = JSON.parse(text);
  if (!["start", "publish", "publish_for_studio", "skip_research", "reject", "reword"].includes(c?.action) || !/^(sa|ae|om|eg|iq)$/.test(String(c?.store))) throw Error("bad control file");
  const json = JSON.stringify(c);
  let tag = "c"; while (json.includes("$" + tag + "$")) tag += "c";
  return `select public.brain_session_control($${tag}$${json}$${tag}$::jsonb) as result`;
}

/**
 * revise/<store>/<name>.json: rewritten live pages, an array of {"store","listing_id","content","reviewed"?}
 * (brain_session_revise, 20261212110000). Sent 15 pages per call; each page is saved or refused on its own.
 */
export function reviseBatches(text, size = 15) {
  const raw = JSON.parse(text), list = Array.isArray(raw) ? raw : [raw];
  for (const x of list) if (!/^(sa|ae|om|eg|iq)$/.test(String(x?.store)) || !/^[0-9a-f-]{36}$/.test(String(x?.listing_id)) || !x.content || typeof x.content !== "object" || Array.isArray(x.content)) throw Error("bad page in a revise file: " + JSON.stringify(x).slice(0, 120));
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}
export function reviseSql(batch) {
  return "select listing_id, r from (values " + batch.map((x) => {
    const json = JSON.stringify({ store: x.store, listing_id: x.listing_id, content: x.content, reviewed: x.reviewed === true });
    let tag = "v"; while (json.includes("$" + tag + "$")) tag += "v";
    return `('${x.listing_id}', public.brain_session_revise($${tag}$${json}$${tag}$::jsonb))`;
  }).join(", ") + ") v(listing_id, r)";
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const files = process.argv.slice(2).filter((f) => f.endsWith(".json"));
  let bad = 0;
  for (const f of files) {
    try {
      if (/(^|\/)revise\//.test(f)) {
        let ok = 0; const failed = [];
        for (const batch of reviseBatches(readFileSync(f, "utf8"))) for (const row of await query(reviseSql(batch))) { if (row.r?.updated === 1) ok++; else failed.push(row.listing_id + ": " + (row.r?.error ?? "?")); }
        console.log(`${f}: ${ok} pages saved, ${failed.length} refused` + (failed.length ? "\n  " + failed.slice(0, 40).join("\n  ") : ""));
        if (failed.length) bad++;
        continue;
      }
      if (/(^|\/)control\//.test(f)) { const [row] = await query(controlSql(readFileSync(f, "utf8"))); console.log(`${f}: ${JSON.stringify(row.result)}`); continue; }
      const list = answersOf(readFileSync(f, "utf8"));
      const [row] = await query(sqlFor(list));
      console.log(`${f}: ${row.written} written of ${row.sent}`);
    } catch (e) { bad++; console.log(`FAILED ${f}: ${String(e).slice(0, 300)}`); }
  }
  console.log(`${files.length} files, ${bad} failed`);
  process.exit(bad ? 1 : 0);
}
