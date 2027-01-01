#!/usr/bin/env node
// 1. A product that is gone answers 410 with products to choose instead, one that moved 301, one out of stock 200; a visitor who leaves breaks no other page.
// 2. How long does the first HTML wait when the database is far away and this Cloudflare location has nothing kept? Measured on a built copy with made-up data.
//   EDGE_TOOLS=<folder with wrangler> SLOW_MS=600 node scripts/first-html.mjs      nothing live is asked
import { rmSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { storeCopy } from "./store-copy.mjs";
const store = storeCopy("first-html", 8797), PORT = 8798, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), PAGES = ["/sa", "/sa/c/kitchen", "/sa/offers"], ROUNDS = Number(process.env.ROUNDS ?? 5);
const middle = (x) => x.sort((a, b) => a - b)[Math.floor(x.length / 2)];
try {
  store.run("node", ["scripts/local-shop/make-case-fixtures.mjs"]);
  store.standIn(); store.build();
  const first = await store.serve(PORT, "souqhana.com"), see = async (path, want) => { const r = await fetch(`http://127.0.0.1:${PORT}${path}`, { redirect: "manual" }), t = await r.text(), ok = want(r, t); console.log(`${ok ? "ok    " : "NOT OK"} ${path} ${r.status}`); if (!ok) process.exitCode = 1; };
  const tiles = (t) => new Set(t.match(/href="\/sa\/p\/[^"]+"/g) ?? []).size;
  for (const m of ["sa", "eg"]) await see(`/${m}/p/case-gone`, (r, t) => r.status === 410 && t.includes("data-similar-in-stock") && (m !== "sa" || tiles(t) >= 2));
  await see("/sa/p/case-moved", (r) => r.status === 301 && /case-video$/.test(r.headers.get("location")));
  await see("/sa/p/case-out-of-stock", (r, t) => r.status === 200 && t.includes("OutOfStock"));
  await see("/sa/p/never-was-here", (r, t) => r.status === 404 && !t.includes("data-similar-in-stock"));
  if (process.env.SHOTS) {
    const { chromium } = createRequire(import.meta.url)("playwright"), b = await chromium.launch();
    for (const w of [360, 390, 1280]) { const p = await b.newPage({ viewport: { width: w, height: 800 }, deviceScaleFactor: w < 1000 ? 2 : 1 }), faults = []; p.on("pageerror", (e) => faults.push(String(e).slice(0, 200))); await p.goto(`http://127.0.0.1:${PORT}/sa/p/case-gone`, { waitUntil: "load" }); await p.mouse.move(5, 5); await p.waitForTimeout(4000);
      const o = await p.evaluate(() => ({ tiles: document.querySelectorAll("[data-similar-in-stock] a[href*='/p/']").length, wide: document.documentElement.scrollWidth > innerWidth })); console.log(w, JSON.stringify(o), faults.join("; ")); if (!o.tiles || o.wide || faults.length) process.exitCode = 1; await p.screenshot({ path: join(process.env.SHOTS, `gone-${w}.png`), fullPage: true }); }
    await b.close();
  }
  store.end(first); await sleep(800);
  const took = Object.fromEntries(PAGES.map((p) => [p, []]));
  for (let i = 0; i <= ROUNDS; i++) {
    for (const p of PAGES) {
      // A Worker that has just started, in a location with nothing kept; the bucket is the only thing that stays.
      rmSync(join(store.work, "state-" + PORT, "v3", "cache"), { recursive: true, force: true });
      const shop = await store.serve(PORT, "souqhana.com"), t = Date.now(), r = await fetch(`http://127.0.0.1:${PORT}${p}`, { redirect: "manual" }), body = await r.text();
      if (r.status !== 200 || body.length < 5000) throw new Error(`${p}: ${r.status}, ${body.length} characters`);
      if (i) took[p].push(Date.now() - t); // the first round only fills the bucket
      await sleep(2500); store.end(shop); await sleep(800);
    }
  }
  // Visitors who leave must not break the page of another (shared-read.ts): 120 pages at once on a Worker that has just started, a third cut off early.
  rmSync(join(store.work, "state-" + PORT, "v3", "cache"), { recursive: true, force: true });
  await store.serve(PORT, "souqhana.com");
  let bad = 0, whole = 0;
  for (let wave = 0; wave < 3; wave++) await Promise.all(Array.from({ length: 40 }, async (_, i) => {
    const leave = i % 3 === 0;
    try { const r = await fetch(`http://127.0.0.1:${PORT}${PAGES[i % 4 % 3]}`, { redirect: "manual", signal: AbortSignal.timeout(leave ? 150 : 25000) }), t = await r.text(); if (r.status === 200 && t.includes("</html>")) whole++; else bad++; }
    catch { if (!leave) bad++; }
  }));
  console.log(`visitors who leave: ${whole} whole pages, ${bad} broken`);
  if (bad) process.exitCode = 1;
  for (const p of PAGES) console.log(`${p}: ${middle(took[p])} ms (${took[p].join(", ")})`);
} finally { store.stop(); }
