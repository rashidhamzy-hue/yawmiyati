#!/usr/bin/env node
// How long the price step of an order takes on the real database, asked the way the order function asks: through Supabase's address, with the service
// key. READ ONLY: order_basket reads; no order is made or sent, nothing is kept. Never more than 5 at the same time. Prints milliseconds, never a price.
// Started by hand: workflow "Order speed (live)". Not beside a nightly run, a sync or a live check (docs/handoff/ORDER-SPEED.md).
const PROJECT = "skhtunkknshvolturqlm", STORES = ["om", "ae", "iq", "eg", "sa"], MOST = 5, ROUNDS = 6;
if (process.env.PROJECT !== PROJECT || !process.env.SUPABASE_ACCESS_TOKEN) throw Error("only for this project, with its token");
const admin = async (path, init) => { const r = await fetch(`https://api.supabase.com/v1/projects/${PROJECT}/${path}`, { ...init, headers: { authorization: "Bearer " + process.env.SUPABASE_ACCESS_TOKEN, "content-type": "application/json" } }); if (!r.ok) throw Error(path.split("?")[0] + " " + r.status); return r.json(); };
const keys = await admin("api-keys?reveal=true"), key = (keys.find((x) => x.name === "service_role" && x.api_key) ?? keys.find((x) => x.type === "secret" && x.api_key))?.api_key;
if (!key) throw Error("no API key");
const ids = Object.fromEntries((await admin("database/query", { method: "POST", body: JSON.stringify({ query: "select store_code, (array_agg(listing_id order by md5(slug)))[1:60] as ids from public.public_snapshot_pages group by 1" }) })).map((r) => [r.store_code, r.ids]));
const ask = async (fn, args) => { const t = performance.now(), r = await fetch(`https://${PROJECT}.supabase.co/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: key, ...(key.startsWith("ey") ? { authorization: "Bearer " + key } : {}), "content-type": "application/json" }, body: JSON.stringify(args) });
  const v = await r.json(); if (!r.ok) throw Error(fn + " " + r.status); return { ms: Math.round(performance.now() - t), v }; };
const mid = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
const basket = async (s, i) => { const want = [ids[s][(i * 2) % ids[s].length], ids[s][(i * 2 + 1) % ids[s].length]], a = await ask("order_basket", { p_store: s, p_listing_ids: want, p_bundle_ids: [] }); if (a.v?.catalog?.length < 1) throw Error(s + ": no products"); return a.ms; };
const road = []; for (let i = 0; i < 9; i++) road.push((await ask("order_attempt_state", { p_store: "om", p_event_id: crypto.randomUUID(), p_phone_hash: "0".repeat(64) })).ms);
console.log(`the road there and back with an almost empty question: ${mid(road)} ms (it is in every number below)`);
for (const s of STORES) { const t = []; for (let i = 0; i < 6; i++) t.push(await basket(s, i)); console.log(`${s}: one at a time, two products: first ${t[0]} ms, then ${t.slice(1).join(", ")} ms`); }
const all = []; for (let r = 0; r < ROUNDS; r++) { const t0 = performance.now(), t = await Promise.all(Array.from({ length: MOST }, (_, i) => basket("sa", r * MOST + i))); all.push(...t); console.log(`sa: ${MOST} at the same time: ${t.join(", ")} ms; all done after ${Math.round(performance.now() - t0)} ms`); await new Promise((f) => setTimeout(f, 1000)); }
console.log(`sa, ${MOST} at the same time: middle ${mid(all)} ms, slowest ${Math.max(...all)} ms`);
