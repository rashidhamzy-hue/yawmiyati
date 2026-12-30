/**
 * The proof of a rename (owner, 30 Dec 2026): a copy of this repository is renamed to an invented name and an invented domain
 * with `check-brand.ts --rename`, built, and served in Cloudflare's own runtime on made-up store data that still holds the OLD
 * name (as the real database will). Then every page type of all five stores is opened in a browser, and every file a search
 * engine, an ad platform or an AI engine reads is fetched. The old name, its Latin form and the old domain must be in none of them.
 *
 *   EDGE_TOOLS=<folder with wrangler installed> node scripts/brand-rename-proof.mjs      needs bun, openssl, playwright; no network
 *   KEEP=1 leaves the copy and prints where it is. TESTS=1 also runs the unit tests in the renamed copy.
 */
import { execFileSync, spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), ".."), require = createRequire(import.meta.url);
const { nameAr, nameLatin, domain } = require("./brand-value.cjs"), OLD = { nameAr, nameLatin, domain };
// Invented on purpose so that nobody takes them for a proposal.
const NEW = { nameAr: "اسم مخترع", nameLatin: "Testname", domain: "testname.example" };
const STORES = ["sa", "ae", "om", "eg", "iq"], PORT = 8790, DB = 54397;
const TOOLS = process.env.EDGE_TOOLS;
if (!TOOLS || !existsSync(join(TOOLS, "node_modules/.bin/wrangler"))) { console.error("EDGE_TOOLS must name a folder with wrangler installed"); process.exit(2); }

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

const work = mkdtempSync(join(tmpdir(), "brand-proof-")), copy = join(work, "store"), started = [];
const run = (cmd, args, cwd = copy, env = {}) => execFileSync(cmd, args, { cwd, env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "inherit"], maxBuffer: 1 << 28 }).toString();
const start = (cmd, args, cwd, env) => { const p = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, stdio: "ignore", detached: true }); started.push(p); };
const stop = () => { for (const p of started) try { process.kill(-p.pid); } catch { /* already gone */ } if (process.env.KEEP) console.log("Copy kept in " + copy); else rmSync(work, { recursive: true, force: true }); };
const until = async (url) => { for (let i = 0; i < 120; i++) { try { if ((await fetch(url)).ok) return; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error("did not start: " + url); };
const problems = [], bad = (where, what) => problems.push(`${where}: ${what}`);

try {
  // 1. A copy, renamed with the real tool.
  mkdirSync(copy);
  const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "-z"], { cwd: ROOT, maxBuffer: 1 << 28 }).toString().split("\0").filter((f) => f && existsSync(join(ROOT, f)));
  for (const f of files) cpSync(join(ROOT, f), join(copy, f));
  execFileSync("cp", ["-al", join(ROOT, "node_modules"), join(copy, "node_modules")]);
  run("bun", ["scripts/check-brand.ts", "--rename", NEW.nameAr, NEW.nameLatin, NEW.domain]);
  run("bun", ["scripts/check-brand.ts", "--write"]);
  console.log(run("bun", ["scripts/check-brand.ts", "--check"]).trim());

  // 2. Store data whose texts still hold the old name, as a page written before the rename does.
  run("node", ["scripts/local-shop/make-case-fixtures.mjs"]);
  const data = join(copy, "scripts/local-shop/fixtures-cases");
  let seeded = 0;
  for (const f of readdirSync(data).filter((n) => /^public_catalog_detail\.[a-z]{2}\.case-/.test(n))) {
    const page = JSON.parse(readFileSync(join(data, f), "utf8")), mark = (s) => (typeof s === "string" && s ? `${s} | ${OLD.nameAr}` : s);
    const walk = (v) => { if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) { if ((k === "title" || k === "description" || k === "subtitle" || k === "body") && typeof x === "string" && x) { v[k] = mark(x); seeded++; } else walk(x); } };
    walk(page);
    writeFileSync(join(data, f), JSON.stringify(page));
  }
  if (!seeded) throw new Error("no page text was marked with the old name, so the proof would prove nothing");

  // 3. Build and serve.
  const db = `https://127.0.0.1:${DB}`, key = join(work, "key.pem"), cert = join(work, "cert.pem");
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", key, "-out", cert, "-days", "2", "-subj", "/CN=127.0.0.1", "-addext", "subjectAltName=IP:127.0.0.1"], { stdio: "ignore" });
  run("bun", ["run", "build"], copy, { VITE_YAWMIYATI_SUPABASE_URL: db });
  start("node", ["scripts/local-shop/mock-supabase.mjs"], copy, { PORT: String(DB), FIXTURES: "fixtures-cases", LOCAL_PICTURES: "1", PICTURES: "off", QUIET: "1", CHECKOUT_ON: "1", TLS_KEY: key, TLS_CERT: cert });
  start(join(TOOLS, "node_modules/.bin/wrangler"), ["dev", "--ip", "127.0.0.1", "--port", String(PORT), "--inspector-port", String(PORT + 1), "--persist-to", join(work, "state")], join(copy, ".output"),
    { NODE_EXTRA_CA_CERTS: cert, NO_PROXY: "127.0.0.1", no_proxy: "127.0.0.1", WRANGLER_SEND_METRICS: "false" });
  const base = `http://127.0.0.1:${PORT}`;
  await until(base + "/robots.txt");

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
    "/cart?empty", "/cart", "/checkout", `/order/${m.toUpperCase()}-1000001`, "/info/help", "/info/privacy", "/info/terms", "/info/shipping-returns", "/no-such-page"].map((p) => `/${m}${p}`))];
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
  if (process.env.TESTS) run("bun", ["run", "test"], copy);
  if (pages.length < 100 || helper < 50) bad("proof", `only ${pages.length} pages were opened, the helper in ${helper}`);
  if (problems.length) { console.error([...new Set(problems)].slice(0, 80).join("\n")); console.error(`\nThe rename is not complete: ${problems.length} place(s).`); process.exitCode = 1; }
  else console.log(`Renamed store: ${pages.length} pages in five stores (the helper open in ${helper}) and ${read} files for machines; the old name, its Latin form and the old domain are in none. ${seeded} stored texts held the old name and show the new one.`);
} finally { stop(); }
