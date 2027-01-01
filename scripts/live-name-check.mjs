/**
 * After a rename or a move: opens every page type of all five stores on the LIVE site in a real browser at 360, 390 and 1280 px, signed out, and
 * counts what still carries the old name or address (docs/handoff/BRAND-RENAME.md). Also: broken pictures, sideways scroll, the helper's name, and
 * every file a machine reads (sitemaps, feeds, llms.txt, robots.txt, manifest, share cards). It sends no order and writes nothing anywhere.
 *
 *   node scripts/live-name-check.mjs [https://address]     needs playwright; SHOTS=<folder> keeps a picture of each page; STORES=sa,ae; WIDTHS=390
 */
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url), { chromium } = require("playwright"), brand = require("./brand-value.cjs");
const base = (process.argv[2] ?? brand.origin).replace(/\/$/, ""), shots = process.env.SHOTS, STORES = (process.env.STORES ?? "sa,ae,om,eg,iq").split(","), WIDTHS = (process.env.WIDTHS ?? "360,390,1280").split(",").map(Number);
if (shots) mkdirSync(shots, { recursive: true });
// Names no customer reads: browser keys, events, body classes, the fallback font, the functions' own addresses, the order sites and the staging host.
const TECHNICAL = [/yawmiyati-market-options|mobile-yawmiyati-menu|data-yawmiyati-market/g, /yawmiyati-(?:product-page|order-bar|assistant-open)/g, /yawmiyati:[a-z-]+/g,
  /yawmiyati[.-][a-z_-]+(?:[.:]v\d+)?(?:\.[a-z]{2})?\.?(?=["'`\\,)&])/g, /(?:&quot;|\\?")Yawmiyati Fallback(?:&quot;|\\?")/g, /\/functions\/v1\/yawmiyati-[a-z-]+/g];
const old = /يومياتي|yawmiyati/gi, clean = (t) => TECHNICAL.reduce((s, re) => s.replace(re, ""), t).replace(/[\u064b-\u0652\u0670\u0640]/g, ""); // vowel marks are no letters: «يوميّاتي» is the old name too
const left = (t) => { const c = clean(t); return [...c.matchAll(old)].map((m) => c.slice(Math.max(0, m.index - 45), m.index + 45).replace(/\s+/g, " ")); };
const problems = [], bad = (where, what) => problems.push(`${where}: ${what}`);
let count = 0; const note = (where, text) => { const l = left(text); count += l.length; for (const x of [...new Set(l)].slice(0, 3)) bad(where, "old name: " + x); };
const read = async (url) => { for (let i = 0; ; i++) try { const r = await fetch(url, { signal: AbortSignal.timeout(30000) }); return { status: r.status, text: await r.text() }; } catch (e) { if (i > 1) throw e; } };

// 1. Files for machines, and one real product and set of each store, taken from its own sitemap.
const files = ["/robots.txt", "/sitemap.xml", "/llms.txt", "/site.webmanifest", ...STORES.flatMap((m) => [`/sitemaps/${m}.xml`, `/feeds/google-${m}.xml`, `/feeds/meta-${m}.xml`, `/feeds/tiktok-${m}.xml`, `/api/store-facts/${m}.json`])];
const slugs = {}, states = {};
await Promise.all(files.map(async (f) => {
  const { status, text } = await read(base + f); states[f] = status;
  if (status === 200) note(f, text); else if (!f.startsWith("/feeds/")) bad(f, "answers " + status);
  const m = /^\/sitemaps\/(\w\w)\.xml$/.exec(f)?.[1];
  if (m) slugs[m] = { p: text.match(new RegExp(`/${m}/p/([a-z0-9-]+)`))?.[1], set: text.match(new RegExp(`/${m}/set/([a-z0-9-]+)`))?.[1] };
}));

// 2. Pages.
const kinds = (m) => ({ home: "", section: "/c/kitchen", offers: "/offers", today: "/offers/today", search: "/search?q=" + encodeURIComponent("مطبخ"), "no-result": "/search?q=" + encodeURIComponent("زرافة زرقاء"),
  ...(slugs[m]?.p ? { product: "/p/" + slugs[m].p } : {}), ...(slugs[m]?.set ? { set: "/set/" + slugs[m].set } : {}), "cart-empty": "/cart", "cart-full": "/cart?full", checkout: "/checkout", "order-lookup": `/order/${m.toUpperCase()}-1000001`, about: "/info/about", help: "/info/help",
  "delivery-returns": "/info/shipping-returns", privacy: "/info/privacy", terms: "/info/terms", "not-found": "/no-such-page" });
const jobs = WIDTHS.flatMap((w) => [["", "choose-country", "/?choose=1", w], ...STORES.flatMap((m) => Object.entries(kinds(m)).map(([k, p]) => [m, k, `/${m}${p}`, w]))]);
const total = jobs.length, cards = {};
const proxy = process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {}, browser = await chromium.launch(proxy);
let helper = 0, opened = 0; const again = []; const helperNames = new Set();
const KEYS = { cart: "yawmiyati.cart.v1." };
const work = async () => {
  for (let job; (job = jobs.shift());) {
    const [m, kind, path, w] = job, where = `${m || "root"} ${kind} ${w}`, first = !job[4], faults = [], fault = (what) => faults.push(what);
    const ctx = await browser.newContext({ viewport: { width: w, height: w > 1000 ? 900 : 780 }, locale: "ar", deviceScaleFactor: w > 1000 ? 1 : 2, isMobile: w < 1000, hasTouch: w < 1000 });
    try {
      const page = await ctx.newPage(), missing = [];
      page.on("response", (r) => { if (r.request().resourceType() === "image" && r.status() >= 400) missing.push(r.status() + " " + r.url().slice(0, 120)); });
      if (kind === "cart-full" && slugs[m]?.p) await page.goto(`${base}/${m}/p/${slugs[m].p}`, { waitUntil: "load", timeout: 45000 }).then(async () => {
        await page.waitForTimeout(2500); // the button answers once the page is awake
        const add = page.getByRole("button", { name: /أضف إلى السلة|إضافة إلى السلة/ }).first(); await add.click({ timeout: 8000 }).catch(() => undefined); await page.waitForTimeout(1200);
      });
      const answer = await page.goto(base + path.replace("?full", ""), { waitUntil: "load", timeout: 45000 });
      await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => undefined);
      // The whole page once, so that late pictures load.
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } scrollTo(0, 0); }); await page.waitForTimeout(500);
      // The footer is drawn only near the screen (content-visibility): a full-page picture would show it empty.
      if (shots) await page.addStyleTag({ content: "#main-content > section, #main-content ~ footer { content-visibility: visible !important; }" }).then(() => page.waitForTimeout(250), () => undefined);
      const links = await page.evaluate(() => [...document.querySelectorAll("[data-social]")].map((a) => a.dataset.social).join(","));
      // The accounts stand once on a page, and never where a shopper orders.
      if (kind !== "not-found" && links !== (/^(cart-|checkout)/.test(kind) ? "" : "snapchat,tiktok,instagram,facebook")) fault("social buttons: " + (links || "none"));
      if (kind === "cart-full" && await page.evaluate((k) => !(localStorage.getItem(k) || "").includes("listing_id"), KEYS.cart + m)) fault("the cart stayed empty");
      const wanted = kind === "not-found" ? 404 : 200; if (answer?.status() !== wanted) fault(`answers ${answer?.status()}`);
      const got = await page.evaluate(() => {
        const copy = document.documentElement.cloneNode(true); copy.querySelectorAll("style,script:not([type='application/ld+json'])").forEach((e) => e.remove());
        const tag = (p) => document.querySelector(`meta[property="${p}"]`)?.getAttribute("content") ?? "";
        return { html: document.title + "\n" + copy.outerHTML, wide: document.documentElement.scrollWidth - innerWidth, broken: [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.currentSrc).map((i) => i.currentSrc.slice(0, 120)),
          card: { title: tag("og:title"), url: tag("og:url"), image: tag("og:image") }, mail: !!document.querySelector('a[href^="mailto:"]'), social: document.querySelectorAll(".ym-social").length };
      });
      note(where, got.html); if (first) opened++;
      if (!got.html.includes(brand.nameAr)) bad(where, "the new name is nowhere");
      if (got.html.includes("حدث خطأ غير متوقع")) fault("the page fell back to the error screen");
      if (got.wide > 1) fault(`sideways scroll of ${got.wide} px`);
      for (const b of new Set([...got.broken, ...missing])) fault("broken picture " + b);
      if (w === 390) { cards[kind] ??= got.card; note(where + " share card", JSON.stringify(got.card)); }
      if (shots) await page.screenshot({ path: `${shots}/${m || "root"}-${kind}-${w}.jpg`, type: "jpeg", quality: 62, fullPage: !/^(home|section|search)$/.test(kind) || w === 390 });
      // The helper's window: her name, once per store and width.
      if (kind === "help") {
        await page.evaluate(() => window.dispatchEvent(new CustomEvent("yawmiyati:assistant", { detail: { question: "" } })));
        if (await page.locator("[data-assistant-message]").first().waitFor({ timeout: 8000 }).then(() => true, () => false)) {
          helper++; const box = page.getByRole("dialog").first(); note(where + " helper", await box.innerHTML()); helperNames.add((await box.getAttribute("aria-label")) ?? (await box.innerText()).split("\n")[0]);
          if (shots) await page.screenshot({ path: `${shots}/${m}-hana-${w}.jpg`, type: "jpeg", quality: 62 });
        } else fault("the helper's window did not open");
      }
    } catch (e) { fault("did not open: " + String(e).split("\n")[0].slice(0, 140)); }
    // A dropped connection here is not a fault of the store: a page with a fault is opened once more, and only a fault that comes back counts. The first ones are listed too.
    if (faults.length && first) { again.push(`${where}: ${faults[0]}`); jobs.push([...job, "again"]); } else for (const f of faults) bad(where, f);
    await ctx.close();
  }
};
await Promise.all(Array.from({ length: 6 }, work)); await browser.close();
console.log("Files:", Object.entries(states).map(([f, s]) => `${f} ${s}`).join(", "));
console.log("Share cards:"); for (const [k, c] of Object.entries(cards)) console.log(`  ${k}: ${c.title} | ${c.url} | ${c.image}`);
console.log("The helper is called:", [...helperNames].join(" / "), `(${helper} windows)`);
if (again.length) console.log(`Opened a second time (${again.length}):\n  ` + again.join("\n  "));
if (problems.length) console.log([...new Set(problems)].sort((a, b) => a.includes("old name") - b.includes("old name")).slice(0, 60).join("\n"));
console.log(`${base}: ${opened} of ${total} pages opened, ${files.length} files read. Old name: ${count}. Other problems: ${problems.filter((p) => !p.includes("old name")).length}.`);
process.exitCode = problems.length ? 1 : 0;
