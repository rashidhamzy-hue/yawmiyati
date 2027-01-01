#!/usr/bin/env node
// The database stops, and the shopper's Cloudflare location has nothing kept: do the offers and the product lists still answer, from the last good copy in our bucket?
// Until 1 January 2027 they did not: the built Worker never got its bucket, and a unit test cannot see that, because it hands the bucket over itself.
//   EDGE_TOOLS=<folder with wrangler> node scripts/outage-proof.mjs     on a built copy with made-up data; nothing live is asked
import { rmSync } from "node:fs";
import { join } from "node:path";
import { storeCopy } from "./store-copy.mjs";
const store = storeCopy("outage", 8795), PORT = 8796, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const ask = async (when, path, want) => {
  const r = await fetch(`http://127.0.0.1:${PORT}${path}`, { redirect: "manual" }), t = await r.text(), ok = want(r, t);
  if (!ok) bad++;
  console.log(`${ok ? "ok    " : "NOT OK"} ${when}: ${path} ${r.status}, ${t.length} characters, copy: ${r.headers.get("x-yawmiyati-copy") ?? "-"}`);
};
const LISTS = ["/api/public/offers?store=sa", "/api/public/catalog?store=sa&offset=0&limit=50"], good = (r, t) => r.status === 200 && t.length > 100;
try {
  store.run("node", ["scripts/local-shop/make-case-fixtures.mjs"]);
  const database = store.standIn(); store.build();
  let shop = await store.serve(PORT, "souqhana.com");
  for (const p of LISTS) await ask("database up", p, good);
  await sleep(3000); store.end(shop); store.end(database); await sleep(3000);
  rmSync(join(store.work, "state-" + PORT, "v3", "cache"), { recursive: true, force: true });
  shop = await store.serve(PORT, "souqhana.com");
  for (const p of LISTS) await ask("database stopped, new location", p, good);
  await ask("database stopped, new location", "/sa", (r) => r.status === 200);
} finally { store.stop(); }
if (bad) { console.error("FAILED: " + bad); process.exit(1); }
console.log("PASSED");
