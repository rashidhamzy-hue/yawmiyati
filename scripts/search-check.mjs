/**
 * What a search engine or an AI engine reads, checked on the whole store (30 Dec 2026). CI job "brand-rename".
 *
 * The store is built from a throw-away copy with the indexing switch ON (the real switch stays off), served in Cloudflare's own
 * runtime on made-up data, and walked from each home page by its links alone, as a crawler does. It fails on:
 *   - a page without one title, one description, one canonical address and one robots line, or two pages with the same title;
 *   - the store's name twice in a title, a price promise in a title or description ("cheapest", a discount, an amount);
 *   - structured data that does not parse, misses a required part, or says what the page does not show (name, price, question,
 *     breadcrumb), any rating, and "in stock" on a page without a price;
 *   - country versions that do not point back to each other;
 *   - a page of the sitemap that is more than three clicks from the home, is not its own canonical or may not be indexed;
 *   - an unknown or finished address that answers 200, and a filter or a search that makes a new page for search engines.
 *
 *   EDGE_TOOLS=<folder with wrangler> node scripts/search-check.mjs          build, serve and check
 *   BASE=https://… LIVE=1 PAGES=25 node scripts/search-check.mjs             a sample of a store that is already served
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { storeCopy } from "./store-copy.mjs";
import { createRequire } from "node:module";

// The address the store has now: after a domain move, the new one.
const brand = createRequire(import.meta.url)("./brand-value.cjs");
const STORES = (process.env.STORES || "sa,ae,om,eg,iq").split(","), LOCALE = { sa: "ar-SA", ae: "ar-AE", om: "ar-OM", eg: "ar-EG", iq: "ar-IQ" };
const LIVE = process.env.LIVE === "1", MAX = Number(process.env.PAGES || (LIVE ? 25 : 1e9)), DEPTH = 3;
const PRICE_PROMISE = /(?:^|[\s«(])(?:و|ب|بال|ال|لل)?(?:أرخص|ارخص|خصم|خصومات|تخفيض|تخفيضات|تنزيلات|أقل سعر|أفضل سعر|أفضل الأسعار|بأقل|عرض خاص)|\d[\d.,]*\s*(?:ريال|درهم|جنيه|دينار|ر\.س|د\.إ|ر\.ع|ج\.م|د\.ع|SAR|AED|OMR|EGP|IQD)/;
const problems = [], bad = (where, what) => problems.push(where + "  " + what);
const plain = (s) => s.replace(/&quot;/g, '"').replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const flat = (s) => plain(s).normalize("NFKC").replace(/[\u200e\u200f\u2066-\u2069\u00a0]/g, " ").replace(/\s+/g, " ").trim();
const all = (html, re) => [...html.matchAll(re)].map((m) => plain(m[1]));

async function many(list, work, at = LIVE ? 3 : 12) { const q = [...list]; await Promise.all(Array.from({ length: at }, async () => { while (q.length) await work(q.shift()); })); }

async function check(base) {
  const { origin, nameAr: name } = brand;
  const get = async (path) => {
    for (let i = 0; ; i++) { const r = await fetch(base + path, { redirect: "manual" }), html = await r.text(); if (r.status < 500 || i === 2) return { status: r.status, html, headers: r.headers }; await new Promise((x) => setTimeout(x, 1500)); }
  };
  const path = (href) => { try { const u = new URL(plain(href), origin + "/"); return u.origin === origin || u.origin === new URL(base).origin ? u.pathname + u.search : null; } catch { return null; } };
  const pages = new Map(), indexable = LIVE ? "noindex,nofollow" : "index,follow", counts = {};

  const read = async (p) => {
    const { status, html } = await get(p), head = html.slice(0, html.indexOf("</head>")), body = html.slice(html.indexOf("<body"));
    const metas = (key, value) => [...head.matchAll(/<meta\b[^>]*>/g)].map((m) => m[0]).filter((t) => new RegExp(`${key}="${value}"`).test(t)).map((t) => plain(/content="([^"]*)"/.exec(t)?.[1] ?? ""));
    const links = [...head.matchAll(/<link\b[^>]*>/g)].map((m) => m[0]), attr = (t, a) => plain(new RegExp(`\\b${a}="([^"]*)"`, "i").exec(t)?.[1] ?? "");
    const ld = [];
    for (const raw of [...html.matchAll(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)].map((m) => m[1])) { try { const o = JSON.parse(raw); ld.push(...(o["@graph"] ?? [o])); } catch { bad(p, "structured data does not parse"); } }
    return { status, title: all(head, /<title[^>]*>(.*?)<\/title>/gs), description: metas("name", "description"), robots: metas("name", "robots"), og: metas("property", "og:title"),
      canonical: links.filter((t) => attr(t, "rel") === "canonical").map((t) => attr(t, "href")), alternates: Object.fromEntries(links.filter((t) => attr(t, "rel") === "alternate" && attr(t, "hreflang")).map((t) => [attr(t, "hreflang"), attr(t, "href")])),
      ld, links: [...new Set(all(body, /<a\b[^>]*?\bhref="([^"#]*)[^"]*"/g).map(path).filter(Boolean))],
      text: flat(body.replace(/<script\b.*?<\/script>|<style\b.*?<\/style>|<template\b.*?<\/template>/gs, " ").replace(/<\/?bdi\b[^>]*>/g, "").replace(/<[^>]+>/g, " ")), priced: /data-price=/.test(body), noAlt: [...body.matchAll(/<img\b[^>]*>/g)].filter((m) => !/\balt=/.test(m[0])).length };
  };

  for (const store of STORES) {
    // 1. The sitemap: what the store asks a search engine to read.
    const xml = (await get(`/sitemaps/${store}.xml`)).html, wanted = new Map([...xml.matchAll(/<url><loc>(.*?)<\/loc>(.*?)<\/url>/gs)].map((m) => [path(m[1]), /<image:loc>(.*?)<\/image:loc>/.exec(m[2])?.[1] ?? null]));
    wanted.delete("/");
    if (wanted.size < 20) bad(`/sitemaps/${store}.xml`, "lists only " + wanted.size + " pages");
    // 2. The walk: by links alone, never through search, cart or order pages (they are closed to search engines).
    const depth = new Map([["/" + store, 0]]);
    let level = ["/" + store];
    for (let d = 0; level.length && d <= DEPTH; d++) {
      const next = new Set();
      await many(level.slice(0, LIVE ? Math.max(1, MAX - [...pages.keys()].filter((k) => k.startsWith("/" + store)).length) : undefined), async (p) => {
        const page = await read(p); pages.set(p, page);
        for (const l of page.links) if (new RegExp(`^/${store}(/|$)`).test(l) && !new RegExp(`^/${store}/(search|cart|checkout|order)\\b`).test(l) && !depth.has(l)) { depth.set(l, d + 1); next.add(l); }
      });
      level = [...next];
    }
    const mine = [...pages].filter(([p]) => p === "/" + store || p.startsWith("/" + store + "/"));
    counts[store] = mine.length;
    if (!LIVE) for (const p of wanted.keys()) if (!depth.has(p)) bad(p, "in the sitemap, but no path of three clicks leads to it from the home");
    // 3. Each page.
    const titles = new Map(), descriptions = new Map();
    for (const [p, x] of mine) {
      if (x.status !== 200) { bad(p, "linked, and answers " + x.status); continue; }
      const own = origin + p, one = (v, what) => { if (v.length !== 1 || !v[0].trim()) bad(p, `${v.length} ${what}`); return v[0] ?? ""; };
      const title = one(x.title, "titles"), description = one(x.description, "descriptions"), canonical = one(x.canonical, "canonical addresses"), robots = one(x.robots, "robots lines");
      if (x.noAlt) bad(p, x.noAlt + " pictures without alt");
      if (title.split(name).length !== 2) bad(p, "the store's name is not in the title once: " + title);
      if (title.length > 90) bad(p, `title of ${title.length} characters`);
      if (/(^|\s)(\S{3,})\s+\2(\s|$)/.test(title)) bad(p, "a word twice in a row: " + title);
      if (PRICE_PROMISE.test(title) || PRICE_PROMISE.test(description)) bad(p, "a price promise: " + title + " / " + description);
      if (description.length < 40 || description.length > 200) bad(p, `description of ${description.length} characters`);
      if (x.og.length && x.og[0] !== title) bad(p, "the share card has another title");
      if (canonical === own) { for (const [seen, v, what] of [[titles, title, "title"], [descriptions, description, "description"]]) { if (seen.has(v)) bad(p, `the same ${what} as ${seen.get(v)}: ${v}`); seen.set(v, p); } }
      else if (wanted.has(p)) bad(p, "in the sitemap, with another canonical: " + canonical);
      if (wanted.has(p) && robots !== indexable) bad(p, "in the sitemap, robots says " + robots);
      // Country versions: the right five, the page itself among them, and each names this one back.
      const alt = x.alternates;
      if (Object.keys(alt).length) {
        if (alt[LOCALE[store]] !== own) bad(p, "its own country version is " + alt[LOCALE[store]]);
        if (!alt["x-default"] || Object.keys(alt).length < 3) bad(p, "country versions: " + Object.keys(alt).join(","));
        // A section this store does not list names no other version (and the check above fails when another store still names it).
        // A version is named only where that store has the page (section-stores.ts); every shared page but a section has all five.
        if (!/\/c\//.test(p) && Object.keys(alt).length !== 6) bad(p, "country versions: " + Object.keys(alt).join(","));
        if (!LIVE) for (const other of STORES) { if (!alt[LOCALE[other]]) continue; const q = path(alt[LOCALE[other]]); let y = pages.get(q); if (!y) { y = await read(q); if (y.status !== 200) bad(p, `its ${other} version answers ${y.status}`); } if (y.alternates[LOCALE[store]] !== own) bad(p, `its ${other} version does not name it back`); }
      } else if (/^\/..(\/info\/.*|\/offers)?$/.test(p) || (/^\/sa\/c\/[a-z]+$/.test(p))) bad(p, "no country versions");
      // Structured data: only what the page shows.
      const shows = (s) => x.text.includes(flat(String(s))), kinds = x.ld.map((n) => n["@type"]);
      if (!x.ld.length) bad(p, "no structured data");
      if (/aggregateRating|"review"/i.test(JSON.stringify(x.ld))) bad(p, "a rating in the structured data");
      for (const n of x.ld) {
        if (n["@type"] === "Product") {
          const o = n.offers ?? {}, stock = /InStock$/.test(o.availability);
          if (!n.name || !n.image?.length || !n.url || !o.availability) bad(p, "Product misses a part");
          if (!shows(n.name)) bad(p, "Product name is not on the page: " + n.name);
          if (stock) { if (!x.priced || !(Number(o.price) > 0) || !/^[A-Z]{3}$/.test(o.priceCurrency)) bad(p, "in stock without a price"); else if (!x.text.replace(/,/g, "").includes(String(Number(o.price)))) bad(p, "the page does not show the price " + o.price); }
          else if (o.price !== undefined) bad(p, "a price on a product that is not available");
          if (n.url !== own) bad(p, "Product names another address: " + n.url);
          if (wanted.get(p) && n.image[0] !== wanted.get(p)) bad(p, "the picture sitemap names another picture than the page");
        }
        if (n["@type"] === "BreadcrumbList") { n.itemListElement.forEach((s, i) => { if (s.position !== i + 1 || !s.name || !s.item?.startsWith(origin)) bad(p, "broken breadcrumb"); if (i && !shows(s.name)) bad(p, "breadcrumb names what the page does not: " + s.name); }); if (n.itemListElement.at(-1).item !== own.split("?")[0]) bad(p, "the breadcrumb ends at another page"); }
        if (n["@type"] === "FAQPage") for (const q of n.mainEntity) if (!shows(q.name) || !shows(q.acceptedAnswer?.text)) bad(p, "a question the page does not show: " + q.name);
        if (n["@type"] === "ItemList") for (const i of n.itemListElement) if (!x.links.includes(path(i.url)) || !shows(i.name)) bad(p, "the list names a product the page does not show: " + i.name);
      }
      if (/\/p\//.test(p) && (!kinds.includes("Product") || !kinds.includes("BreadcrumbList"))) bad(p, "a product page without Product or breadcrumb");
      if (/\/(set|c)\//.test(p) && !kinds.includes("BreadcrumbList")) bad(p, "no breadcrumb");
    }
    // 4. Addresses that are not there, and addresses that must not become pages of their own.
    for (const p of [`/${store}/c/garden`, `/${store}/p/never-was-1`, `/${store}/info/nothing`, `/${store}/set/never-was`]) { const r = await read(p); if (![404, 410].includes(r.status)) bad(p, "answers " + r.status); if (r.robots.some((t) => /^index/.test(t))) bad(p, "may be indexed"); }
    const past = await get(`/${store}/c/home?page=9999`); if (past.status !== 302) bad(`/${store}/c/home?page=9999`, "answers " + past.status);
    const sub = await read(`/${store}/c/home?sub=decor&sort=low`); if (sub.canonical[0] !== `${origin}/${store}/c/home`) bad(`/${store}/c/home?sub=decor`, "canonical " + sub.canonical[0]);
    const search = await read(`/${store}/search?q=x&page=2`); if (!/^noindex/.test(search.robots[0] ?? "")) bad(`/${store}/search`, "may be indexed");
    for (const f of ["llms.txt", "robots.txt"]) { const r = await get("/" + f); if (r.status !== 200) bad("/" + f, "answers " + r.status); }
  }
  const robots = (await get("/robots.txt")).html;
  if (LIVE ? !/Disallow: \/\n/.test(robots) : false) bad("/robots.txt", "the live store is open to search engines");
  console.log("Pages read: " + STORES.map((s) => `${s} ${counts[s]}`).join(", ") + ". Problems: " + problems.length);
  for (const p of problems.slice(0, Number(process.env.SHOW || 60))) console.log("  " + p);
  if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify([...pages].map(([p, x]) => ({ p, title: x.title[0], description: x.description[0] })), null, 1));
  return problems.length;
}

if (process.env.BASE) process.exit((await check(process.env.BASE)) ? 1 : 0);
const store = storeCopy("search-check", 54391);
let failed = 1;
try {
  const file = join(store.copy, "src/lib/seo/indexing-switch.ts"), text = readFileSync(file, "utf8"), on = text.replace(/INDEXING_LIVE(: ?boolean)? ?= ?false/, "INDEXING_LIVE$1=true");
  if (on === text) throw new Error("the indexing switch was not found");
  writeFileSync(file, on); store.run("node", ["scripts/local-shop/make-case-fixtures.mjs"]); store.build(); store.standIn();
  await store.serve(8791, brand.domain); failed = await check("http://127.0.0.1:8791");
} finally { store.stop(); }
process.exit(failed ? 1 : 0);
