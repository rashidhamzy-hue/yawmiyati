// MADE-UP owner data for the owner's pages: no real product, order, visitor or supplier figure. It answers what the
// database (owner_product_facts, owner_order_facts, owner_ad_costs, the kept answer) and PostHog would answer, so tests and
// scripts/owner-pages-qa.cjs run the real server code (supabase/functions/_shared/owner) on it.
import { MARKETS, isMarket, usdToMinor, type Market } from "../../../supabase/functions/_shared/brain/markets.ts";
import type { AdCosts, OrderFacts } from "../../../supabase/functions/_shared/owner/analytics.ts";
import type { SourceFacts } from "../../../supabase/functions/_shared/owner/sources.ts";
import type { ProductFact, StoreFacts } from "../../../supabase/functions/_shared/owner/products.ts";
import type { Rpc } from "../../../supabase/functions/_shared/owner/handler.ts";

export const NOW = Date.parse("2027-02-10T09:00:00Z");
const STORES: Market[] = ["sa", "ae", "om", "eg", "iq"], iso = (days: number) => new Date(NOW - days * 86_400_000).toISOString();
const NAMES = ["مصباح مكتب قابل للطي", "منظم أدراج من ثماني قطع", "خلاط يدوي صغير", "حامل هاتف للسيارة", "وسادة رقبة للسفر", "مكنسة لاسلكية صغيرة", "طقم حاويات طعام محكمة الإغلاق مع غطاء شفاف وملصقات", "مرآة بإضاءة"], SECTIONS = ["home", "organize", "kitchen", "car", "wellness", "appliances"];
/** One product in US dollars, turned into the store's own money. */
export function fact(store: Market, n: number, x: Partial<ProductFact> & { price?: number; cost?: number; min?: number; shop?: number; seller?: number } = {}): ProductFact {
  const m = MARKETS[store], usd = (v: number) => usdToMinor(v, m), { price = 40, cost = 15, min = 25, shop, seller, ...rest } = x, seen_at = iso(9);
  const at = (host: string, retailer: string, v: number, source: string | null = null) => ({ retailer, url: `https://${host}/item-${n}`, price_minor: usd(v), delivery_minor: null, match: "exact" as const, confidence: 0.9, credible: true, source, seen_at });
  const shops = [...(shop === undefined ? [] : [at("shop.example", "Example Shop", shop)]), ...(seller === undefined ? [] : [at("souqwaffar.com", "Souq Waffar", seller, "taager_reseller")])];
  return { id: `00000000-0000-4000-8000-${store.charCodeAt(0)}${store.charCodeAt(1)}${String(n).padStart(6, "0")}`.slice(0, 36), slug: `item-${n}`, title: `${NAMES[n % NAMES.length]} ${n}`, sku: `QA${store.toUpperCase()}${String(n).padStart(5, "0")}`, taager_id: 90000 + n,
    category: SECTIONS[n % SECTIONS.length]!, price_minor: usd(price), cost_minor: usd(cost), minimum_minor: usd(min), stock: "from_50_to_100", stock_low: 50, per_day: 1, picture_ok: true, image: "00000000-0000-4000-8000-0000000000aa.jpg", rank: { place: n + 1, ...(n % 3 ? {} : { lead: "white" }), earning: 0.8, season: 0.5, stock_ok: n % 3 === 0 }, picture_score: 3 + (n % 3 ? 0 : 1), picture_why: "clean and sharp", orderable: true, synced_at: iso(0.5), price_since: iso(20), ...(shops.length ? { shops } : {}), ad: shop === undefined ? { why: ["market_not_checked"] } : { level: "A" }, ...rest } as ProductFact;
}
/** `count` products over the five stores, with every kind of case in fixed shares. */
export function factsFor(store: Market, count: number, launched: boolean): ProductFact[] {
  return Array.from({ length: count }, (_, n) => {
    const x: Parameters<typeof fact>[2] = { price: 22 + (n * 7) % 60, cost: 8 + (n * 3) % 14, min: 18 + (n * 5) % 20 };
    if (n % 3 !== 2) x.shop = x.price! * (0.85 + (n % 9) * 0.06); if (n % 11 === 0) x.seller = x.price! * 0.9;
    if (n % 13 === 5) Object.assign(x, { hidden: "out_of_stock", orderable: false, stock: "not_available" });
    if (n % 29 === 7) Object.assign(x, { hidden: "missing_from_catalogue", gone: true }); if (n % 31 === 9) Object.assign(x, { hidden: "paused", paused_kind: "main_picture", paused_reason: "made-up note" });
    if (n % 7 === 0) x.quantity = [{ quantity: 2, price_minor: usdToMinor(x.price! * 1.9, MARKETS[store]) }]; if (n % 17 === 0) x.in_set = true; if (n % 23 === 0) x.daily_minor = usdToMinor(x.price! * 0.9, MARKETS[store]); if (n % 19 === 0) x.not_featured = true; if (n % 37 === 3) delete (x as ProductFact).taager_id;
    if (launched) Object.assign(x, { views: Math.max(0, 420 - n * 11), added: Math.max(0, 40 - n), orders: Math.max(0, 9 - n) });
    const f = fact(store, n, x); if (n % 37 === 3) delete f.taager_id; return f;
  });
}
const AD = { source: "snapchat", medium: "paid", paid_click: "sccid" }, src = (x: Partial<OrderFacts["sources"][number]>): OrderFacts["sources"][number] => ({ source: "direct", medium: "", campaign: "", paid_click: "", orders: 0, delivered: 0, refused: 0, confirmed: 0, answered: 0, days: 0, no_cost: 0, profit_usd: 0, ...x });
export function ordersFor(store: Market, launched: boolean, share = 1): OrderFacts {
  const n = (v: number) => Math.round(v * share);
  if (!launched || !["sa", "iq"].includes(store)) return { store, ordering: launched && ["sa", "iq"].includes(store), sources: [], products: [], last_read: null };
  return { store, ordering: true, last_read: iso(0.05), sources: store === "sa"
    ? [src({ ...AD, campaign: "lamp 90001", orders: n(24), delivered: n(13), refused: n(3), confirmed: n(17), answered: n(20), days: 19, profit_usd: n(182) }), src({ ...AD, campaign: "drawer 90004", orders: n(6), delivered: n(2), refused: n(2), confirmed: n(3), answered: n(5), days: 5, profit_usd: n(21) }), src({ source: "instagram", medium: "referral", orders: n(4), delivered: n(3), confirmed: n(3), answered: n(3), days: 3, profit_usd: n(36) }), src({ orders: n(9), delivered: n(6), refused: n(1), confirmed: n(7), answered: n(8), days: 8, profit_usd: n(74), no_cost: 1 })]
    : [src({ ...AD, campaign: "blender 90002", orders: 0 }), src({ source: "google", medium: "organic", orders: n(5), delivered: n(4), confirmed: n(4), answered: n(5), days: 5, profit_usd: n(31) })],
    products: Array.from({ length: 8 }, (_, i) => ({ slug: `item-${i}`, orders: Math.max(1, 9 - i), delivered: Math.max(0, 5 - i), profit_usd: Math.max(0, 48 - i * 7) })) };
}
export const costsFor = (store: Market, launched: boolean): AdCosts => (!launched || !["sa", "iq"].includes(store) ? { store, target_usd: null, spend: [] } : { store, target_usd: 6, spend: store === "sa"
  ? [{ id: "s1", channel: "snapchat", campaign: "lamp 90001", ad: "video 2", day_from: "2027-01-20", day_to: "2027-02-09", amount_usd: 118 }, { id: "s2", channel: "snapchat", campaign: "drawer 90004", ad: null, day_from: "2027-02-01", day_to: "2027-02-09", amount_usd: 64 }]
  : [{ id: "s3", channel: "snapchat", campaign: "blender 90002", ad: null, day_from: "2027-02-01", day_to: "2027-02-09", amount_usd: 21 }] });

/** Our own orders by country and source; switched on in both states, so that the page before launch shows its reasons. */
export const sourcesFor = (store: Market, launched: boolean): SourceFacts => ({ store, on: true, ordering: launched && ["sa", "iq"].includes(store), rows: !launched || !["sa", "iq"].includes(store) ? [] : store === "sa"
  ? [{ source: "snapchat", medium: "paid", paid_click: "sccid", placed: 30, confirmed: 20, delivered: 15, no_cost: 1, sales_usd: 611.4, profit_usd: 203 }, { source: "instagram", medium: "referral", paid_click: "", placed: 4, confirmed: 3, delivered: 3, no_cost: 0, sales_usd: 118, profit_usd: 36 }, { source: "direct", medium: "", paid_click: "", placed: 9, confirmed: 7, delivered: 6, no_cost: 0, sales_usd: 231.5, profit_usd: 71 }]
  : [{ source: "google", medium: "organic", paid_click: "", placed: 5, confirmed: 4, delivered: 4, no_cost: 0, sales_usd: 122, profit_usd: 31 }] });
const measuring = ["order_source", "source_report", "tiktok", "feed_google", "feed_snapchat", "feed_tiktok", "reconcile", "sales_back"];
export const trackingSettings = (on: boolean) => Object.fromEntries(measuring.map((k, i) => [k, on && i < 3]));
export const reconcileRows = (on: boolean) => ({ on, sources_on: on, rows: on ? [
  { platform: "meta", day: "2027-02-09", orders: 11, expected: 10, received: 8, via: "read", why_empty: null, gap: true },
  { platform: "snapchat", day: "2027-02-09", orders: 11, expected: 10, received: null, via: "read", why_empty: "Snapchat does not tell a program how many purchases it received. Type the figure from Events Manager.", gap: false }, { platform: "tiktok", day: "2027-02-09", orders: 11, expected: 10, received: 10, via: "typed", why_empty: null, gap: false }] : [] });

/** The database, answered from memory. `count` products in all; `launched` = 30 days of made-up orders. */
export function fakeRpc(count: number, launched: boolean, calls: string[] = []): Rpc {
  const each = (s: Market) => Math.floor(count / 5) + (STORES.indexOf(s) < count % 5 ? 1 : 0), kept = new Map<string, unknown>();
  return (async (fn: string, a: Record<string, unknown>) => {
    calls.push(fn); const store = a["p_store"]; if (store !== undefined && !isMarket(store)) throw Error("store"); const m = store as Market;
    if (fn === "owner_product_facts") return { store: m, full_sync_at: count ? iso(0.5) : null, visible: true, free_from: null, per_usd: { sa: 3.75, ae: 3.6725, om: 0.3845, eg: 54, iq: 1515 }[m], rows: factsFor(m, each(m), launched) } satisfies StoreFacts;
    if (fn === "owner_order_facts") return ordersFor(m, launched, Date.parse(String(a["p_to"])) < NOW ? 0.7 : 1);
    if (fn === "owner_source_facts") return sourcesFor(m, launched);
    if (fn === "owner_ad_costs") return costsFor(m, launched);
    if (fn === "owner_analytics_read") return kept.has(String(a["p_key"])) ? { saved_at: iso(0.01), body: kept.get(String(a["p_key"])) } : null;
    if (fn === "owner_analytics_save") { kept.set(String(a["p_key"]), a["p_body"]); return true; }
    throw Error("unexpected " + fn);
  }) as Rpc;
}
/** PostHog, answered by the shape of the question. */
export function fakePosthog(visits: boolean, queries: string[] = []): typeof fetch {
  return (async (_url: unknown, init?: RequestInit) => {
    const q = (JSON.parse(String(init?.body)) as { query: { query: string } }).query.query, only = (/market in \(([^)]*)\)/.exec(q)?.[1] ?? "").includes("'sa'"); queries.push(q);
    const t = (columns: string[], results: unknown[][]) => Response.json({ columns, results: visits && only ? results : [] });
    if (q.includes("as period")) return t(["period", "visitors", "visits", "product_views", "added", "forms", "visits_product", "visits_added", "visits_form"], [["now", 5210, 6840, 9120, 512, 131, 3010, 402, 118], ["before", 4100, 5230, 7010, 430, 120, 2400, 330, 101]]);
    if (q.includes("as source") && q.includes("as visitors")) return t(["market", "source", "medium", "paid_click", "visitors", "product_views", "forms"], [["sa", "snapchat", "paid", "sccid", 4210, 6900, 96], ["sa", "instagram", "referral", "", 260, 410, 9], ["sa", "facebook", "paid", "fbclid", 61, 70, 0], ["sa", "direct", "", "", 610, 990, 21], ["iq", "snapchat", "paid", "sccid", 590, 700, 2], ["iq", "google", "organic", "", 240, 380, 11]]);
    if (q.includes("as medium")) return t(["market", "source", "medium", "campaign", "ad", "paid_click", "visits", "orders"], [["sa", "snapchat", "paid", "lamp 90001", "video 2", "sccid", 3120, 19], ["sa", "snapchat", "paid", "lamp 90001", "video 1", "sccid", 900, 5], ["sa", "snapchat", "paid", "drawer 90004", "video 1", "sccid", 810, 6], ["iq", "snapchat", "paid", "blender 90002", "video 1", "sccid", 640, 0], ["sa", "instagram", "referral", "", "", "", 310, 4], ["iq", "google", "organic", "", "", "", 220, 5], ["sa", "direct", "", "", "", "", 780, 9], ["ae", "chatgpt.com", "ai_assistant", "", "", "", 60, 0]]);
    if (q.includes("$geoip_country_name")) return t(["name", "visits"], [["Saudi Arabia", 5210], ["Iraq", 1130], ["United Arab Emirates", 300], ["", 200]]);
    if (q.includes("$geoip_city_name")) return t(["name", "visits"], [["Riyadh", 2100], ["Jeddah", 1240], ["Baghdad", 760], ["Dammam", 410], ["", 900]]);
    if (q.includes("$device_type")) return t(["name", "visits"], [["Mobile", 6310], ["Desktop", 480], ["Tablet", 50]]);
    if (q.includes("as hour")) return t(["hour", "visits"], Array.from({ length: 24 }, (_, h) => [h, Math.round(120 + 260 * Math.max(0, Math.sin(((h - 8) / 24) * Math.PI * 1.3)))]));
    if (q.includes("as returning")) return t(["returning", "new"], [[620, 4590]]);
    if (q.includes("as went_on")) return t(["market", "kind", "slug", "visits", "went_on"], [["sa", "home", "", 2100, 1180], ["sa", "product", "item-0", 900, 210], ["sa", "product", "item-1", 640, 96], ["sa", "category", "kitchen", 210, 150], ["sa", "product", "item-5", 12, 9], ["sa", "checkout", "", 90, 1]]);
    if (q.includes("as slug")) return t(["market", "slug", "views", "added"], Array.from({ length: 14 }, (_, n) => ["sa", `item-${n}`, 900 - n * 55, 60 - n * 4]));
    if (q.includes("as query")) return t(["query", "searches", "nothing"], [["مصباح", 41, 0], ["خلاط", 33, 0], ["سماعات", 18, 18], ["كرسي أطفال للسيارة", 9, 9], ["0501234567", 3, 3]]);
    throw Error("unexpected question: " + q.slice(0, 80));
  }) as typeof fetch;
}
