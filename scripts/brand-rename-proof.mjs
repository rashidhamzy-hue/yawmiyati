/**
 * The proof of a rename (owner, 30 Dec 2026): a copy of this repository is renamed to an invented name and an invented domain
 * with `check-brand.ts --rename`, built, and served in Cloudflare's own runtime on made-up store data that still holds the OLD
 * name (as the real database will). Then every page type of all five stores is opened in a browser, and every file a search
 * engine, an ad platform or an AI engine reads is fetched. The old name, its Latin form and the old domain must be in none of them.
 *
 *   EDGE_TOOLS=<folder with wrangler installed> node scripts/brand-rename-proof.mjs      needs bun, openssl, playwright; no network
 *   KEEP=1 leaves the copy and prints where it is. TESTS=1 also runs the unit tests in the renamed copy.
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { storeCopy } from "./store-copy.mjs";

const require = createRequire(import.meta.url), { nameAr, nameLatin, domain } = require("./brand-value.cjs"), OLD = { nameAr, nameLatin, domain };
// Invented on purpose so that nobody takes them for a proposal.
const NEW = { nameAr: "اسم مخترع", nameLatin: "Testname", domain: "testname.example" };
const STORES = ["sa", "ae", "om", "eg", "iq"], PORT = 8790;

/**
 * Technical names that hold the old word and that no customer reads (docs/handoff/BRAND-RENAME.md, section 4, says why each is harmless).
 * They are taken out before the search; anything else that is left is a failure.
 */
const TECHNICAL = [
  [/yawmiyati-market-options|mobile-yawmiyati-menu|data-yawmiyati-market/g, "ids and attributes inside the header"],
  [/yawmiyati-(?:product-page|order-bar|assistant-open)/g, "body classes the stylesheet reads"],
  [/yawmiyati:[a-z-]+/g, "browser event names"],
  [/yawmiyati[.-][a-z_-]+(?:[.:]v\d+)?(?:\.[a-z]{2})?\.?(?=["'`\\,)&])/g, "keys in the visitor's browser"],
  [/&quot;Yawmiyati Fallback&quot;|"Yawmiyati Fallback"|\\"Yawmiyati Fallback\\"/g, "the fallback font's internal name"],
];
const old = new RegExp([OLD.nameAr, "yawmiyati", OLD.nameLatin, OLD.domain.replaceAll(".", "\\.")].join("|"), "gi");
const leftovers = (text) => { const t = TECHNICAL.reduce((s, [re]) => s.replace(re, ""), text); return [...t.matchAll(old)].map((m) => t.slice(Math.max(0, m.index - 50), m.index + 50).replace(/\s+/g, " ")); };

const { copy, data, run, build, standIn, serve, stop } = storeCopy("brand-proof", 54397);
const problems = [], bad = (where, what) => problems.push(`${where}: ${what}`);

try {
  // 1. A copy, renamed with the real tool. The mail address, the accounts and a running domain move are chosen by the owner one by one (BRAND-RENAME.md,
  // section 1): here they get invented values, so that what is left of the old name is only what the tool should have changed.
  const config = join(copy, "supabase/functions/_shared/brand.ts"), today = readFileSync(config, "utf8");
  const chosen = today.replace(/^( {2}contact: )"[^"]*"/m, `$1"hello@${NEW.domain}"`).replace(/^( {2}move: )\{[^}]*\}/m, '$1{ to: "", stage: "off" }').replace(/^( {4}\{ network: "(\w+)", url: )"[^"]*"/gm, '$1"https://$2.example/shop"');
  if (chosen === today) throw new Error("the owner's own values were not found in the configuration");
  writeFileSync(config, chosen);
  run("bun", ["scripts/check-brand.ts", "--rename", NEW.nameAr, NEW.nameLatin, NEW.domain]);
  run("bun", ["scripts/check-brand.ts", "--write"]);
  console.log(run("bun", ["scripts/check-brand.ts", "--check"]).trim());

  // 2. Store data whose texts still hold the old name, as a page written before the rename does.
  run("node", ["scripts/local-shop/make-case-fixtures.mjs"]);
  let seeded = 0;
  for (const f of readdirSync(data).filter((n) => /^public_catalog_detail\.[a-z]{2}\.case-/.test(n))) {
    const page = JSON.parse(readFileSync(join(data, f), "utf8")), mark = (s) => (typeof s === "string" && s ? `${s} | ${OLD.nameAr}` : s);
    const walk = (v) => { if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) { if ((k === "title" || k === "description" || k === "subtitle" || k === "body") && typeof x === "string" && x) { v[k] = mark(x); seeded++; } else walk(x); } };
    walk(page);
    writeFileSync(join(data, f), JSON.stringify(page));
  }
  if (!seeded) throw new Error("no page text was marked with the old name, so the proof would prove nothing");

  // 3. Build and serve.
  build();
  standIn();
  await serve(PORT);
  const base = `http://127.0.0.1:${PORT}`;

  // 4. What machines read.
  const machine = ["/robots.txt", "/sitemap.xml", "/llms.txt", "/site.webmanifest", ...STORES.flatMap((m) => [`/sitemaps/${m}.xml`, `/feeds/google-${m}.xml`, `/feeds/meta-${m}.xml`, `/feeds/tiktok-${m}.xml`, `/api/store-facts/${m}.json`])];
  let read = 0;
  const own = {};
  for (const path of machine) {
    const answer = await fetch(base + path), text = await answer.text();
    if (answer.status !== 200) { if (!path.startsWith("/feeds/")) bad(path, "answers " + answer.status); else own[path] = answer.status; continue; }
    read++;
    for (const l of leftovers(text)) bad(path, l);
    if (path.startsWith("/sitemap") && !text.includes("https://" + NEW.domain)) bad(path, "does not name the new domain");
  }

  // 5. What people read, after the page has woken up: words, titles, share tags, structured data and every attribute.
  const { chromium } = require("playwright"), browser = await chromium.launch(), pages = [];
  let helper = 0;
  const line = (r) => ({ kind: "item", listing_id: r.listing_id, slug: r.slug, title: r.title, image: r.image, quantity: 1 });
  const all = ["/", "/?choose=1", "/kw", "/admin", "/admin/orders", "/admin/settings", ...STORES.flatMap((m) => ["", "/c/kitchen", "/offers", "/offers/today", "/search?q=مطبخ", "/p/case-video", "/p/case-one-picture", "/p/case-set", "/p/case-out-of-stock", "/p/no-such-product",
    "/cart?empty", "/cart", "/checkout", `/order/${m.toUpperCase()}-1000001`, "/info/help", "/info/about", "/info/privacy", "/info/terms", "/info/shipping-returns", "/no-such-page"].map((p) => `/${m}${p}`))];
  const worker = async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, locale: "ar" }), page = await ctx.newPage();
    await page.route((u) => u.hostname !== "127.0.0.1", (r) => r.abort());
    for (let path; (path = all.shift());) {
      const m = path.split("/")[1];
      await page.goto(base + "/robots.txt");
      await page.evaluate(() => localStorage.clear());
      if (/\/(cart|checkout)$/.test(path)) {
        const rows = JSON.parse(readFileSync(join(data, `public_catalog.${m}.0.json`), "utf8"));
        await page.evaluate(([k, v]) => localStorage.setItem(k, v), ["yawmiyati.cart.v1." + m, JSON.stringify({ lines: [line(rows.find((r) => r.slug === "case-video"))] })]);
      }
      await page.goto(base + path, { waitUntil: "load" });
      await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => undefined);
      await page.waitForTimeout(400);
      // The helper's window carries the name most often: open it where it is.
      await page.evaluate(() => window.dispatchEvent(new CustomEvent("yawmiyati:assistant", { detail: { question: "" } })));
      if (await page.locator("[data-assistant-message]").first().waitFor({ timeout: 1500 }).then(() => true, () => false)) helper++;
      const html = await page.evaluate(() => {
        const copy = document.documentElement.cloneNode(true);
        copy.querySelectorAll("style,script:not([type='application/ld+json'])").forEach((e) => e.remove());
        return document.title + "\n" + copy.outerHTML;
      });
      if (/\/p\/case-(video|one)/.test(path) && !html.includes(`| ${NEW.nameAr}`)) bad(path, "the marked page text is not on the page, so this page proves nothing");
      if (!html.includes(NEW.nameAr) && !path.startsWith("/admin")) bad(path, "the new name is nowhere");
      for (const l of new Set(leftovers(html))) bad(path, l);
      pages.push(path);
    }
    await ctx.close();
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  await browser.close();

  // 6. The code sent to the browser: nothing but the two lists the configuration itself keeps (the former name, the hidden order sites).
  const assets = join(copy, ".output/public/assets"), kept = [`nameAr:"${OLD.nameAr}"`, `nameLatin:"${OLD.nameLatin}"`, `domain:"${OLD.domain}"`, `connectorDomain:"${OLD.domain}"`];
  for (const f of readdirSync(assets).filter((n) => /\.(js|css)$/.test(n))) {
    let code = readFileSync(join(assets, f), "utf8");
    for (const k of kept) for (const quote of ['"', "`", "'"]) code = code.replaceAll(k.replaceAll('"', quote), "");
    for (const m of code.matchAll(new RegExp(`${OLD.nameAr}|${OLD.domain.replaceAll(".", "\\.")}`, "g"))) bad("assets/" + f, code.slice(Math.max(0, m.index - 60), m.index + 60));
  }
  if (process.env.TESTS) {
    // The unit tests state the owner's own values, so those three stand again before they run.
    const own3 = /^ {2}(?:contact|move): .*$|^ {4}\{ network: "\w+", url: .*$/gm, back = today.match(own3); let i = 0;
    writeFileSync(config, readFileSync(config, "utf8").replace(own3, () => back[i++]));
    run("bun", ["run", "test"]);
  }
  if (pages.length < 100 || helper < 50) bad("proof", `only ${pages.length} pages were opened, the helper in ${helper}`);
  if (problems.length) { console.error([...new Set(problems)].slice(0, 80).join("\n")); console.error(`\nThe rename is not complete: ${problems.length} place(s).`); process.exitCode = 1; }
  else console.log(`Renamed store: ${pages.length} pages in five stores (the helper open in ${helper}) and ${read} files for machines; the old name, its Latin form and the old domain are in none. ${seeded} stored texts held the old name and show the new one.`);
} finally { stop(); }
