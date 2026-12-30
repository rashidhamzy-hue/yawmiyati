/**
 * "Best pages": the weak points of the pages the owner's advertisements will land on (docs/handoff/ONE-STEP-ORDER.md).
 *   bun scripts/best-pages.ts ids.json --fixtures scripts/local-shop/fixtures-cases     from saved public answers, no network
 *   bun scripts/best-pages.ts ids.json --live                                          from the store's public answers
 *   … --pictures https://yawmiyati.shop      also reads each main picture and says when it is smaller than 500 px
 *   … --out report                           writes report.md and report.json instead of printing
 * ids.json: {"sa":["slug","listing uuid","22929"],"ae":[…]}, at most twenty per store. An id is the product's address
 * (slug), its listing id, or the number its address ends with. It reads what a visitor reads and writes nothing to the store.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parsePublicProductPage, type PublicProductPage } from "../src/lib/store/public-catalog";
import { productMediaPath } from "../src/lib/store/product-media";
import { markets, type MarketCode } from "../src/lib/store/markets";

export const PER_STORE = 20;
const isMarket = (v: string): v is MarketCode => Object.hasOwn(markets, v);
export type Weak = { check: "sale" | "main_picture" | "gallery" | "title" | "benefits" | "figures" | "video" | "offers" | "questions"; says: string };
export type PageReport = { store: MarketCode; id: string; slug: string | null; title: string | null; weak: Weak[] };
/** A size, an amount or a count someone can check: a digit anywhere in the specifications. */
const hasFigure = (s: string) => /[0-9٠-٩]/.test(s);
const same = (a: string) => a.replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** The checklist. The limits are the page writer's own (brain/prompts.ts) or, for an advertisement's page, a little stricter. */
export function weakPoints(p: PublicProductPage, picture: { width: number; height: number } | null = null): Weak[] {
  const out: Weak[] = [], add = (check: Weak["check"], says: string) => out.push({ check, says });
  if (!p.images.length) add("main_picture", "no main picture");
  else if (picture && Math.min(picture.width, picture.height) < 500) add("main_picture", `main picture is ${picture.width} x ${picture.height} px, under 500 px`);
  if (p.images[0] && same(p.images[0].alt) === same(p.title)) add("main_picture", "the main picture's description only repeats the title");
  if (p.images.length < 3) add("gallery", `${p.images.length} picture${p.images.length === 1 ? "" : "s"}, at least 3 wanted`);
  if (p.title.length > 60) add("title", `title has ${p.title.length} letters, more than 60: it wraps to a third line on a phone`);
  else if (p.title.length < 15) add("title", `title has only ${p.title.length} letters`);
  const first = p.bullets.slice(0, 3);
  if (first.length < 3) add("benefits", `${first.length} benefit line${first.length === 1 ? "" : "s"}, 3 wanted`);
  first.forEach((b, i) => {
    if (b.length > 80) add("benefits", `benefit ${i + 1} has ${b.length} letters, more than 80`);
    if (same(b) === same(p.title) || same(b) === same(p.benefit_line) || first.slice(0, i).some((x) => same(x) === same(b))) add("benefits", `benefit ${i + 1} repeats another line`);
  });
  if (!p.benefit_line) add("benefits", "no line under the title");
  if (!p.specs.length) add("figures", "no specifications");
  else if (!p.specs.some((s) => hasFigure(s.value))) add("figures", "no size or figure in the specifications");
  if (!p.videos.length) add("video", "no video");
  if (!p.quantity_offers.length && !p.sale) add("offers", "no quantity price and no price cut on the page");
  if (p.faq.length < 3) add("questions", `${p.faq.length} question${p.faq.length === 1 ? "" : "s"}, at least 3 wanted`);
  return out;
}

/** Width and height from the first bytes of a JPEG, PNG or WebP. */
export function pictureSize(b: Uint8Array): { width: number; height: number } | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), tag = (i: number, n: number) => String.fromCharCode(...b.subarray(i, i + n));
  if (b.length > 24 && tag(1, 3) === "PNG") return { width: v.getUint32(16), height: v.getUint32(20) };
  if (b.length > 30 && tag(0, 4) === "RIFF" && tag(8, 4) === "WEBP") {
    if (tag(12, 4) === "VP8X") return { width: 1 + (v.getUint32(24, true) & 0xffffff), height: 1 + (v.getUint32(27, true) & 0xffffff) };
    if (tag(12, 4) === "VP8 ") return { width: v.getUint16(26, true) & 0x3fff, height: v.getUint16(28, true) & 0x3fff };
    const bits = v.getUint32(21, true); return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) for (let i = 2; i + 9 < b.length && b[i] === 0xff;) {
    const m = b[i + 1]!; if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { width: v.getUint16(i + 7), height: v.getUint16(i + 5) };
    i += 2 + v.getUint16(i + 2);
  }
  return null;
}

type Card = { listing_id: string; slug: string; title: string };
/** Where the answers come from: the store's whole catalogue, and one page by its address. */
export type Source = { catalogue(store: MarketCode): Promise<Card[]>; page(store: MarketCode, slug: string): Promise<unknown>; picture?(id: string): Promise<{ width: number; height: number } | null> };

export function readIds(raw: unknown): [MarketCode, string[]][] {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw Error('ids: an object like {"sa":["22929"]} is expected');
  return Object.entries(raw).map(([store, list]) => {
    if (!isMarket(store)) throw Error(`unknown store "${store}"`);
    if (!Array.isArray(list) || list.some((x) => typeof x !== "string" || !x.trim())) throw Error(`${store}: a list of ids, each in quotes, is expected`);
    const ids = [...new Set((list as string[]).map((x) => x.trim()))];
    if (ids.length > PER_STORE) throw Error(`${store}: ${ids.length} ids, at most ${PER_STORE}`);
    return [store, ids];
  });
}

export async function report(ids: [MarketCode, string[]][], from: Source): Promise<PageReport[]> {
  const out: PageReport[] = [];
  for (const [store, list] of ids) {
    if (!list.length) continue;
    const cards = await from.catalogue(store);
    for (const id of list) {
      const hits = cards.filter((c) => c.slug === id || c.listing_id === id || (/^\d+$/.test(id) && c.slug.endsWith("-" + id))), card = hits[0];
      if (hits.length !== 1 || !card) { out.push({ store, id, slug: null, title: null, weak: [{ check: "sale", says: hits.length ? `${hits.length} products match this id: give the whole address` : "not on sale in this store: an ad must not lead here" }] }); continue; }
      const page = parsePublicProductPage(await from.page(store, card.slug), store, card.listing_id);
      if (!page) { out.push({ store, id, slug: card.slug, title: card.title, weak: [{ check: "sale", says: "on sale, but its page could not be read" }] }); continue; }
      const size = page.images[0] && from.picture ? await from.picture(page.images[0].id) : null;
      out.push({ store, id, slug: card.slug, title: page.title, weak: [...weakPoints(page, size), ...(page.images[0] && from.picture && !size ? [{ check: "main_picture" as const, says: "the main picture could not be read" }] : [])] });
    }
  }
  return out;
}

export function markdown(rows: PageReport[], pictures: boolean): string {
  const lines = ["# Best pages: weak points", "", `${rows.length} products, ${rows.filter((r) => !r.weak.length).length} with nothing to improve.${pictures ? "" : " Picture sizes were not read (add --pictures)."}`,
    "The words, the look of the pictures and whether they show the right product still need a person's eye."];
  for (const store of [...new Set(rows.map((r) => r.store))]) {
    lines.push("", `## ${store}`);
    for (const r of rows.filter((x) => x.store === store).sort((a, b) => b.weak.length - a.weak.length)) {
      lines.push("", `### ${r.id}${r.title ? `: ${r.title}` : ""}`, ...(r.slug ? [`/${store}/p/${r.slug}`] : []), "", ...(r.weak.length ? r.weak.map((w) => `- ${w.check.replace("_", " ")}: ${w.says}`) : ["- nothing to improve"]));
    }
  }
  return lines.join("\n") + "\n";
}

export function fixtureSource(dir: string): Source {
  const read = (name: string): unknown => { const f = join(dir, name); return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : null; };
  return {
    async catalogue(store) { const all: Card[] = []; for (let o = 0; o <= 10_000; o += 50) all.push(...((read(`public_catalog.${store}.${o}.json`) as Card[] | null) ?? [])); return [...new Map(all.map((c) => [c.listing_id, c])).values()]; },
    async page(store, slug) { return read(`public_product_page.${store}.${slug}.json`); },
  };
}
function liveSource(origin: string, key: string): Source {
  const call = async (fn: string, body: unknown): Promise<unknown> => {
    const r = await fetch(new URL("/rest/v1/rpc/" + fn, origin), { method: "POST", headers: { apikey: key, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(20_000) });
    if (!r.ok) throw Error(`${fn}: ${r.status}`);
    return r.json();
  };
  return {
    async catalogue(store) { const all: Card[] = []; for (let o = 0; ; o += 100) { const part = (await call("public_catalog", { p_store: store, p_limit: 100, p_offset: o })) as Card[]; all.push(...part); if (part.length < 100) return all; } },
    page: (store, slug) => call("public_product_page", { p_store: store, p_slug: slug }),
  };
}

if (import.meta.main) {
  const args = process.argv.slice(2), opt = (n: string) => { const i = args.indexOf(n); return i < 0 ? null : (args[i + 1] ?? null); };
  const file = args[0], fixtures = opt("--fixtures"), shop = opt("--pictures"), out = opt("--out");
  if (!file || file.startsWith("--") || (!fixtures && !args.includes("--live"))) { console.error("usage: bun scripts/best-pages.ts ids.json (--fixtures <folder> | --live) [--pictures <shop address>] [--out <name>]"); process.exit(2); }
  const origin = process.env["VITE_YAWMIYATI_SUPABASE_URL"], key = process.env["VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY"];
  if (!fixtures && (!origin || !key)) { console.error("--live needs VITE_YAWMIYATI_SUPABASE_URL and VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY (both public, in .env.production): bun --env-file=.env.production …"); process.exit(2); }
  const from = fixtures ? fixtureSource(fixtures) : liveSource(origin!, key!);
  if (shop) from.picture = async (id) => { try { const r = await fetch(new URL(productMediaPath(id) ?? "", shop), { signal: AbortSignal.timeout(20_000) }); return r.ok ? pictureSize(new Uint8Array(await r.arrayBuffer())) : null; } catch { return null; } };
  const rows = await report(readIds(JSON.parse(readFileSync(file, "utf8"))), from), text = markdown(rows, !!shop);
  if (out) { writeFileSync(out + ".md", text); writeFileSync(out + ".json", JSON.stringify(rows, null, 1)); console.log(`${rows.length} products: ${out}.md, ${out}.json`); } else console.log(text);
}
