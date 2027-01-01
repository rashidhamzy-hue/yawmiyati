// ONE CHANGE EVERYWHERE (owner, 28 Dec 2026; docs/handoff/ADS-SOCIAL-2026-12-28.md, section 12). In made-up stores of all five countries one thing
// changes at Taager at a time. After each change every place that says something about the product is read through the code that really serves it (the
// Worker's copies, the page views, the order code, the feeds, the owner's page, the messages), and all of them must say the new truth. In between, and
// when a step fails, the shopper sees the last correct version or no product at all, never two prices at once, and an order is never taken at a stale price.
//   bun scripts/one-change-sim.ts [--store sa] [--table]     Needs scripts/local-db/run.sh up. No network, no secret; its database copies are its own.
import { COUNTRY, DIGITS, STORES, minor, money, openSim, type Row } from "./local-db/sim-db.ts";
import type { Market } from "../supabase/functions/_shared/brain/markets.ts";

const arg = process.argv.indexOf("--store"), ONLY = arg > 0 ? (process.argv[arg + 1] as Market) : null;
const PLACES = ["product page", "category", "search", "home", "offers page", "sets", "recommendations", "cart", "order form total", "order site", "assistant", "product feeds", "structured data", "admin", "Telegram", "deal list", "ad list", "ad stops"] as const;
type Place = typeof PLACES[number];

if (!ONLY) {
  // One process a store: the Worker's memory is one per process, as it is one per isolate.
  const runs = STORES.map((s) => { const p = Bun.spawn(["bun", import.meta.path, "--store", s], { stdout: "pipe", stderr: "inherit", env: process.env }); return { s, p, out: new Response(p.stdout).text() }; });
  const said = await Promise.all(runs.map(async ({ s, p, out }) => { const t = await out, code = await p.exited, last = t.trim().split("\n").pop() ?? ""; return { s, code, t, r: last.startsWith("{") ? (JSON.parse(last) as Result) : null }; }));
  let bad = false;
  for (const x of said) if (x.code !== 0 || !x.r) { bad = true; console.log(`---- ${x.s}\n${x.t.trim().split("\n").slice(-12).join("\n")}`); }
  if (bad) process.exit(1);
  const all = said.map((x) => x.r!), changes = all[0]!.table.map((r) => r.change);
  if (process.argv.includes("--table")) {
    console.log(`| Change at Taager | What happened | ${PLACES.join(" | ")} |\n|---|---|${PLACES.map(() => "---").join("|")}|`);
    for (const [i, c] of changes.entries()) {
      const same = new Set(all.map((r) => r.table[i]!.what)).size === 1;
      console.log(`| ${c} | ${same ? all[0]!.table[i]!.what : all.map((r) => `${r.store}: ${r.table[i]!.what}`).join("; ")} | ${PLACES.map((p) => { const v = new Set(all.map((r) => r.table[i]!.places[p])); return v.size === 1 ? [...v][0] : [...v].join(" / "); }).join(" | ")} |`);
    }
  }
  console.log(`PASSED: ${all.reduce((n, r) => n + r.checks, 0).toLocaleString("en-US")} checks: ${changes.length} changes and ${all[0]!.failures} failing steps in 5 stores, ${PLACES.length} places`);
  process.exit(0);
}
type Result = { store: Market; checks: number; failures: number; table: { change: string; what: string; places: Record<Place, string> }[] };

// ---------------------------------------------------------------- the storefront's own code, with this database behind it
const ORIGIN = "https://sim.example", KEY = "sb_publishable_sim";
process.env["VITE_YAWMIYATI_SUPABASE_URL"] = ORIGIN; process.env["VITE_YAWMIYATI_SUPABASE_PUBLISHABLE_KEY"] = KEY;
const { publicBrowserConfig } = await import("../src/lib/store/staging-public-config.ts");
const conf = publicBrowserConfig(ORIGIN, KEY);
const edge = await import("../src/lib/store/public-edge.server.ts");
const { setSsrPublicRequest, setSsrCatalogReader } = await import("../src/lib/store/ssr-public-request.ts");
const { loadProductSeo, productHead } = await import("../src/lib/seo/route-head.ts");
const { handleSeoRequest } = await import("../src/lib/seo/endpoints.ts");
const { parsePublicListings } = await import("../src/lib/store/public-catalog.ts");
const { readStoreOffers } = await import("../src/lib/store/store-offers.ts");
const { parseDailyOffers } = await import("../src/lib/store/daily-offers.ts");
const { assistantAnswer } = await import("../src/lib/store/shop-assistant.ts");
const { freeDeliveryState } = await import("../src/lib/store/free-delivery.ts");
const { deliveryFee } = await import("../src/lib/store/delivery-fees.ts");
const { priceCart } = await import("../src/components/store/ShopCartPage.tsx");
const { resolveSets } = await import("../src/components/store/StoreOffersPage.tsx");
const { cartPairs, pairsOf } = await import("../src/lib/store/pairs.ts");
const { importTaagerSync, parseTaagerFile, taagerImportClient } = await import("../src/lib/store/taager-import.ts");
const { prepareSections, taagerPagesClient } = await import("../src/lib/store/taager-pages.ts");
const { afterSync } = await import("../supabase/functions/_shared/learn/after-sync.ts");
const { loadMarketStrict } = await import("../supabase/functions/_shared/brain/taager-facts.ts");
const { submitOrder } = await import("../supabase/functions/_shared/order/submit.ts");
const { requiredRegions } = await import("../supabase/functions/_shared/order/price-order.ts");
const { fixtureConnector } = await import("../supabase/functions/_shared/order/fixtures/connector.ts");
const { productRow } = await import("../supabase/functions/_shared/owner/products.ts");
const { syncWords } = await import("../supabase/functions/_shared/owner/in-sync.ts");
const { productMessage, render } = await import("../supabase/functions/_shared/channel/messages.ts");
const { saveVerdicts } = await import("../supabase/functions/_shared/ads/run.ts");

const S = ONLY, sim = await openSim("one_change_sim_" + S, 6), { owner, asOwner, close } = sim;
const timed = async <T>(name: string, f: () => Promise<T>): Promise<T> => { const t = performance.now(); try { return await f(); } finally { const x = times.get(name) ?? [0, 0]; times.set(name, [x[0] + performance.now() - t, x[1] + 1]); } };
const sql: typeof sim.sql = (q, v) => timed("sql " + q.slice(0, 70), () => sim.sql(q, v));
const service = { ...sim.service, select: (t: string, q: string) => timed("select " + t, () => sim.service.select(t, q)), rpc: (fn: string, a: Record<string, unknown>) => timed("service " + fn, () => sim.service.rpc(fn, a)) } as typeof sim.service;
const call: typeof sim.call = (fn, args, who) => timed(fn, () => sim.call(fn, args, who));
let checks = 0, pairOrders = 0, doing = "";
/** SIM_TIMES=1 prints where the time went. */
const times = new Map<string, [number, number]>();
const slow = () => { if (process.env["SIM_TIMES"]) console.error([...times].sort((a, b) => b[1][0] - a[1][0]).slice(0, 14).map(([k, v]) => `${Math.round(v[0])} ms, ${v[1]} x ${k}`).join("\n")); };
const fail = async (what: string, seen?: unknown): Promise<never> => { slow(); console.log(`FAILED ${S}, ${doing}: ${what} ${seen === undefined ? "" : JSON.stringify(seen, null, 1).slice(0, 3000)}`); await close(); process.exit(1); };
const ok = async (yes: unknown, what: string, seen?: unknown) => { checks++; if (!yes) await fail(what, seen); };

// ---------------------------------------------------------------- made-up products, in US dollars
type P = { key: string; name: string; price: number; cost: number; min: number; max?: number; cat: string; left?: number; stopped?: boolean; sale?: { price: number; cost: number }; second?: number; tiers?: number[]; items?: { key: string; n: number }[]; ours?: boolean };
const p = (key: string, name: string, price: number, cost: number, min: number, cat: string, more: Partial<P> = {}): P => ({ key, name, price, cost, min, cat, left: 205, ...more });
const BASE: P[] = [
  p("COST", "غلاية ماء كهربائية", 25, 13, 18, "kitchen"), p("FEW", "مصفاة معكرونة", 26, 14, 18, "kitchen"), p("MIN", "محمصة خبز", 27, 17, 20, "kitchen"), p("MAX", "خلاط يدوي", 30, 15, 18, "kitchen"), p("TIER", "كوب سيراميك", 24, 13, 15, "kitchen"),
  p("SALE", "مقلاة هواء صغيرة", 30, 16, 20, "kitchen"), p("SECOND", "ميزان مطبخ رقمي", 17, 9, 11, "kitchen"), p("OUT", "مطحنة قهوة", 28, 15, 19, "kitchen", { second: 16 }), p("SET", "طقم علب حفظ الطعام", 29, 15.5, 19, "kitchen", { items: [{ key: "PIECE", n: 2 }, { key: "LID", n: 1 }] }),
  p("GONE", "رف توابل دوار", 24, 13, 16, "organize"), p("STAY", "منظم أدراج", 24, 13, 16, "organize", { second: 14 }), p("BOX", "سلة غسيل قابلة للطي", 23, 12, 15, "organize"),
  p("PIECE", "وعاء زجاجي", 9, 5, 6, "kitchen", { ours: false, left: 64 }), p("LID", "غطاء سيليكون", 9, 5, 6, "kitchen", { ours: false, left: 90 }),
];
const KEYS = [...BASE.map((x) => x.key), "NEW"], sku = (k: string) => `${S.toUpperCase()}ONE${k}`, id = (k: string) => 920000000 + KEYS.indexOf(k), slugs = new Map<string, string>();
const OURS = BASE.filter((x) => x.ours !== false).map((x) => x.key), T0 = Date.now(), at = (hours: number) => new Date(T0 + hours * 3600_000).toISOString(), m = (v: number) => money(S, v);
const band = (n: number) => (n <= 0 ? "not_available" : n < 200 ? `from_${Math.floor(n / 10) * 10}_to_${Math.floor(n / 10) * 10 + 10}` : "from_200_to_210");
function taager(list: P[], from: number) {
  const listing: unknown[] = [], details: Record<string, unknown> = {};
  for (const x of list) {
    const base = { price: m(x.min), originalPrice: m(x.cost), profit: +(m(x.min) - m(x.cost)).toFixed(3), ...(x.max ? { pricingRange: { min: m(x.min), max: m(x.max) } } : {}) }, fin = { ...base, tieredPricing: [{ quantity: 1, price: base.price, profit: base.profit }, ...(x.tiers ?? []).map((q) => ({ quantity: q, price: m(x.min * q * 0.9), profit: +(m(x.min * q * 0.9) - m(x.cost * q * 0.85)).toFixed(3) }))] }, n = id(x.key), type = x.items ? "bundle" : "product", left = x.left ?? 0;
    // A bundle has no stock of its own at Taager: band "not_available", 0 left, and still sold.
    const stock = x.items ? { stockBucket: "not_available", stockRange: "not_available" } : { stockBucket: band(left), stockRange: left > 0 ? "available" : "not_available" }, sold = x.items ? !x.stopped : left > 0;
    const merchantInfo = { orderable: sold, preorderable: true, remainingQuantity: x.items ? 0 : left };
    listing.push({ sku: sku(x.key), productId: n, variantId: n, name: x.name, type, isPrimary: true, financials: fin, stockAvailability: stock });
    details[n] = { productId: n, name: x.name, country: COUNTRY[S], type, active: true, variants: [{ sku: sku(x.key), availability: sold ? "available" : "not_available", merchantInfo, images: [`https://media.taager.com/${String(n).slice(-8)}-1111-4111-8111-111111111111.jpg`], videos: [], description: "وصف", attributes: [],
      analytics: { confirmationRate: 0.8, deliveryRate: 0.8 }, ...(x.items ? { bundleItems: x.items.map((i) => ({ sku: sku(i.key), productId: id(i.key), quantity: i.n })) } : {}),
      financials: { ...fin, discounts: [...(x.sale ? [{ type: "sale", price: m(x.sale.price), profit: +(m(x.sale.price) - m(x.sale.cost)).toFixed(3), startsAt: at(-48).slice(0, 19), expiresAt: at(480).slice(0, 19) }] : []), ...(x.second ? [{ type: "second_placement", price: m(x.second), profit: +(m(x.second) - m(x.cost * 0.8)).toFixed(3), startsAt: at(-48).slice(0, 19), expiresAt: at(480).slice(0, 19) }] : [])] } }] };
  }
  return { source: "taager-merchant-sync", version: 12, created_at: at(from), countries: [{ market: S, country: COUNTRY[S], mode: "full", started_at: at(from), finished_at: at(from + 0.001), complete: true, listing, details, alternatives: {}, errors: [] }], sections: { [S]: { best_seller: { skus: [sku("STAY")], read_at: at(from) } } } };
}
const WHO = await owner(S), db = asOwner(WHO);
async function send(list: P[], from: number) {
  const f = taager(list, from);
  for (const b of parseTaagerFile(f as never)) await importTaagerSync(taagerImportClient(ORIGIN, "k", "t", db), b, true, () => {}, async () => {});
  for (const x of prepareSections(f as never)) await taagerPagesClient(ORIGIN, "k", "t", db).importSections(x);
}

// ---------------------------------------------------------------- the store before: published, pictures approved, the same price for 40 days
await sql("update public.stores set catalog_release_enabled = false where code <> $1", [S]);
await send(BASE, -5); await sql("update public.taager_sync_batches set handled_at = now(), reported_at = now()");
await sql("update public.brain_settings set daily_loop_enabled = true, reprices_by_rules = true, daily_offers_by_rules = true, offers_by_rules = true");
{
  const r = (await sql("insert into public.brain_runs(store_code, stage, status) values ($1, 'review', 'awaiting_review') returning id::text", [S]))[0]!["id"];
  for (const x of BASE.filter((y) => y.ours !== false)) { const slug = `one-${x.key.toLowerCase()}`; slugs.set(x.key, slug);
    await sql(`insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values ($1::uuid, $2, $3, $3, $4, $5, 'selected', 8, $6::text::jsonb, $7::text::jsonb, 'approved')`,
      [r, S, id(x.key), x.name, x.items ? "bundle" : "single", JSON.stringify({ state: "priced", price_minor: minor(S, x.price) }), JSON.stringify({ title: x.name, description: "وصف المنتج.", image_alt: ["صورة"], category: x.cat, seo: { slug }, issues: [] })]); }
  await ok(Number((await call<Row>("brain_publish_approved", { p_store: S, p_run: r }, WHO).catch(() => call<Row>("brain_publish_approved", { p_store: S, p_run_id: r }, WHO)))["published"]) === OURS.length, "the products are published");
  await call("brain_set_release", { p_store: S, p_enabled: true }, WHO).catch(() => null); // Ordering opens only when each kind of Taager offer is confirmed (20270102090000): here a made-up test order did that.
  for (const k of ["sale", "quantity", "second_product", "bundle"]) await call("taager_offer_tested", { p_store: S, p_type: k, p_expected: 1000, p_charged: 1000, p_note: "made-up test order" });
  // An open store has stock control on (20270109090000). Here the syncs are three made-up minutes apart and hours old at once, so any drop would look like
  // thousands sold a day: the safety stock is proven with a real clock in stock-control-sim.ts and set to nothing here.
  await sql("update public.stock_rules set enabled = true, safety_factor = 0 where store_code = $1", [S]);
  await sql("update public.stores set catalog_release_enabled = true, checkout_enabled = true where code = $1", [S]);
  await sql("alter table public.brain_listings disable trigger user"); await sql("update public.brain_listings set price_since = now() - interval '40 days', not_featured = false, extras = extras || jsonb_build_object('main_picture_ok', media->0->>'id')"); await sql("alter table public.brain_listings enable trigger user");
  await sql("insert into public.catalog_release_log(store_code, enabled, changed_by, changed_at) values ($1, true, $2::uuid, now() - interval '60 days')", [S, WHO]);
}
const listing = new Map((await sql("select b.sku, b.listing_id::text as id, l.slug from public.brain_listings b join public.country_listings l on (l.store_code, l.id) = (b.store_code, b.listing_id) where b.store_code = $1", [S])).map((r) => [String(r["sku"]).slice(5), { id: r["id"] as string, slug: r["slug"] as string }]));
const keyOf = new Map([...listing].map(([k, v]) => [v.id, k])), slugKey = new Map([...listing].map(([k, v]) => [v.slug, k])), nameOf = new Map(BASE.map((x) => [x.key, x.name])); nameOf.set("NEW", "مروحة مكتب");
// Two pairs, as the store builds them: a main product and one with a Taager second-product price, a little cheaper than singly.
const setPrice = async (a: string, b: string) => { const r = await sql("select sum(price_minor)::bigint as p from public.brain_listings where store_code = $1 and sku = any(array[$2, $3])", [S, sku(a), sku(b)]); const step = S === "iq" ? 250_000 : S === "om" ? 100 : 100; return Math.round(Number(r[0]!["p"]) * 0.95 / step) * step; };
const m0 = (await loadMarketStrict(service, S)).m;

// ---------------------------------------------------------------- the Worker, with its own clock and a database that can be cut off
let clock = Date.now(), dbUp = true; const bucket = new Map<string, { value: string; at: number; meta?: Record<string, string> | undefined }>();
const network = (async (u: string | URL | Request, init?: RequestInit) => {
  const url = new URL(typeof u === "string" || u instanceof URL ? String(u) : u.url), fn = url.pathname.split("/").pop()!;
  if (!dbUp) throw new TypeError("network");
  if (!url.pathname.startsWith("/rest/v1/rpc/public_")) return new Response("{}", { status: 404 });
  try { return Response.json(await call(fn, JSON.parse(String(init?.body ?? "{}")), { role: "anon" })); } catch (e) { return Response.json({ message: String(e) }, { status: 500 }); }
}) as typeof fetch;
const jobs: Promise<unknown>[] = [];
const FN: Record<string, string> = { public_catalog: "catalog", public_product_page: "product", public_catalog_detail: "detail", public_store_offers: "offers", public_daily_offers: "daily", public_market_facts: "facts", public_product_status: "status" };
const worker = (async (u: string | URL | Request, init?: RequestInit) => {
  const url = new URL(String(u)), name = FN[url.pathname.split("/").pop()!]; if (!name) return network(u, init);
  const b = JSON.parse(String(init?.body ?? "{}")) as Row, q = new URLSearchParams({ store: b["p_store"] }); if (b["p_slug"]) q.set("slug", b["p_slug"]); if (b["p_offset"]) q.set("offset", String(b["p_offset"]));
  return edge.readPublic(edge.planFor(name, q)!, { request: network, cache: null, now: () => clock, origin: conf.origin!, key: conf.key!, waitUntil: (j) => { jobs.push(j.catch(() => null)); },
    bucket: { get: async (k: string) => { const x = bucket.get(k); return x ? { text: async () => x.value, uploaded: new Date(x.at), ...(x.meta ? { customMetadata: x.meta } : {}) } : null; }, put: async (k: string, value: string, o?: { customMetadata?: Record<string, string> }) => { bucket.set(k, { value, at: clock, meta: o?.customMetadata }); return null; } } } as never);
}) as typeof fetch;
setSsrPublicRequest(worker); const catalogue = () => edge.edgeCatalog(S, worker, () => clock); setSsrCatalogReader(catalogue);
/** More than a minute passes for the Worker; every second time in another isolate, which knows only what the bucket holds. */
let turns = 0; const tick = async () => { await Promise.all(jobs.splice(0)); clock += 61_000; if (++turns % 2) edge.resetEdgeMemory();
  // The first visitor after the minute is still answered from the version before while the Worker asks for the new one: the moment the whole store moves on.
  await worker(`${ORIGIN}/rest/v1/rpc/public_store_offers`, { method: "POST", body: JSON.stringify({ p_store: S }) }).catch(() => null); await Promise.all(jobs.splice(0)); await Bun.sleep(5); };

// ---------------------------------------------------------------- what is true now, by the live database
type Truth = { shown: boolean; price: number; own: number; hidden: string | null; two: number; three: number };
async function truth(): Promise<Map<string, Truth>> {
  const st = await sql("select s.sku, s.hidden_reason, b.price_minor::bigint as own, coalesce(d.price_minor, b.price_minor)::bigint as price, s.listing_id::text as id from public.brain_listing_state($1) s join public.brain_listings b on (b.store_code, b.listing_id) = ($1, s.listing_id) left join public.store_daily_live($1) d on d.listing_id = s.listing_id", [S]);
  const q = await sql("select listing_id::text as id, quantity, price_minor::bigint as price from public.store_quantity_offers($1)", [S]);
  return new Map(st.map((r) => { const of = (n: number) => Number(q.find((x) => x["id"] === r["id"] && Number(x["quantity"]) === n)?.["price"] ?? 0); return [String(r["sku"]).slice(5), { shown: r["hidden_reason"] === null, hidden: r["hidden_reason"], price: Number(r["price"]), own: Number(r["own"]), two: of(2), three: of(3) }]; }));
}

// ---------------------------------------------------------------- every place, as the shopper and the owner get it
type Seen = { shown: boolean; price?: number; more?: Row };
type Rows = { listing_id: string; price_minor: string | number; slug: string; title: string; offer?: boolean }[];
const view = async (kind: string, q: Record<string, string>): Promise<Row | null> => { const r = await edge.handlePublicView(kind, new URLSearchParams({ store: S, ...q }), { request: worker, plain: network, origin: conf.origin!, key: conf.key!, now: () => clock }); if (r.status === 503) return null; const b = await r.json() as Row; const raw = b["rows"] ?? b["products"]; return { ...b, list: parsePublicListings(raw, S) }; };
const minorOf = (text: string) => Math.round(Number(text.replace(/[^\d.]/g, "")) * 10 ** DIGITS[S]);
/** The shopper's places. `null`: the place could not be read at all (it then says nothing). */
async function shopper(key: string) {
  const l = listing.get(key)!, name = nameOf.get(key)!, cat = BASE.find((x) => x.key === key)!.cat;
  const loaded = await loadProductSeo(S, l.slug).catch((e) => ({ thrown: e })) as Row | null, head = loaded && !("thrown" in loaded) ? productHead(S, loaded as never) as Row : null, page = loaded && !("thrown" in loaded) && !loaded["unavailable"] ? loaded : null;
  const ld = head ? JSON.parse(String(head["scripts"]?.[0]?.children ?? "{}").replace(/\\u003c/g, "<")) as Row : null, product = (ld?.["@graph"] as Row[] | undefined)?.find((n) => n["@type"] === "Product");
  const [category, search, sheet, home, offers, cartRows, assist, related] = await Promise.all([view("section", { slug: cat }), view("search", { q: name }), view("search", { q: name, quick: "1", size: "10" }), view("home", {}), view("offers", {}), view("cart", { ids: l.id }), view("assistant", { q: name }), view("related", { slug: listing.get("STAY")!.slug })]);
  const raw = await readStoreOffers(S, worker).catch(() => null), daily = await worker(`${ORIGIN}/rest/v1/rpc/public_daily_offers`, { method: "POST", body: JSON.stringify({ p_store: S }) }).then(async (r) => (r.ok ? parseDailyOffers(await r.json(), S) : null));
  const feed = async (path: string) => { const r = await handleSeoRequest(new Request("https://yawmiyati.shop" + path), async () => catalogue(), async () => raw?.bundles.map((b) => b.slug) ?? [], async () => raw?.free_delivery?.threshold_minor ?? null, async () => ({ feed_google: true, feed_snapchat: true, feed_tiktok: true }), async () => raw?.bundles ?? []).catch(() => null); if (!r || r.status !== 200) return null;
    return new Map([...(await r.text()).matchAll(/<item>([\s\S]*?)<\/item>/g)].filter((x) => /<link>[^<]*\/p\//.test(x[1]!)).map((x) => { const t = (n: string) => new RegExp(`<g:${n}>([^<]*)</g:${n}>`).exec(x[1]!)?.[1]; return [decodeURIComponent(/\/p\/([^<?&#]+)/.exec(x[1]!)?.[1] ?? ""), { price: minorOf(t("sale_price") ?? t("price") ?? ""), out: /out.of.stock/.test(t("availability") ?? "") }]; })); };
  return { l, loaded, page, product, category, search, sheet, home, offers, cartRows, assist, related, raw, daily, google: await feed(`/feeds/google-${S}.xml`), meta: await feed(`/feeds/meta-${S}.xml`) };
}
type Shop = Awaited<ReturnType<typeof shopper>>;
const rowsOf = (v: Row | null) => (v ? (v["list"] as Rows) : null), pick = (v: Row | null, idOf: string): Seen | null => { const r = rowsOf(v); if (!r) return null; const x = r.find((y) => y.listing_id === idOf); return x ? { shown: true, price: Number(x.price_minor) } : { shown: false }; };
/** Every price any place shows for the product: a mix is more than one. */
/** What the product page charges for one piece: today's lower price when it carries one (ApprovedProductPage). */
const pagePrice = (page: Row) => Number(page["page"]?.sale?.price_minor ?? page["price_minor"]);
function placesSeen(s: Shop): [string, number][] {
  const out: [string, number][] = [], add = (place: string, x: Seen | null) => { if (x?.shown && x.price) out.push([place, x.price]); };
  for (const k of ["category", "search", "sheet", "home", "offers", "cartRows", "assist", "related"] as const) add(k, pick(s[k], s.l.id));
  if (s.page) out.push(["page", pagePrice(s.page)]); if (s.product?.["offers"]?.price) out.push(["structured data", minorOf(String(s.product["offers"].price))]);
  for (const k of ["google", "meta"] as const) { const f = s[k]?.get(s.l.slug); if (f && !f.out) out.push([k, f.price]); } const d = s.daily?.offers.find((o) => o.listing_id === s.l.id); if (d) out.push(["daily", d.price_minor]); return out;
}
const pricesSeen = (s: Shop) => placesSeen(s).map((x) => x[1]);

// ---- an order, from the cart's own sum to the order site
const connector = fixtureConnector(KEYS.map(sku)); let people = 0;
const PHONE: Record<Market, (n: number) => string> = { sa: (n) => "05" + n, ae: (n) => "05" + n, om: (n) => "9" + String(n).slice(1), eg: (n) => "010" + n, iq: (n) => "0770" + String(n).slice(1) }, CITY: Record<Market, string> = { sa: "الرياض", ae: "دبي", om: "مسقط", eg: "القاهرة", iq: "بغداد" };
async function order(lines: Row[], total: number) {
  const n = 21345678 + (people++ * 7919) % 60_000_000; await sql("truncate public.order_attempts, public.store_orders, public.order_quality_queue, public.customer_risk cascade").catch(() => null);
  const before = connector.orders.length, r = await submitOrder({ market: S, event_id: crypto.randomUUID(), lines, form: { name: "سارة أحمد", phone: PHONE[S](n), city: CITY[S], address: "حي النخيل شارع 12", notes: "" }, destination: requiredRegions(S)[0], expected_total_minor: total } as never,
    { rpc: (fn: string, a: Record<string, unknown>) => call(fn, a), connector, hashKey: "k".repeat(40), caller: `10.0.0.${people % 250}|phone${people}`, address: `10.0.${people % 250}.7` } as never);
  return { body: r.body as Row, sent: connector.orders.length > before ? connector.orders[connector.orders.length - 1]!.order : null };
}
function cartOf(s: Shop, lines: { key: string; quantity: number }[]) {
  const rows = (rowsOf(s.cartRows) ?? []) as never, offers = new Map(lines.map((l) => [listing.get(l.key)!.id, ((s.page?.["page"]?.quantity_offers ?? []) as { quantity: number; price_minor: number }[])]));
  const cart = priceCart(lines.map((l) => ({ kind: "item", listing_id: listing.get(l.key)!.id, slug: listing.get(l.key)!.slug, title: "x", image: null, quantity: l.quantity })) as never, rows, [], offers as never), fd = freeDeliveryState(cart.lines as never, s.raw ?? { free_delivery: null }, cart.blocked);
  return { blocked: cart.blocked, subtotal: Number(cart.subtotal), total: Number(cart.subtotal) + (fd.free ? 0 : deliveryFee(S)) };
}

// ---------------------------------------------------------------- after a change: every place against the truth
const later = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
const refresh = async () => { await call("public_snapshot_refresh_due", {}); };
async function everywhere(key: string, stock: "in" | "out" | "gone"): Promise<Record<Place, string>> {
  const t = await truth(), now = t.get(key)!, s = await shopper(key), said = {} as Record<Place, string>, wants = (v: Seen | null) => !!v && v.shown === now.shown && (!now.shown || v.price === now.price);
  const shownText = now.shown ? "new state" : "gone";
  // No list, anywhere, holds a product at another price than the live one, or one that is not on sale.
  for (const [place, v] of [["category", s.category], ["search", s.search], ["search sheet", s.sheet], ["home", s.home], ["offers page", s.offers], ["cart", s.cartRows], ["assistant", s.assist], ["recommendations", s.related]] as const) {
    const rows = rowsOf(v); await ok(rows, `${place} answers`); for (const r of rows!) { const x = t.get(keyOf.get(r.listing_id)!)!; await ok(x.shown && Number(r.price_minor) === x.price, `${place}: ${keyOf.get(r.listing_id)} as it is now`, { r, x }); await ok(!r.offer || x.two || x.three, `${place}: a quantity badge only with a quantity price`, r); }
  }
  // 1. The product page and its structured data.
  if (now.shown) {
    await ok(s.page && pagePrice(s.page) === now.price && Number(s.page["price_minor"]) === now.own, "product page: the live price", { page: s.page && pagePrice(s.page), now });
    const q = (s.page!["page"]?.quantity_offers ?? []) as { quantity: number; price_minor: number }[]; await ok((q.find((x) => x.quantity === 2)?.price_minor ?? 0) === now.two && (q.find((x) => x.quantity === 3)?.price_minor ?? 0) === now.three, "product page: the live quantity prices", { q, now });
    await ok(minorOf(String(s.product?.["offers"]?.price)) === now.price && /InStock/.test(s.product!["offers"].availability), "structured data: the live price", s.product);
  } else { await ok(!s.page, "product page: no price and no button", s.page); await ok(!s.product || (!s.product["offers"]?.price && /OutOfStock/.test(s.product["offers"].availability)), "structured data: no price, not in stock", s.product); }
  said["product page"] = said["structured data"] = shownText;
  // 2. The lists. The section and the search by its own name must hold a product that is on sale.
  await ok(wants(pick(s.category, s.l.id)), "category", { seen: pick(s.category, s.l.id), now }); await ok(wants(pick(s.search, s.l.id)) && wants(pick(s.sheet, s.l.id)), "search", { seen: pick(s.search, s.l.id), sheet: pick(s.sheet, s.l.id), now });
  await ok(rowsOf(s.home)!.length >= 3, "home shows products"); for (const x of [s.home, s.offers, s.related]) { const v = pick(x, s.l.id); await ok(!v?.shown || wants(v), "home, offers and suggestions"); }
  const said2 = (v: Row | null) => (pick(v, s.l.id)?.shown ? "new state" : now.shown ? "nothing old" : "gone"); said["category"] = said["search"] = shownText; said["home"] = said2(s.home); said["recommendations"] = said2(s.related);
  // 3. Today's offers, and our own sets: a set stands only while all its pieces do.
  const live = await call<Row>("public_store_offers_live", { p_store: S }), day = s.daily?.offers ?? []; for (const o of day) { const x = t.get(keyOf.get(o.listing_id)!)!; await ok(x.shown && x.price === o.price_minor, "today's offers: the live price", { o, x }); }
  const inDay = day.some((o) => o.listing_id === s.l.id); await ok(inDay === (now.shown && now.price < now.own), "a lower price of today is in today's offers, and only then", { inDay, now }); said["offers page"] = inDay ? "new state" : said2(s.offers);
  await ok(s.raw && JSON.stringify(s.raw.bundles.map((b) => [b.id, b.price_minor])) === JSON.stringify((live["bundles"] as Row[]).map((b) => [b["id"], b["price_minor"]])), "sets: exactly the live ones", { copy: s.raw?.bundles, live: live["bundles"] });
  for (const set of resolveSets(s.raw!.bundles, rowsOf(s.offers)! as never)) { await ok(set.parts.every((x) => t.get(keyOf.get(x.row.listing_id)!)!.shown), "sets: every piece is on sale"); await ok(Number(set.separate) === set.parts.reduce((n, x) => n + t.get(keyOf.get(x.row.listing_id)!)!.price * x.quantity, 0), "sets: 'separately' is today's sum"); }
  const holds = s.raw!.bundles.some((b) => b.items.some((i) => i.listing_id === s.l.id)); await ok(now.shown || !holds, "sets: none with a product that is not sold"); said["sets"] = holds ? "new state" : now.shown ? "nothing old" : "gone";
  // "Add this for X": the product page and the cart offer the same live pair, the cart's sum is the pair's price, and the order goes out at it, with both SKUs.
  const choices = pairsOf(s.l.id, s.raw!.bundles, rowsOf(s.related)! as never), own = s.raw!.bundles.filter((b) => b.items[0]!.listing_id === s.l.id);
  for (const c of choices) await ok(c.add_minor + c.saving === BigInt(t.get(keyOf.get(c.second.listing_id)!)!.price) && c.add_minor + BigInt(now.price) === BigInt(c.bundle.price_minor), "pair: one saving, counted from today's prices", { add: String(c.add_minor), saving: String(c.saving) });
  if (now.shown && now.price === now.own) await ok(choices.length === own.length, "pair: every live pair of the product stands on its page", { choices: choices.length, own });
  if (choices[0]) { const b = choices[0].bundle, ids = b.items.map((i) => i.listing_id), rows = rowsOf(await view("cart", { ids: ids.join() }))!;
    await ok(cartPairs([s.l.id], [], s.raw!.bundles, rows as never).some((c) => c.bundle.id === b.id), "pair: offered in the cart too"); const c = priceCart([{ kind: "bundle", bundle_id: b.id, slug: b.slug, title: "x", image: null, quantity: 1 }] as never, rows as never, s.raw!.bundles, new Map() as never);
    const fee = freeDeliveryState(c.lines as never, s.raw!, c.blocked).free ? 0 : deliveryFee(S), sent = await order([{ kind: "bundle", bundle_id: b.id, quantity: 1 }], Number(c.subtotal) + fee);
    await ok(!c.blocked && Number(c.subtotal) === Number(b.price_minor) && sent.body["status"] === "ok" && sent.sent!.line_items.length === 2 && sent.sent!.line_items.reduce((n, x) => n + minorOf(x.total), 0) === Number(b.price_minor), "pair: cart, order and parcel agree", { sent: sent.body, b }); pairOrders++; }
  // 4. The cart, the order form's total and the parcel that is sent: 1 piece, and 3 together with another product.
  const one = cartOf(s, [{ key, quantity: 1 }]); await ok(one.blocked === !now.shown && (!now.shown || one.subtotal === now.price), "cart", { one, now }); said["cart"] = shownText;
  const lines = [{ kind: "item", listing_id: s.l.id, quantity: 1 }], sent = await order(lines, now.shown ? one.total : now.price + deliveryFee(S));
  if (now.shown) { await ok(sent.body["status"] === "ok" && sent.body["total_minor"] === one.total, "order form: the total the cart showed is the total that is charged", sent.body); const li = sent.sent!.line_items.filter((x) => x.sku === sku(key)); await ok(li.length === 1 && minorOf(li[0]!.total) === now.price, "order site: this SKU at this price", sent.sent);
    const three = cartOf(s, [{ key, quantity: 3 }]), t3 = await order([{ kind: "item", listing_id: s.l.id, quantity: 3 }], three.total); const left = TAAGER.find((y) => y.key === key)?.left ?? 0; await ok(left > 0 && left < 20 ? t3.body["status"] === "short" && !t3.sent : t3.body["status"] === "ok" && t3.body["total_minor"] === three.total, "three pieces: cart and order agree, or told how many can be sent", { three, body: t3.body }); }
  else await ok(sent.body["status"] === "unavailable" && !sent.sent, "order form and order site: refused", sent);
  said["order form total"] = said["order site"] = now.shown ? "new state" : "refused";
  // 5. The assistant and the feeds.
  const a = assistantAnswer(nameOf.get(key)!, S, rowsOf(s.assist) as never, s.raw!.free_delivery?.threshold_minor ?? null, null, null, true); for (const r of a.products) { const x = t.get(keyOf.get(r.listing_id)!)!; await ok(x.shown && Number(r.price_minor) === x.price, "assistant: only live prices", { r, x }); } await ok(a.products.some((r) => r.listing_id === s.l.id) === now.shown, "assistant: names the product exactly while it is sold", a); said["assistant"] = shownText;
  for (const f of [s.google, s.meta]) { await ok(f, "feeds answer"); const inStock = [...f!].filter(([, v]) => !v.out); await ok(inStock.length === [...t.values()].filter((x) => x.shown).length, "feeds: every product on sale and no other", { n: inStock.length }); for (const [slug, v] of inStock) await ok(t.get(slugKey.get(slug)!)?.price === v.price, "feeds: the live price", { slug, v });
    // What ran out stays a week as out of stock; what Taager removed leaves at once.
    for (const [slug, v] of f!) if (v.out) await ok(!t.get(slugKey.get(slug)!)!.shown, "feeds: out of stock only what is not sold", slug); if (!now.shown) await ok(!!f!.get(s.l.slug)?.out === (stock !== "gone"), "feeds: out of stock, or gone when Taager removed it", { stock, f: f!.get(s.l.slug) }); } said["product feeds"] = now.shown ? "new state" : stock === "gone" ? "gone" : "out of stock";
  // The address itself: 200 and out of stock with products that can be bought, or (removed) 301 to a very close product or 410 with products; never a bare error.
  if (!now.shown) { const u = s.loaded as Row, e = u["thrown"] as Row | undefined, near = (e ? e["data"]?.["similar"] : u["similar"]) as Row[] | undefined;
    if (stock === "gone") await ok(e && (e["status"] === 301 || e["options"]?.["statusCode"] === 301 || (e["data"]?.["gone"] === true && near!.length > 0)), "the address of a removed product", e); else await ok(u["unavailable"] === true && near!.length > 0, "the address of a product that ran out", u);
    await ok((near ?? []).every((x) => t.get(keyOf.get(x["listing_id"])!)!.shown && Number(x["price_minor"]) === t.get(keyOf.get(x["listing_id"])!)!.price), "the products in its place are on sale, at today's price", near); said["product page"] = stock === "gone" ? "gone, others shown" : "out of stock, others shown"; }
  // A running ad for it: the minute clock stops it for the same reason.
  const stop = (await sql("select public.ads_blocker_product(jsonb_populate_record(null::public.ad_campaigns, jsonb_build_object('store_code', $1::text, 'channel', 'meta', 'name', 'sim', 'slug', $2::text, 'listing_id', $3::text)), now()) as v", [S, s.l.slug, s.l.id]))[0]!["v"] as string | null, sold = ["out_of_stock", "product_hidden"];
  await ok(now.shown ? !sold.includes(stop!) : sold.includes(stop!), "ad stops: a running ad stops when the product is not sold, and only then", { stop, now }); const few = (TAAGER.find((y) => y.key === key)?.left ?? 0) < 20 && !TAAGER.find((y) => y.key === key)?.items; if (now.shown && few && stock === "in" && key === "FEW") await ok(stop === "nearly_out", "ad stops: nearly out", stop); said["ad stops"] = now.shown ? (stop === "nearly_out" ? "stopped: few left" : "may run") : "stopped";
  // 6. The owner: the products page, Telegram, the deal list and the ad list.
  const facts = await call<Row>("product_facts", { p_store: S }), f = (facts["rows"] as Row[]).find((x) => x["id"] === s.l.id)!, row = productRow(S, f as never, facts["free_from"], { per_usd: facts["per_usd"] }), x = now, list = TAAGER.find((y) => y.key === key);
  await ok(row.shown === x.shown && minorOf(row.price_local) === (f["sale_minor"] ?? x.own) && (stock === "in" ? row.stock_state === "in" : row.stock_state === stock), "admin: state, price and stock", { row, x, stock });
  if (list) await ok(Number(f["cost_minor"]) === minor(S, list.cost) && Number(f["minimum_minor"]) === minor(S, list.min), "admin: Taager's cost and lowest price of today", { f: [f["cost_minor"], f["minimum_minor"]], list }); if (!x.shown) await ok(row.hidden_why, "admin: says why"); said["admin"] = "new state";
  const text = productMessage(S, f as never, facts["free_from"], { per_usd: facts["per_usd"] }).text; await ok(x.shown ? text.includes("On sale.") : text.includes("Not on sale: " + row.hidden_why!.slice(0, 12)), "Telegram: the product", text); await ok(text.includes(`Stock at Taager: ${row.stock}`), "Telegram: the stock", text); said["Telegram"] = "new state";
  const deals = await call<Row[]>("brain_deal_list", { p_store: S, p_limit: 50 }); for (const d of deals) { const y = t.get(keyOf.get(d["listing_id"])!)!; await ok(y.shown && Number(d["price_minor"]) === y.own && Number(d["today_price_minor"] ?? y.price) === y.price, "deal list: live prices only", { d, y }); } said["deal list"] = deals.some((d) => d["listing_id"] === s.l.id) ? "new state" : x.shown ? "nothing old" : "gone";
  await saveVerdicts({ rpc: (fn: string, args: Record<string, unknown>) => (args["p_store"] === S || fn !== "product_facts" ? call(fn, args) : Promise.resolve({ store: args["p_store"], free_from: null, rows: [] })) as never, now: Date.now, platforms: {}, poster: null } as never);
  const verdicts = await sql("select listing_id::text as id, ok, profit_usd::float as profit from public.ad_verdicts where store_code = $1", [S]); for (const v of verdicts) await ok(t.get(keyOf.get(v["id"])!)!.shown, "ad list: only products on sale", v);
  const mine = verdicts.find((v) => v["id"] === s.l.id); await ok(!!mine === x.shown && (!mine || Math.abs(mine["profit"] - row.ad_profit!) < 0.011), "ad list: judged on today's figures", { mine, ad: row.ad_profit }); said["ad list"] = x.shown ? "new state" : "gone";
  return said;
}

// ---------------------------------------------------------------- one change after another
let TAAGER = BASE, hours = -4.5; const table: Result["table"] = []; let failures = 0;
const edit = (key: string, e: Partial<P> | null) => TAAGER.flatMap((x) => (x.key !== key ? [x] : e === null ? [] : [{ ...x, ...e }]));
const news = async (key: string) => (await sql("select kind from public.taager_changes where market = $1 and sku = $2 and batch_id = (select id from public.taager_sync_batches where market = $1 order by imported_at desc limit 1)", [S, sku(key)])).map((r) => r["kind"] as string);
/** Between a change and the finished work: the last correct version, the new one, or nothing; one price in all places; no order at a price that is no longer true. */
async function never(key: string, old: Truth, what: string) {
  const now = (await truth()).get(key)!, s = await shopper(key), seen = [...new Set(pricesSeen(s))]; await ok(seen.length <= 1, `${what}: one price in every place, never a mix`, { seen: placesSeen(s), old, now, turns });
  await ok(seen.every((x) => x === old.price || (now.shown && x === now.price)), `${what}: the last correct price, the new one, or none`, { seen, old, now });
  const c = cartOf(s, [{ key, quantity: 1 }]); if (c.blocked || !s.cartRows) return; const r = await order([{ kind: "item", listing_id: s.l.id, quantity: 1 }], c.total);
  if (r.sent) await ok(now.shown && minorOf(r.sent.line_items[0]!.total) === now.price, `${what}: an order goes out only at a price that holds now`, { r, now }); else await ok(["unavailable", "price_changed"].includes(r.body["status"]), `${what}: an old price is told, never charged`, r.body);
}
async function work(dieAt?: string) {
  const j = await call<{ store: Market; batch: string } | null>("taager_after_sync_take", { p_now: later(3) }); if (!j) return false;
  const dying = dieAt ? { ...service, select: service.select, rpc: (fn: string, a: Record<string, unknown>) => (fn === dieAt ? Promise.reject(Error("the function died")) : service.rpc(fn, a)) } : service;
  try { await afterSync(dying as never, S, m0, j.batch); } catch (e) { if (!dieAt) throw e; await sql("update public.taager_sync_batches set lease_until = now() - interval '1 minute' where id = $1::uuid", [j.batch]); return false; } return true;
}
async function message() {
  const n = await call<number | null>("taager_sync_report", { p_now: later(6) }); await ok(n, "one message after the sync");
  const p = (await sql("select payload from public.owner_channel_outbox where id = $1", [n]))[0]!["payload"] as Row; return { payload: p, text: render({ id: 1, via: "telegram", kind: "taager_sync", store: null, payload: p, chat: 1 } as never).text };
}
type Want = { kinds: string[]; stock?: "in" | "out" | "gone"; test: (now: Truth, old: Truth) => boolean; says: RegExp; what: (now: Truth, old: Truth) => string };
async function change(name: string, key: string, list: P[], w: Want) {
  doing = name; const old = (await truth()).get(key)!; TAAGER = list; hours += 0.05; await send(TAAGER, hours); await tick();
  for (const k of w.kinds) await ok((await news(key)).includes(k), `recorded as ${k}`, await news(key));
  await never(key, old, "right after the sync"); await ok(await work(), "the work after the sync"); await tick(); await never(key, old, "after the work, before the new copy");
  await refresh(); await tick(); const now = (await truth()).get(key)!; await ok(w.test(now, old), "the expected result", { now, old });
  const places = await everywhere(key, w.stock ?? "in"), msg = await message(); await ok(w.says.test(msg.text), "Telegram: the sync message says it", msg.text);
  const c = msg.payload["in_sync"] as Row[]; await ok(c.length === 1 && c[0]!["ok"], "the comparison with Taager: in sync", c); await ok(syncWords(c as never, [S]).ok, "said in words"); await ok(msg.text.includes("Taager"), "text");
  const adm = await call<Row[]>("owner_sync_state", {}, WHO); await ok(adm.length === 1 && adm[0]!["ok"], "admin: the same answer", adm);
  table.push({ change: name, what: w.what(now, old), places });
}
const dir = (now: Truth, old: Truth) => (now.price > old.price ? "price raised" : now.price < old.price ? "price lowered" : "price unchanged"), min = (k: string) => TAAGER.find((x) => x.key === k)!;

const min0 = (k: string) => BASE.find((x) => x.key === k)!;
doing = "before";
{ // The pairs, saved and approved as the nightly step does.
  const pairs: [string, string][] = [["COST", "OUT"], ["GONE", "STAY"]];
  for (const [i, [a, b]] of pairs.entries()) await sql(`insert into public.store_offers(store_code, kind, title, slug, price_minor, items, status, meta) values ($1, 'bundle', $2, $3, $4, $5::text::jsonb, 'approved', '{"theme":"pair"}'::jsonb)`, [S, `طقم ${i + 1}`, `one-set-${i + 1}`, await setPrice(a, b), JSON.stringify([a, b].map((k) => ({ listing_id: listing.get(k)!.id, quantity: 1 })))]).catch(async (e) => { await fail("the pairs are saved", String(e)); });
}
await call("public_snapshot_refresh", { p_store: S }); await everywhere("STAY", "in");
await ok((await call<Row>("public_store_offers", { p_store: S }))["bundles"].length === 2, "two pairs are on sale");

await change("Cost up", "COST", edit("COST", { cost: 22, min: 24 }), { kinds: ["cost_up"], test: (n, o) => n.shown && n.price > o.price, says: /cost more at Taager/, what: dir });
await change("Cost down", "COST", edit("COST", { cost: 13, min: 18 }), { kinds: ["cost_down"], test: (n, o) => n.shown && n.price <= o.price, says: /Taager sync done/, what: dir });
await change("Few pieces left", "FEW", edit("FEW", { left: 7 }), { kinds: [], test: (n, o) => n.shown && n.price === o.price, says: /Taager sync done/, what: () => "on sale, no ad" });
await change("Many pieces again", "FEW", edit("FEW", { left: 205 }), { kinds: [], test: (n, o) => n.shown && n.price === o.price, says: /Taager sync done/, what: () => "on sale" });
await change("Minimum price up", "MIN", edit("MIN", { min: 29 }), { kinds: ["minimum_up"], test: (n, o) => n.shown && n.price > o.price && n.price >= minor(S, 29), says: /price/, what: dir });
await change("Maximum price down", "MAX", edit("MAX", { max: 26 }), { kinds: ["maximum_down"], test: (n, o) => n.shown && n.price < o.price && n.price <= minor(S, 26), says: /price/, what: dir });
await change("Quantity price", "TIER", edit("TIER", { tiers: [2, 3] }), { kinds: ["tiers_changed"], test: (n, o) => n.shown && n.own === o.own && !o.two && !o.three && (n.two > 0 || n.three > 0), says: /Taager sync done/, what: () => "a price for 2 or 3 pieces appears" });
await change("Quantity price ends", "TIER", edit("TIER", { tiers: undefined }), { kinds: ["tiers_changed"], test: (n, o) => n.shown && n.own === o.own && (o.two > 0 || o.three > 0) && !n.two && !n.three, says: /Taager sync done/, what: () => "the price for 2 or 3 pieces is gone" });
// A new day: today's list is empty, so Taager's sale gets its place today and not only tomorrow.
await sql("delete from public.store_daily_offers where store_code = $1", [S]); await refresh(); await tick();
await change("Sale starts", "SALE", edit("SALE", { sale: { price: 17, cost: 11 } }), { kinds: ["sale_started"], test: (n) => n.shown && n.price < n.own, says: /new on sale/, what: () => "today's lower price" });
await change("Sale ends", "SALE", edit("SALE", { sale: undefined }), { kinds: ["sale_ended"], test: (n, o) => n.shown && n.price === n.own && o.price < o.own, says: /off sale/, what: () => "back to the normal price" });
await change("Second-product price", "SECOND", edit("SECOND", { second: 9 }), { kinds: ["addon_changed"], test: (n, o) => n.shown && n.own === o.own, says: /Taager sync done/, what: () => "a pair with it appears" });
const pairsWith = async (k: string) => ((await call<Row>("public_store_offers_live", { p_store: S }))["bundles"] as Row[]).filter((b) => b["items"][1]["listing_id"] === listing.get(k)!.id).length;
await ok(await pairsWith("SECOND"), "a pair whose second product is the one with Taager's new price"); doing = "the main product of the new pair"; await everywhere("MAX", "in"); await ok(pairOrders > 0, "pairs were ordered");
await change("Second-product price ends", "SECOND", edit("SECOND", { second: undefined }), { kinds: ["addon_changed"], test: (n, o) => n.shown && n.own === o.own, says: /Taager sync done/, what: () => "its pairs are gone" });
await ok(!(await pairsWith("SECOND")), "no pair without Taager's second-product price");
await change("Stock to zero", "OUT", edit("OUT", { left: 0 }), { kinds: ["out_of_stock"], stock: "out", test: (n) => n.hidden === "out_of_stock", says: /out of stock/, what: () => "hidden" });
await change("Stock back", "OUT", edit("OUT", { left: 120 }), { kinds: ["back_in_stock"], test: (n) => n.shown, says: /back in stock/, what: () => "on sale again" });
await change("A bundle's piece runs out", "SET", edit("PIECE", { left: 1 }), { kinds: ["out_of_stock"], stock: "out", test: (n) => n.hidden === "out_of_stock", says: /out of stock/, what: () => "bundle hidden" });
await change("The piece is back", "SET", edit("PIECE", { left: 80 }), { kinds: ["back_in_stock"], test: (n) => n.shown, says: /back in stock/, what: () => "bundle on sale again" });
{
  // Bundle contents: the page describes another box, so the product waits. That is the one change that is not "in sync" by itself: a page must be corrected.
  doing = "Bundle contents"; const old = (await truth()).get("SET")!; TAAGER = edit("SET", { items: [{ key: "PIECE", n: 4 }, { key: "LID", n: 1 }] }); hours += 0.05; await send(TAAGER, hours); await tick();
  await ok((await news("SET")).includes("contents_changed"), "recorded"); await never("SET", old, "right after the sync"); await ok(await work(), "work"); await refresh(); await tick(); const now = (await truth()).get("SET")!; await ok(now.hidden === "bundle_contents_changed", "hidden until its page is corrected", now);
  const places = await everywhere("SET", "in"), msg = await message(), c = msg.payload["in_sync"] as Row[]; await ok(!c[0]!["ok"] && c[0]!["why"]["bundle_page"] === 1 && /Not in sync with Taager/.test(msg.text) && /1 bundle hidden because Taager changed what is inside/.test(msg.text), "Telegram: not in sync, and why", { c, text: msg.text }); table.push({ change: "Bundle contents", what: "hidden, page to correct", places });
  TAAGER = edit("SET", { items: BASE.find((x) => x.key === "SET")!.items! }); hours += 0.05; await send(TAAGER, hours); await work(); await refresh(); await tick(); await message(); await ok((await truth()).get("SET")!.shown, "the old box again: back on sale");
}
{
  // A product Taager adds is news, not a product of ours: no shopper's place may name it.
  doing = "New product"; TAAGER = [...TAAGER, p("NEW", nameOf.get("NEW")!, 24, 9, 15, "home", { ours: false })]; hours += 0.05; await send(TAAGER, hours); await tick(); await ok((await news("NEW")).includes("new_product"), "recorded"); await work(); await refresh(); await tick();
  const places = await everywhere("STAY", "in"); for (const k of ["product page", "category", "search", "home", "offers page", "sets", "recommendations", "assistant", "product feeds", "structured data"] as Place[]) places[k] = "not shown"; for (const k of ["cart", "order form total", "order site", "deal list", "ad list"] as Place[]) places[k] = "cannot be";
  for (const v of [await view("search", { q: nameOf.get("NEW")! }), await view("assistant", { q: nameOf.get("NEW")! })]) await ok(!rowsOf(v)!.some((r) => r.title === nameOf.get("NEW")), "nobody finds a product we do not sell"); const msg = await message(); await ok(/New at Taager<\/b>: 1 product/.test(msg.text) && (msg.payload["in_sync"] as Row[])[0]!["ok"], "Telegram: one new product, in sync", msg.text); places["admin"] = "counted as new"; places["Telegram"] = "new state"; table.push({ change: "New product", what: "news only, until we list it", places });
}
await change("Product removed", "GONE", edit("GONE", null), { kinds: ["gone"], stock: "gone", test: (n) => n.hidden === "missing_from_catalogue", says: /gone from Taager/, what: () => "hidden" });
await change("Product back at Taager", "GONE", [...TAAGER, min0("GONE")], { kinds: [], test: (n) => n.shown, says: /Taager sync done/, what: () => "on sale again, same address" });

{
  // Stock control (30 Dec 2026, docs/handoff/STOCK-CONTROL.md): our own orders keep the last pieces between two syncs.
  // Within one Worker minute, before any rebuild, no place shows the product; when the orders are cancelled it is back everywhere, without a sync.
  doing = "our orders take the last piece"; const box = listing.get("BOX")!.slug; await call("owner_stock_lock", { p_store: S, p_slug: box, p_pieces: 200 }, WHO); await refresh(); await tick(); const old = (await truth()).get("BOX")!; await ok(old.shown, "on sale while there are pieces", old); await everywhere("BOX", "in");
  await sql("insert into public.stock_holds(store_code, order_number, sku, pieces) values ($1, 'SIM-RUSH', $2, 200)", [S, sku("BOX")]); await call("stock_tick", {}); await tick(); const cut = await shopper("BOX"); await ok(!pricesSeen(cut).length, "within a minute no place shows it, before any rebuild", placesSeen(cut)); await never("BOX", old, "right after the last piece");
  await refresh(); await tick(); const now = (await truth()).get("BOX")!; await ok(now.hidden === "stock_closed", "closed for now", now); table.push({ change: "Our own orders take the last piece", what: "closed for now, no sync needed", places: await everywhere("BOX", "in") });
  await sql("update public.stock_holds set released_at = now() where store_code = $1 and order_number = 'SIM-RUSH'", [S]); await call("stock_tick", {}); await refresh(); await tick(); await ok((await truth()).get("BOX")!.shown, "back by itself"); table.push({ change: "Those orders are cancelled", what: "on sale again", places: await everywhere("BOX", "in") });
  await call("owner_stock_lock", { p_store: S, p_slug: box, p_pieces: 0 }, WHO); await refresh(); await tick(); await everywhere("BOX", "in");
}

// ---------------------------------------------------------------- Taager charges something else than it lists: that kind of offer is off, everywhere, at once
{
  TAAGER = edit("TIER", { tiers: [2, 3] }); TAAGER = edit("SECOND", { second: 9 }); hours += 0.05; await send(TAAGER, hours); await work(); await refresh(); await tick(); await message();
  doing = "a quantity price is charged wrongly"; const old = (await truth()).get("TIER")!; await ok(old.two || old.three, "a quantity price is on sale", old); await call("taager_offer_tested", { p_store: S, p_type: "quantity", p_expected: 1000, p_charged: 1200, p_note: "made-up wrong charge" });
  await tick(); await never("TIER", old, "right after"); await refresh(); await tick(); const now = (await truth()).get("TIER")!; await ok(now.shown && now.price === old.price && !now.two && !now.three, "no quantity price is left", now); table.push({ change: "Taager charges a quantity price wrongly", what: "no quantity prices in this store, the owner is told", places: await everywhere("TIER", "in") });
  doing = "a second product is charged wrongly"; await ok((await call<Row>("public_store_offers", { p_store: S }))["bundles"].length > 0, "pairs are on sale"); await call("taager_offer_tested", { p_store: S, p_type: "second_product", p_expected: 1000, p_charged: 1200, p_note: "made-up wrong charge" });
  await refresh(); await tick(); await ok((await call<Row>("public_store_offers", { p_store: S }))["bundles"].length === 0, "no pair is left"); table.push({ change: "Taager charges a second product wrongly", what: "no pairs in this store, the owner is told", places: await everywhere("SECOND", "in") });
  await ok((await sql("select 1 from public.owner_channel_outbox where payload->>'title' = 'Taager did not charge what it lists'")).length === 2, "the owner is told both times");
  for (const k of ["quantity", "second_product"]) await call("taager_offer_tested", { p_store: S, p_type: k, p_expected: 1000, p_charged: 1000, p_note: "made-up: right again" }); await refresh(); await tick();
}

// ---------------------------------------------------------------- a step fails
{
  for (const [i, step] of ["supplier_data_apply", "brain_reprice_apply_rules", "brain_offers_save_core", "brain_deals_save", "brain_daily_offers_save", "taager_after_sync_done"].entries()) {
    doing = `the work dies at ${step}`; const exists = (await sql("select 1 from pg_proc where proname = $1", [step])).length; if (!exists) { doing = step; await fail("no such step in the database"); }
    const old = (await truth()).get("BOX")!; TAAGER = edit("BOX", { cost: i % 2 ? 12 : 21, min: i % 2 ? 15 : 24 }); hours += 0.05; await send(TAAGER, hours); await tick(); await ok(!(await work(step)), "it died");
    await tick(); await never("BOX", old, "before the copy"); await refresh(); await tick(); await never("BOX", old, "with the copy renewed half way"); await everywhere("BOX", "in").catch(async (e) => fail("every place agrees while the work is open", String(e)));
    await ok(await work(), "taken up again"); await refresh(); await tick(); const now = (await truth()).get("BOX")!; await ok(now.shown && (i % 2 || now.price > old.price || old.price >= minor(S, 24)), "and finished", { now, old }); await everywhere("BOX", "in"); await message(); failures++;
  }
  doing = "the store's prepared copy cannot be rebuilt"; const old = (await truth()).get("BOX")!; TAAGER = edit("BOX", { cost: 25, min: 28 }); hours += 0.05; await send(TAAGER, hours); await work();
  for (let i = 0; i < 4; i++) { await tick(); await never("BOX", old, `without a new copy, minute ${i + 1}`); } const broken = await message(); const why = (broken.payload["in_sync"] as Row[])[0]!; await ok(!why["ok"] && Object.keys(why["why"]).some((k) => ["under_minimum", "old_price", "not_shown_yet"].includes(k)) && /Not in sync with Taager/.test(broken.text) && /Tell Claude/.test(broken.text), "the message says that the store still shows the old version", { why, text: broken.text });
  await refresh(); await tick(); await everywhere("BOX", "in"); await ok((await call<Row>("taager_sync_check", { p_store: S }))["ok"], "in sync again"); failures++;

  doing = "the database does not answer"; const kept = (await truth()).get("BOX")!; dbUp = false;
  for (const minutes of [2, 20, 60]) { clock += minutes * 60_000; const s = await shopper("BOX"), seen = [...new Set(pricesSeen(s))]; await ok(seen.length === 1 && seen[0] === kept.price, `${minutes} minutes: the last correct price in every place`, { seen, kept }); }
  edge.resetEdgeMemory(); const s = await shopper("BOX"), seen = [...new Set(pricesSeen(s))]; await ok(seen.length <= 1 && (!seen.length || seen[0] === kept.price), "a new isolate: the same or nothing", seen);
  clock += edge.STALE_MS + 60_000; const none = await shopper("BOX"); await ok(!pricesSeen(none).length, "after two hours nothing is shown any more", pricesSeen(none)); dbUp = true; await tick(); await everywhere("BOX", "in"); failures++;
}

// ---------------------------------------------------------------- what is not in sync is said, and why
{
  doing = "the comparison"; const c = async () => await call<Row>("taager_sync_check", { p_store: S }), why = async () => (await c())["why"] as Row; await ok((await c())["ok"], "in sync", await c());
  await sql("update public.taager_sync_batches set completed_at = completed_at - interval '3 days', imported_at = imported_at - interval '3 days' where market = $1", [S]); await ok(Number((await why())["old_sync"]) >= 72, "an old sync is told"); await sql("update public.taager_sync_batches set completed_at = completed_at + interval '3 days', imported_at = imported_at + interval '3 days' where market = $1", [S]);
  await ok((await sql("select has_function_privilege('anon', 'public.taager_in_sync(text,timestamptz)', 'execute') or has_function_privilege('authenticated', 'public.taager_sync_check(text,timestamptz)', 'execute') or has_function_privilege('anon', 'public.owner_sync_state()', 'execute') or has_table_privilege('authenticated', 'public.taager_sync_checks', 'select') as open"))[0]!["open"] === false, "only the owner reads it");
  await ok((await call<Row[]>("owner_sync_state", {}, "00000000-0000-4000-8000-0000000000ff")).length === 0, "a stranger gets nothing");
  // One clock for both (29 Dec 2026): the pretend noon was compared with the real time, so this passed only before 13:00 UTC.
  const noon = new Date(new Date().setUTCHours(12, 0, 0, 0)).toISOString(); await sql("update public.taager_sync_checks set checked_at = $1::timestamptz - interval '2 hours'", [noon]); await call("taager_after_sync_tick", { p_now: noon });
  await ok((await sql("select 1 from public.taager_sync_checks where market = $1 and checked_at = $2::timestamptz", [S, noon])).length === 1, "looked at again every hour");
}

slow(); await close(); console.log(JSON.stringify({ store: S, checks, failures, table } satisfies Result)); process.exit(0);
