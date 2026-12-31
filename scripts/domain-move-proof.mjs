/**
 * The proof of a move to another domain (owner, 30 Dec 2026, docs/handoff/DOMAIN-MOVE.md): a copy of the store on one invented domain moves to a
 * second invented domain, in the two real steps ("answers", then "moved"), in Cloudflare's own runtime with a real browser that keeps its storage.
 *
 *   EDGE_TOOLS=<folder with wrangler installed> node scripts/domain-move-proof.mjs      needs bun, openssl, playwright; no network
 */
import { readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import { createRequire } from "node:module";
import { join } from "node:path";
import { storeCopy } from "./store-copy.mjs";

const require = createRequire(import.meta.url), { nameAr, nameLatin } = require("./brand-value.cjs");
const OLD = "first-shop.example", NEW = "second-shop.example", STORES = ["sa", "ae", "om", "eg", "iq"], P = { [OLD]: 8792, [NEW]: 8793 };
const store = storeCopy("move-proof", 54396), { copy, data, run } = store, problems = [], bad = (where, what) => problems.push(`${where}: ${what}`);
const same = (where, got, want) => { if (got !== want) bad(where, `${JSON.stringify(got)} instead of ${JSON.stringify(want)}`); };
const config = join(copy, "supabase/functions/_shared/brand.ts");
const stage = (name) => { const s = readFileSync(config, "utf8"), next = s.replace(/^ {2}move: \{ to: "[^"]*", stage: "\w+" \}/m, `  move: { to: "${NEW}", stage: "${name}" }`); if (next === s) throw new Error("the setting was not found"); writeFileSync(config, next); run("bun", ["scripts/check-brand.ts", "--write"]); run("bun", ["scripts/check-brand.ts", "--check"]); store.build(); };
// A busy test machine can make the store answer an honest "try again" (503). A visitor's browser tries again, and so does this: a 503 that stays is still a failure.
const ask = async (host, path, init = {}) => { for (let n = 0; ; n++) { const a = await fetch(`http://127.0.0.1:${P[host]}${path}`, { redirect: "manual", ...init }); if (a.status !== 503 || n === 3) return a; console.log(`503 on ${host}${path}, asked again (${n + 1})`); await a.arrayBuffer(); await new Promise((r) => setTimeout(r, 1500)); } };
const each = async (work) => { const left = [...PATHS]; await Promise.all(Array.from({ length: 6 }, async () => { for (let p; (p = left.shift()); ) await work(p); })); };
const PATHS = ["/", "/sitemap.xml", "/robots.txt", "/llms.txt", "/admin", "/admin/orders", "/site-that-never-was", ...STORES.flatMap((m) => ["", "/c/kitchen", "/p/case-video", "/p/case-video?utm_source=x&utm_content=%D8%A3", "/p/no-such-product", "/offers", "/offers/today", "/search?q=%D9%85%D8%B7%D8%A8%D8%AE", "/cart", "/checkout",
  `/order/${m.toUpperCase()}-1000001`, "/info/help", "/info/shipping-returns"].map((p) => `/${m}${p}`)), ...STORES.flatMap((m) => [`/sitemaps/${m}.xml`, `/feeds/meta-${m}.xml`, `/api/store-facts/${m}.json`])];
try {
  // One small change of the domain first, so that neither address is the real one.
  run("bun", ["scripts/check-brand.ts", "--rename", nameAr, nameLatin, OLD]);
  run("node", ["scripts/local-shop/make-case-fixtures.mjs"]);
  store.standIn();

  const { chromium } = require("playwright");
  // The store always says https: a small front door per address, with a certificate of our own that the browser is told to accept.
  // Every request has a connection of its own (a kept one can be closed by the other side just as it is used again: an answer that never comes), and an answer
  // cut in the middle is cut for the browser too. Without both, one picture could keep a page "loading" for ever: the time-outs of 30 Dec 2026.
  const doors = Object.entries(P).map(([host, port]) => https.createServer({ key: readFileSync(store.key), cert: readFileSync(store.cert) }, (req, res) => {
    const plain = req.method === "GET" || req.method === "HEAD", go = (left) => {
      const up = http.request({ host: "127.0.0.1", port, path: req.url, method: req.method, headers: { ...req.headers, host, connection: "close" }, agent: false, timeout: 20000 }, (a) => {
        const { connection: _c, "keep-alive": _k, ...headers } = a.headers; res.writeHead(a.statusCode, headers); a.pipe(res); a.on("error", () => res.destroy()); a.on("close", () => { if (!a.complete) res.destroy(); });
      });
      up.on("timeout", () => up.destroy(new Error("no answer in 20 seconds")));
      up.on("error", (e) => { if (res.destroyed) return; if (res.headersSent) { res.destroy(); return; } if (plain && left) { console.log(`the front door asked again for ${host}${req.url}: ${e.message}`); setTimeout(() => go(left - 1), 300); return; } res.writeHead(502); res.end(); });
      res.on("close", () => { if (!res.writableFinished) up.destroy(); });
      if (plain) up.end(); else req.pipe(up);
    };
    go(2);
  }).listen(port + 10, "127.0.0.1"));
  // Everything but the two addresses goes to a door that is not there: the test never leaves this machine.
  const browser = await chromium.launch({ proxy: { server: "http://127.0.0.1:9", bypass: "*.example" }, args: ["--ignore-certificate-errors", `--host-resolver-rules=${Object.entries(P).map(([h, p]) => `MAP ${h}:443 127.0.0.1:${p + 10}`).join(",")}`] });
  const visitor = async () => { const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, ignoreHTTPSErrors: true, locale: "ar" }); ctx.setDefaultNavigationTimeout(60000); return { ctx, page: await ctx.newPage() }; };
  const rows = JSON.parse(readFileSync(join(data, "public_catalog.sa.0.json"), "utf8")), row = rows.find((r) => r.slug === "case-video");
  const cart = JSON.stringify({ lines: [{ kind: "item", listing_id: row.listing_id, slug: row.slug, title: row.title, image: row.image, quantity: 2 }] });
  const fill = (page) => page.evaluate((c) => { localStorage.setItem("yawmiyati.cart.v1.sa", c); localStorage.setItem("yawmiyati.store", "sa"); }, cart);

  // Step 1: both answer, the old one is still the address.
  stage("answers");
  let servers = await Promise.all([store.serve(P[OLD], OLD), store.serve(P[NEW], NEW)]);
  const before = {};
  await each(async (path) => { const a = await ask(OLD, path); before[path] = a.status; same("answers " + path, (await ask(NEW, path)).status, a.status); });
  const early = await ask(NEW, "/sa/info/help"), earlyHtml = await early.text();
  same("answers: the new address is not indexed", early.headers.get("x-robots-tag")?.includes("noindex"), true);
  if (!earlyHtml.includes(`rel="canonical" href="https://${OLD}/sa/info/help"`)) bad("answers", "a page of the new address does not name the old one as its address");
  const came = await visitor(), stayed = await visitor(), clean = await visitor();
  await came.page.goto(`https://${OLD}/sa`); await fill(came.page);
  // A visitor who leaves with something in the cart, by an ordinary step to another page.
  await came.page.goto(`https://${OLD}/sa/info/help`);
  await clean.page.goto(`https://${OLD}/sa`);
  const noted = async (v) => (await v.ctx.cookies(`https://${OLD}`)).some((c) => c.name === "ym_carry");
  same("answers: a browser with a cart is noted", await noted(came), true);
  same("answers: a browser without one is not", await noted(clean), false);
  // Somebody whose last visit was before step 1: a cart, and no note.
  await stayed.page.goto(`https://${OLD}/robots.txt`); await fill(stayed.page);
  // They close the page before the servers go: a page still loading while its server is switched off is not part of the move.
  for (const v of [came, stayed, clean]) await v.page.goto("about:blank");
  servers.forEach(store.end);

  // Step 2: the new one is the address.
  stage("moved");
  servers = await Promise.all([store.serve(P[OLD], OLD), store.serve(P[NEW], NEW)]);
  await each(async (path) => {
    const a = await ask(OLD, path);
    if (path.startsWith("/api/")) { same("moved " + path, a.status, before[path]); return; }
    same("moved " + path, a.status, 301);
    same("moved " + path, a.headers.get("location"), `https://${NEW}${path}`);
    const b = await ask(NEW, path);
    same("new " + path, b.status, before[path]);
    const text = await b.text();
    if (text.includes(OLD)) { const at = text.replaceAll(`"${OLD}"`, "").indexOf(OLD); if (at >= 0) bad("new " + path, "still names the old address: " + text.replaceAll(`"${OLD}"`, "").slice(Math.max(0, at - 60), at + 60)); }
    if (/^\/(sitemap|llms|feeds)/.test(path) && b.status === 200 && !text.includes(`https://${NEW}/`)) bad("new " + path, "does not name the new address");
    if (/^\/sa\/(info\/help|p\/case-video)$/.test(path) && !text.includes(`rel="canonical" href="https://${NEW}${path}"`)) bad("new " + path, "canonical address is not the new one");
  });
  // A page left open on the old address goes on working.
  same("moved: the old address still answers an open page", (await ask(OLD, "/api/public/catalog?store=sa")).status, 200);
  if ([301, 302, 307, 308].includes((await ask(OLD, "/api/meta/events", { method: "POST", body: "{}" })).status)) bad("moved", "a sent message was redirected");
  // An old order link, opened in a chat.
  await clean.page.goto(`https://${OLD}/sa/order/SA-1000001`);
  same("moved: an old order link", clean.page.url(), `https://${NEW}/sa/order/SA-1000001`);
  // The cart comes along, once, and the address is clean.
  // The small page in between replaces itself at once, so it is not waited for: what counts is where she arrives (30 Dec 2026, one run in CI waited 30 seconds for it).
  const left = came.page.goto(`https://${OLD}/sa/cart?utm_source=x#top`, { waitUntil: "commit" }).catch(() => null);
  await came.page.waitForURL(`https://${NEW}/**`, { waitUntil: "commit" }); await left;
  // Where she ends is read once the page shows her cart (or after 30 seconds without it, which the lines below then report).
  await came.page.locator("main", { hasText: row.title.slice(0, 12) }).waitFor({ timeout: 30000 }).catch(() => {}); await came.page.waitForTimeout(1200);
  same("moved: where she ends", came.page.url(), `https://${NEW}/sa/cart?utm_source=x#top`);
  same("moved: her cart", await came.page.evaluate(() => localStorage.getItem("yawmiyati.cart.v1.sa")).then((v) => JSON.parse(v ?? "{}").lines?.[0]?.quantity), 2);
  if (!(await came.page.locator("main").innerText()).includes(row.title.slice(0, 12))) bad("moved", "the cart page does not show her product");
  same("moved: the note is gone", await noted(came), false);
  // What she does afterwards on the new address is never overwritten.
  await came.page.evaluate(() => localStorage.setItem("yawmiyati.cart.v1.sa", JSON.stringify({ lines: [] })));
  await came.page.goto(`https://${OLD}/sa/info/help`);
  same("moved: her emptied cart stays empty", await came.page.evaluate(() => localStorage.getItem("yawmiyati.cart.v1.sa")), JSON.stringify({ lines: [] }));
  // The honest loss.
  await stayed.page.goto(`https://${OLD}/sa/cart`);
  same("moved: who did not visit during step 1 arrives, without her cart", stayed.page.url() + "|" + (await stayed.page.evaluate(() => localStorage.getItem("yawmiyati.cart.v1.sa"))), `https://${NEW}/sa/cart|null`);
  await browser.close(); doors.forEach((d) => d.close());
  if (problems.length) { console.error([...new Set(problems)].slice(0, 60).join("\n")); console.error(`\nThe move is not right: ${problems.length} problem(s).`); process.exitCode = 1; }
  else console.log(`Moved from ${OLD} to ${NEW}: ${PATHS.length} addresses answer as before on the new one, each old page redirects once and for good to the same page; the cart came along.`);
} finally { store.stop(); }
