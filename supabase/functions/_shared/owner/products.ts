// The owner's Products page (/admin/products, docs/handoff/ADMIN-PAGES-2026-12-27.md). Pure: it turns the stored facts of
// owner_product_facts (one row per product) into what the page shows, in US dollars and plain English, and filters, sorts
// and pages them. Read-only. Every price rule comes from the shared pricing modules: profit from economics.ts, the ad
// verdict from ad-rule.ts, delivery from markets.ts, "another Taager seller" from economics.ts. No rule is written here.
import { AD_FIRST_BUDGET_USD, AD_MIN_PROFIT_USD, adPiecesPerDay, adProduct, adStock, coversAds, type AdLevel, type AdReason } from "../pricing/ad-rule.ts";
import { FREE_DELIVERY_FROM } from "../pricing/offer-rules.ts";
import { MARKETS, minorToDecimal, minorToUsd, reported, worstDeliveryFee, type Market } from "../brain/markets.ts";
import { floorUsd, isTaagerSeller, marginBps, marketReference, netPerDelivered, type DatedEvidence } from "../brain/economics.ts";
import { mediaUrl } from "../brain/media-url.ts";
import { BRAND_ORIGIN } from "../brand.ts";
import { OFFER_WORDS, type OfferType } from "./labels.ts";
export type { OfferType };

export type ProductFact = {
  id: string; slug: string; title: string; price_minor: number; category?: string; image?: string; sku: string;
  hidden?: string; paused_kind?: string; paused_reason?: string; taager_id?: number; price_since?: string; not_featured?: boolean; flexible?: boolean;
  cost_minor?: number; minimum_minor?: number; stock?: string; orderable?: boolean; /** A Taager bundle: its stock is what its pieces allow. */ bundle?: boolean; /** One of its pieces is not on file. */ pieces_unknown?: boolean; synced_at?: string; gone?: boolean;
  shops?: DatedEvidence[]; quantity?: { quantity: number; price_minor: number }[]; in_set?: boolean;
  daily_minor?: number; sale_minor?: number; views?: number; added?: number; orders?: number;
  picture_ok?: boolean; stock_low?: number; /** The pieces left: Taager's own count where it gives one, else the lower end of its range. */ pieces?: number; /** Our own real sales, pieces a day. */ sales_day?: number; per_day?: number; nearly_out?: boolean; delivery_rate?: number; deal_score?: number; video?: boolean; ad_stop?: boolean;
  /** May it be advertised: the database's level of today, or why not (ad_levels). */ ad?: { level?: AdLevel; why?: AdReason[] };
  /** Its place in the store's rank and the parts it was made of, each from 0 to 1 (product_rank). Absent before the first rebuild. */
  rank?: { place?: number; lead?: string; supplier?: number; earning?: number; season?: number; fresh?: number; own?: number; own_weight?: number; stock_ok?: boolean; price_ok?: boolean };
  /** The owner's "show first" or "never first". */ choice?: string; picture_score?: number; picture_why?: string; picture_by_owner?: boolean;
};
export type StoreFacts = { store: Market; full_sync_at: string | null; visible: boolean; free_from: number | null; /** The dollar rate the owner reads (reporting_rates); absent before its update = the price rate. */ per_usd?: number; ad_stop?: boolean; /** The most the owner pays for an order there, in dollars. */ ad_target?: number | null; rows: ProductFact[] };
/** Which rate and which moment a row is worked out for. */
export type RowContext = { per_usd?: number | null | undefined; now?: number; ad_stop?: boolean | undefined; ad_target?: number | null | undefined };

export type StockState = "in" | "out" | "gone" | "unknown";
export type ShopPrice = { name: string; url: string; delivered_usd: number; seen_at: string | null; delivery_stated: boolean };
export type ProductRow = {
  id: string; store: Market; title: string; slug: string; sku: string; taager_id: number | null; section: string | null; /** The picture's id; the page shows the storefront's own small copy of it. */
  image: string | null;
  our_url: string; taager_url: string | null;
  stock: string; stock_state: StockState; synced_at: string | null;
  cost: number | null; minimum: number | null; price: number; price_local: string;
  /** What the shopper pays for delivery on an order of one piece. */
  delivery: number;
  profit: number | null; profit_pct: number | null;
  /** The cheapest identical item at a real shop, with its delivery. Never another Taager seller. */
  shop: ShopPrice | null;
  /** Ours at the door against that shop: +12 = we are 12% dearer. */
  gap_pct: number | null;
  /** Another Taager seller (Souq Waffar): shown apart, never "the cheapest shop". */
  taager_seller: ShopPrice | null;
  offers: OfferType[];
  /** What one delivered order leaves for ads: at today's lowest price, after the delivery we pay. */ ad_profit: number | null;
  ad_ok: boolean; /** A: it passes at a real shop. B: nobody sells the same item; free credit only. */ ad_level: AdLevel | null; ad_reasons: AdReason[]; ad_why: string[];
  views: number; orders: number;
  shown: boolean; hidden_why: string | null;
  /** 1 = first in its store, counted over the products on sale. */ place: number | null; /** One plain sentence: why it stands there. */ place_why: string | null; /** Good enough for the first screen of a page. */ first_screen: boolean;
  choice: "first" | "never" | null; picture_score: number | null; picture_why: string | null; picture_by_owner: boolean;
};

const HIDDEN: Record<string, string> = {
  unpublished: "Taken off the store.", price_mismatch: "Its price is being updated.", missing_from_catalogue: "Taager no longer lists it.",
  stale_sync: "The last Taager syncs did not bring it. It comes back when a sync does.", recalled: "You stopped this product in every store. It comes back only when you lift the recall, on the page Products.", set_part_unknown: "A set with a part that Taager's last full file does not hold, so it is not certain that Taager sends the whole set. It comes back by itself when every part is listed.", few_left_old_sync: "Taager had only a few left and the sync is late. It comes back after the next sync.", out_of_stock: "Out of stock at Taager.",
  price_to_confirm: "Taager's price jumped, so it is off sale. Say on Home whether the new price is right; a later sync with a normal price brings it back by itself.",
  stock_closed: "Sold out for now: our own orders and the safety stock use what Taager had left. It comes back by itself after a sync that shows enough.",
  no_supplier_cost: "Taager shows no cost for it, so the profit cannot be checked.", below_supplier_cost: "Our price would lose money.",
  under_supplier_minimum: "Taager raised its lowest price over ours. A new price is being worked out.", over_supplier_maximum: "Taager lowered its highest price under ours. A new price is being worked out.",
  margin_below_share: "At Taager's new cost it would keep less than 12.5% of its price.", bundle_contents_changed: "Taager changed what is in the box. Its page must be corrected first.",
  margin_below_floor: "It would earn less than our lowest allowed profit.", picture_not_approved: "Its first picture was never approved. Claude must look at it first.", in_family: "Shown as a quantity choice on another product's page, not as its own card.",
};
const PAUSED: Record<string, string> = {
  main_picture: "No good photo that shows what the customer receives.", market_price: "Dearer than an identical item at a real shop.", order_site: "Not on the order site yet, so an order could not reach Taager.",
  supplier_data: "Taager's figures for it do not make sense.", page: "Its page needs a correction.", retired: "Taken off the store for good.", earlier: "Taken off the store earlier.",
};
export function hiddenWhy(f: Pick<ProductFact, "hidden" | "paused_kind">): string | null {
  if (!f.hidden) return null;
  // A retired product is both "unpublished" and "paused": the reason it was taken off is the useful one.
  if (f.paused_kind && (f.hidden === "paused" || f.hidden === "unpublished")) return PAUSED[f.paused_kind] ?? "Paused by a store check.";
  return HIDDEN[f.hidden] ?? "Hidden by a store check.";
}
const AD_WHY: Record<string, string> = {
  not_on_sale: "It is not on sale.", not_featured: "It is kept out of the home page, so it is not advertised.", flexible_profit_level: "It is sold at our lower profit level.",
  market_not_checked: "No shop price to compare with yet.", check_too_old: "Its last shop check is more than 14 days old.", stock_thin: "Taager has too few left to advertise it.", stock_unknown: "Quantity unknown: Taager does not say how many are left.",
  stock_under_14_days: "The pieces left at Taager cover less than 14 days of the orders its ads should bring.", pieces_unknown: "One of the bundle's pieces is not in our list, so its stock cannot be checked.", sync_too_old: "Quantity unknown: Taager gives none for Iraq, so an ad starts only after a sync of the last 24 hours.",
  picture_not_approved: "Its main picture is not approved.", refused_orders: "Too many of its orders were refused.", profit_too_low: "It earns too little per order to pay for ads.",
  fails_real_shop: "A real shop sells the same item for clearly less.", never_passes: "It can never pass: even Taager's lowest price with delivery is over the limit.", over_similar_store: "A store with the same supplier sells it for less.", much_cheaper_similar: "A similar item costs less than half our price.",
  unsure_and_cheaper: "Something that looks the same is sold for much less.", check_has_warning: "The last shop check came with a warning.", page_not_settled: "A fact on its page is not settled yet.", out_of_season: "It is out of season.", picture_too_weak: "Its picture scores under 4 of 5.",
  claim_health: "Its page speaks of health or pain: the ad platforms refuse that.", claim_slimming: "Its page speaks of slimming: the ad platforms refuse that.", claim_eyesight: "Its page speaks of eyesight: the ad platforms refuse that.", claim_whitening: "Its page speaks of whitening: the ad platforms refuse that.",
  hidden_camera: "Hidden cameras are never advertised.", copied_brand: "Its page names a brand it may not use.", earning_not_set: "The least an order must earn is not set yet.",
};
export function stockWords(bucket: string | undefined): string {
  if (!bucket) return "Quantity unknown";
  let m = /^from_(\d+)_to_(\d+)$/.exec(bucket); if (m) return `${m[1]} to ${m[2]}`;
  m = /^less_than_(\d+)$/.exec(bucket); if (m) return `Under ${m[1]}`;
  m = /^(?:more_than|above)_(\d+)$/.exec(bucket); if (m) return `Over ${m[1]}`;
  return bucket === "not_available" ? "None" : "Quantity unknown";
}
/** Unknown is never "None" and never a number. */
export const stockOf = (f: Pick<ProductFact, "gone" | "orderable" | "bundle" | "pieces_unknown" | "pieces" | "stock">): string =>
  f.gone ? "No longer at Taager" : f.orderable === false ? "None" : !f.bundle ? stockWords(f.stock) : f.pieces_unknown ? "Pieces unknown" : typeof f.pieces === "number" ? `About ${f.pieces}` : "Quantity unknown";
/** Why a product stands where it stands, in one sentence. The strongest reason first; the figures behind it stay in the database. */
export function placeWhy(f: Pick<ProductFact, "rank" | "choice" | "picture_score" | "not_featured">): string | null {
  const r = f.rank; if (!r) return null;
  if (f.choice === "first" && r.lead === "first") return "You put it first.";
  if (f.choice === "never") return "You said never first, so it stands after the others.";
  if (f.not_featured) return "It is sold but never promoted, so it stands at the end.";
  const good = [f.picture_score !== undefined && f.picture_score >= 4 ? "a good picture" : "", (r.own_weight ?? 0) >= 0.1 && (r.own ?? 0) >= 0.6 ? "good results with our own customers" : "", (r.supplier ?? 0) >= 0.6 ? "it does well at Taager" : "", (r.earning ?? 0) >= 0.6 ? "it earns well" : "", (r.season ?? 0) >= 0.9 ? "it is in season" : "", (r.fresh ?? 0) >= 0.9 ? "it has an offer" : (r.fresh ?? 0) >= 0.5 ? "it is new" : ""].filter(Boolean);
  const weak = [f.picture_score === undefined ? "nobody has scored its picture yet" : f.picture_score < 4 ? `its picture has only ${f.picture_score} of 5` : "", r.stock_ok === false ? "Taager may not have enough for two weeks" : "", r.price_ok === false ? "its price is high against other shops" : "", r.season === 0 ? "it is out of season" : ""].filter(Boolean);
  const list = (x: string[]) => (x.length > 1 ? x.slice(0, -1).join(", ") + " and " + x[x.length - 1] : x[0] ?? "");
  return r.lead ? `It may greet visitors: ${list(good.slice(0, 3)) || "nothing speaks against it"}.` : weak.length ? `It stays off the first screen: ${list(weak)}.` : "It stands by its own merits, behind the stronger products.";
}
const cents = (x: number) => Math.round(x * 100) / 100;
/** https://taager.com/<country>/products/<Taager id>: the address the "Taager add all" bookmark opens (tools/taager/add-all.js). */
export const taagerProductUrl = (store: Market, id: number | null | undefined): string | null => (id && Number.isSafeInteger(id) && id > 0 ? `https://taager.com/${store}/products/${id}` : null);

export function productRow(store: Market, f: ProductFact, freeFrom: number | null, ctx: RowContext = {}): ProductRow {
  const m = MARKETS[store], shownIn = reported(m, ctx.per_usd), usd = (minor: number) => cents(minorToUsd(minor, shownIn)), fee = worstDeliveryFee(m);
  const own = f.sale_minor ?? f.price_minor, free = freeFrom !== null && own >= freeFrom;
  const price = own, delivery = free ? 0 : fee, door = price + delivery;
  const cost = f.cost_minor ?? null, credible = (f.shops ?? []).filter((s) => s.credible !== false), evidence = credible.filter((s) => s.match !== "similar"), ref = marketReference(evidence, cost, fee);
  const asShop = (r: DatedEvidence): ShopPrice => ({ name: r.retailer, url: r.url, delivered_usd: usd(r.price_minor + (r.delivery_minor ?? fee)), seen_at: r.seen_at ?? null, delivery_stated: r.delivery_minor !== null && r.delivery_minor !== undefined });
  const cheapest = ref.basis === "exact" ? ref.cheapest_delivered_minor : null;
  const shop = cheapest === null ? undefined : evidence.find((r) => !isTaagerSeller(r) && r.price_minor + Math.max(0, r.delivery_minor ?? fee) === cheapest);
  const others = (f.shops ?? []).filter((r) => r.match !== "similar" && isTaagerSeller(r)).sort((a, b) => a.price_minor - b.price_minor);
  // As in scripts/ad-candidates.ts: profit on what the order charges for the product; with free delivery we pay the fee out of it.
  const net = cost === null ? null : netPerDelivered(own, { cost_minor: cost, floor_minor: f.minimum_minor ?? null }, m, m.defaultDeliveryRateBps, free);
  // For ads: the lowest price of today, and the delivery we pay as soon as that piece alone reaches the free amount, also while the store's live amount is not known.
  const adFrom = freeFrom ?? FREE_DELIVERY_FROM[store], adNets = cost === null ? [] : [...new Set([own, f.price_minor, f.daily_minor ?? own])].map((x) => netPerDelivered(x, { cost_minor: cost, floor_minor: f.minimum_minor ?? null }, m, m.defaultDeliveryRateBps, x >= adFrom));
  const adNet = net === null ? 0 : Math.min(net, ...adNets);
  const shown = !f.hidden, sellable = shown && f.orderable !== false && !f.gone;
  const now = ctx.now ?? Date.now();
  const ad = adProduct({ market: store, level: f.ad?.level ?? null, level_why: f.ad?.why, profit_usd: minorToUsd(adNet, shownIn), not_featured: f.not_featured === true, flexible: f.flexible === true, on_sale: sellable,
    stock: adStock(f.pieces ?? f.stock_low, f.per_day, f.nearly_out), stock_short: !coversAds(f.pieces ?? f.stock_low, adPiecesPerDay(AD_FIRST_BUDGET_USD, ctx.ad_target ?? AD_MIN_PROFIT_USD[store], f.sales_day)), pieces_unknown: f.pieces_unknown === true, sync_hours: f.synced_at ? (now - Date.parse(f.synced_at)) / 3_600_000 : null, picture_ok: f.picture_ok === true, stopped: f.ad_stop === true || ctx.ad_stop === true });
  const offers: OfferType[] = [...(f.quantity?.length ? ["quantity" as const] : []), ...(f.in_set ? ["set" as const] : []), ...(f.daily_minor !== undefined || f.sale_minor !== undefined ? ["daily" as const] : []), ...(free ? ["free_delivery" as const] : [])];
  return {
    id: f.id, store, title: f.title, slug: f.slug, sku: f.sku, taager_id: f.taager_id ?? null, section: f.category ?? null, image: f.image ?? null,
    our_url: `${BRAND_ORIGIN}/${store}/p/${encodeURIComponent(f.slug)}`, taager_url: taagerProductUrl(store, f.taager_id),
    stock: stockOf(f), stock_state: f.gone ? "gone" : f.orderable === false || f.stock === "not_available" ? "out" : f.orderable === undefined ? "unknown" : "in", synced_at: f.synced_at ?? null,
    cost: cost === null ? null : usd(cost), minimum: f.minimum_minor === undefined ? null : usd(f.minimum_minor), price: usd(price), price_local: `${minorToDecimal(price, m.minorDigits)} ${m.currency}`,
    delivery: usd(delivery), profit: net === null ? null : usd(net), profit_pct: net === null ? null : Math.round(marginBps(net, own) / 100),
    shop: shop ? asShop(shop) : null, gap_pct: shop && cheapest ? Math.round((door / cheapest - 1) * 100) : null, taager_seller: others[0] ? asShop(others[0]) : null,
    offers, ad_profit: cost === null ? null : usd(adNet), ad_ok: ad.ok, ad_level: ad.ok ? f.ad?.level ?? null : null, ad_reasons: ad.reasons, ad_why: ad.reasons.map((r) => AD_WHY[r] ?? "It does not meet the ad rule."), views: f.views ?? 0, orders: f.orders ?? 0, shown, hidden_why: hiddenWhy(f),
    place: shown ? f.rank?.place ?? null : null, place_why: shown ? placeWhy(f) : null, first_screen: shown && !!f.rank?.lead, choice: f.choice === "first" || f.choice === "never" ? f.choice : null, picture_score: f.picture_score ?? null, picture_why: f.picture_why ?? null, picture_by_owner: f.picture_by_owner === true,
  };
}
export function storeRows(s: StoreFacts): ProductRow[] {
  const rows = s.rows.map((f) => productRow(s.store, f, s.free_from, { per_usd: s.per_usd, ad_stop: s.ad_stop, ad_target: s.ad_target }));
  // A product hidden since the last rebuild leaves no gap in the count.
  rows.filter((r) => r.place !== null).sort((a, b) => a.place! - b.place!).forEach((r, i) => { r.place = i + 1; });
  return rows;
}
/** How many shown products earn too little to be advertised, at the real dollar rate and at the rate that sets the prices. */
export type AdLevels = { store: Market; shown: number; level_usd: number; under: number; under_at_price_rate: number; ready: number };
export function adLevels(s: StoreFacts): AdLevels {
  const count = (per_usd: number | undefined) => s.rows.map((f) => productRow(s.store, f, s.free_from, { per_usd, ad_stop: s.ad_stop, ad_target: s.ad_target })).filter((r) => r.shown), real = count(s.per_usd), under = (rows: ProductRow[]) => rows.filter((r) => r.ad_reasons.includes("profit_too_low")).length;
  return { store: s.store, shown: real.length, level_usd: AD_MIN_PROFIT_USD[s.store], under: under(real), under_at_price_rate: under(count(undefined)), ready: real.filter((r) => r.ad_ok).length };
}

// ---- filters, quick views, sorting, paging --------------------------------------------------------------------------
export const PAGE_SIZE = 50;
export const VIEWS = ["all", "ads", "dearer", "low_profit", "out_of_stock", "gone", "no_shop", "hidden"] as const;
export type View = typeof VIEWS[number];
export const SORTS = ["title", "store", "taager_id", "sku", "stock", "cost", "minimum", "price", "delivery", "profit", "profit_pct", "shop", "gap_pct", "offers", "ad", "views", "orders", "place", "picture"] as const;
export type Sort = typeof SORTS[number];
export type ProductQuery = { section?: string; status?: "shown" | "hidden"; offer?: OfferType | "none"; q?: string; view?: View; sort?: Sort; dir?: "asc" | "desc"; page?: number };

/** A product taken off for good is history: it is listed under "Hidden and why" only. */
const retired = (r: ProductRow) => r.hidden_why === PAUSED["retired"] || r.hidden_why === PAUSED["earlier"];
const inView: Record<View, (r: ProductRow) => boolean> = {
  all: () => true, ads: (r) => r.ad_ok, dearer: (r) => r.shown && (r.gap_pct ?? 0) > 0, low_profit: (r) => r.shown && r.profit !== null,
  out_of_stock: (r) => r.stock_state === "out" && !retired(r), gone: (r) => r.stock_state === "gone" && !retired(r), no_shop: (r) => r.shown && r.shop === null, hidden: (r) => !r.shown,
};
const VIEW_SORT: Partial<Record<View, [Sort, "asc" | "desc"]>> = { ads: ["profit", "desc"], dearer: ["gap_pct", "desc"], low_profit: ["profit", "asc"], no_shop: ["views", "desc"] };
// Taager's stock is a range ("10 to 50"): ordered by its first figure, none first.
const stockRank = (r: ProductRow) => (r.stock_state === "gone" ? -1 : r.stock_state === "out" ? 0 : r.stock.startsWith("Under") ? 1 : Number(/\d+/.exec(r.stock)?.[0] ?? NaN));
const value: Record<Sort, (r: ProductRow) => number | string | null> = {
  title: (r) => r.title, store: (r) => r.store, taager_id: (r) => r.taager_id, sku: (r) => r.sku, stock: (r) => { const n = stockRank(r); return Number.isNaN(n) ? null : n; }, cost: (r) => r.cost, minimum: (r) => r.minimum, price: (r) => r.price,
  delivery: (r) => r.delivery, profit: (r) => r.profit, profit_pct: (r) => r.profit_pct, shop: (r) => r.shop?.delivered_usd ?? null, gap_pct: (r) => r.gap_pct, offers: (r) => r.offers.length, ad: (r) => (r.ad_ok ? 1 : 0), views: (r) => r.views, orders: (r) => r.orders, place: (r) => r.place, picture: (r) => r.picture_score,
};
const norm = (s: string) => s.toLowerCase().normalize("NFKC").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).trim();

export function selectRows(rows: ProductRow[], q: ProductQuery): ProductRow[] {
  const words = norm(q.q ?? "").split(/\s+/).filter(Boolean), view = q.view ?? "all";
  const out = rows.filter((r) => inView[view](r) && (!q.section || r.section === q.section) && (!q.status || r.shown === (q.status === "shown"))
    && (!q.offer || (q.offer === "none" ? r.offers.length === 0 : r.offers.includes(q.offer)))
    && (!words.length || (() => { const hay = norm(r.title) + " " + r.sku.toLowerCase() + " " + (r.taager_id ?? ""); return words.every((w) => hay.includes(w)); })()));
  const [sort, dir] = q.sort ? [q.sort, q.dir ?? "asc"] as const : VIEW_SORT[view] ?? (["orders", "desc"] as const), get = value[sort], sign = dir === "desc" ? -1 : 1;
  // An empty value is always last, whichever way the column is sorted; the SKU keeps equal rows in one steady order.
  return out.sort((a, b) => {
    const x = get(a), y = get(b);
    if (x === null || y === null) return x === y ? a.sku.localeCompare(b.sku) : x === null ? 1 : -1;
    const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "ar");
    return c * sign || (sort === "orders" ? b.views - a.views : 0) || a.store.localeCompare(b.store) || a.sku.localeCompare(b.sku);
  });
}
export type ProductPage = { total: number; page: number; pages: number; rows: ProductRow[]; counts: Record<View, number>; sections: string[] };
/** One page of the answer, plus how many products each quick view holds under the chosen store. */
export function productPage(rows: ProductRow[], q: ProductQuery): ProductPage {
  const all = selectRows(rows, q), pages = Math.max(1, Math.ceil(all.length / PAGE_SIZE)), page = Math.min(Math.max(1, Math.trunc(q.page ?? 1) || 1), pages);
  return { total: all.length, page, pages, rows: all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    counts: Object.fromEntries(VIEWS.map((v) => [v, rows.reduce((n, r) => n + (inView[v](r) ? 1 : 0), 0)])) as Record<View, number>,
    sections: [...new Set(rows.map((r) => r.section).filter((s): s is string => !!s))].sort() };
}

// ---- the details panel ----------------------------------------------------------------------------------------------
const money = (n: number) => (n < 0 ? "-$" : "$") + Math.abs(n).toFixed(2);
export type ProductDetails = { row: ProductRow; price_story: string[]; hidden_story: string | null; note: string | null; price_since: string | null; quantity: { quantity: number; price: number }[]; daily_price: number | null };
/** How the price was decided, from the stored figures only. A figure we do not hold is said to be missing. */
export function productDetails(store: Market, f: ProductFact, freeFrom: number | null, ctx: RowContext = {}): ProductDetails {
  // The floor is an amount in local money worked out at the price rate: said in real dollars like every other figure here.
  const r = productRow(store, f, freeFrom, ctx), m = MARKETS[store], shownIn = reported(m, ctx.per_usd), story: string[] = [], floor = cents(floorUsd(m) * (m.perUsd / shownIn.perUsd)), usd = (x: number) => cents(minorToUsd(x, shownIn));
  story.push(r.cost === null ? "Taager shows no cost for it now, so its profit is unknown." : r.minimum === null ? `Taager charges us ${money(r.cost)}.` : `Taager charges us ${money(r.cost)} and does not let us sell under ${money(r.minimum)}.`);
  if (r.minimum) { const over = Math.round((r.price / r.minimum - 1) * 100); story.push(over <= 0 ? `Our price, ${money(r.price)}, is Taager's lowest allowed price.` : `Our price, ${money(r.price)}, is ${over}% over Taager's lowest allowed price.`); }
  if (r.profit !== null) story.push(`A delivered order of one earns ${money(r.profit)}. ${f.flexible ? "It is sold at our lower profit level to come closer to the shops." : `The least we accept is ${money(floor)}.`}`);
  if (r.offers.includes("free_delivery")) story.push("It ships free because its price reaches the store's free-delivery amount; we pay the delivery.");
  if (r.shop && r.gap_pct !== null) story.push(`With delivery the shopper pays ${money(r.price + r.delivery)}. The cheapest identical item is ${money(r.shop.delivered_usd)} at ${r.shop.name}${r.shop.delivery_stated ? "" : " (its delivery is not stated, so we counted the country's usual fee)"}: we are ${r.gap_pct === 0 ? "at the same price" : r.gap_pct > 0 ? `${r.gap_pct}% dearer` : `${-r.gap_pct}% cheaper`}.`);
  else story.push("No shop price for the identical item is on file, so the price rests on the profit rule alone.");
  if (f.not_featured) story.push("It is sold, but kept off the home page, the daily offers and ads.");
  return { row: r, price_story: story, hidden_story: r.hidden_why, note: f.hidden && f.paused_reason ? f.paused_reason : null, price_since: f.price_since ?? null,
    quantity: (f.quantity ?? []).map((x) => ({ quantity: x.quantity, price: usd(x.price_minor) })), daily_price: f.daily_minor !== undefined ? usd(f.daily_minor) : null };
}

// ---- the spreadsheet ------------------------------------------------------------------------------------------------
const COLUMNS: [string, (r: ProductRow) => string | number | null][] = [
  ["Name", (r) => r.title], ["Store", (r) => r.store.toUpperCase()], ["Section", (r) => r.section], ["Taager ID", (r) => r.taager_id], ["SKU", (r) => r.sku], ["Our page", (r) => r.our_url], ["Taager page", (r) => r.taager_url], ["Picture", (r) => (r.image ? mediaUrl(r.image) : null)],
  ["Stock at last sync", (r) => r.stock], ["Last sync", (r) => r.synced_at?.slice(0, 10) ?? null], ["Taager cost, USD", (r) => r.cost], ["Taager minimum, USD", (r) => r.minimum], ["Our price, USD", (r) => r.price], ["Our price, local", (r) => r.price_local], ["Delivery, USD", (r) => r.delivery],
  ["Profit, USD", (r) => r.profit], ["Profit, %", (r) => r.profit_pct], ["Cheapest shop with delivery, USD", (r) => r.shop?.delivered_usd ?? null], ["Shop", (r) => r.shop?.name ?? null], ["Shop link", (r) => r.shop?.url ?? null], ["Shop price seen", (r) => r.shop?.seen_at?.slice(0, 10) ?? null], ["We are dearer by, %", (r) => r.gap_pct],
  ["Other Taager seller with delivery, USD", (r) => r.taager_seller?.delivered_usd ?? null], ["Offers", (r) => r.offers.map((o) => OFFER_WORDS[o]).join(" + ")], ["Ready for ads", (r) => (r.ad_ok ? "Yes" : "No")], ["Ad level", (r) => r.ad_level], ["Why not", (r) => r.ad_why.join(" ")], ["Views, 30 days", (r) => r.views], ["Orders, 30 days", (r) => r.orders], ["Shown", (r) => (r.shown ? "Yes" : "No")], ["Why hidden", (r) => r.hidden_why], ["Place in the store", (r) => r.place], ["Picture score", (r) => r.picture_score], ["Why this place", (r) => r.place_why],
];
/** A cell never starts a formula in the spreadsheet: names and shop names come from outside. */
const cell = (v: string | number | null) => { if (v === null || v === "") return ""; if (typeof v === "number") return String(v); const s = /^[=+\-@\t\r]/.test(v) ? "'" + v : v; return `"${s.replace(/"/g, '""')}"`; };
export const productsCsv = (rows: ProductRow[]): string => "\uFEFF" + [COLUMNS.map(([h]) => cell(h)).join(","), ...rows.map((r) => COLUMNS.map(([, f]) => cell(f(r))).join(","))].join("\r\n") + "\r\n";
