// Daily offers (one offer system, owner, 26 Dec 2026; docs/handoff/OFFERS-SYSTEM.md): real price cuts for one day, at most
// 12 a store, proposed for TOMORROW. A cut is one piece at a lower price, only on a day Taager's own sale of that product
// covers (owner, 28 Dec 2026: only offers Taager lists). No sale, no cut. Nothing else: no free-delivery days, no one-day
// quantity deals.
// Aim: about 20% off, at least 15%. From 10% only where a store would otherwise show fewer than four offers.
// Never under the supplier's minimum price, and always at the profit floor and the share of the price that pays for free
// delivery (pricing/offer-rules.ts). The former price is crossed out only when the product was really sold at it for the
// past 30 days; otherwise the card shows today's price alone.
// With a deal list (deal-list.ts) only its products may carry a cut, best first. Taager's lower cost counts only while sales
// count in the store (taager_offer_counts), only when the sale runs three days longer than the offer, and only half of it: the
// other half stays ours. Even at Taager's ordinary cost the cut must pay its part of a free delivery (pairs.ts deliveryPart).
// The database re-checks every offer on every read with the supplier's current cost (store_daily_offer_state), with the
// same arithmetic. Pure functions, integer minor units, no I/O.
import { pricePoints, undeliveredCostPerDelivered } from "./economics.ts";
import { DAILY_SAVING, ORDER_MIN_MARGIN_BPS, WAS_PRICE_DAYS, hasFreeDelivery } from "../pricing/offer-rules.ts";
import { deliveryPart } from "./pairs.ts";
import type { MarketFacts } from "./markets.ts";

export type DailyFacts = { vat_added_profit_bps: number; margin_floor_minor: number; undelivered_cost_minor: number; proven?: boolean };
export type DailyListing = {
  listing_id: string; slug: string; title: string; category: string | null; price_minor: number; cost_minor: number; floor_minor: number | null;
  score?: number | null; created_at?: string | null; stock_per_day?: number | null; family_key?: string | null;
  in_sets?: { price_minor: number; separate_minor: number; quantity: number }[]; last_offered?: string | null;
  /** When the usual price started. */
  price_since?: string | null;
  /** Its place in the deal list; null when it is not on it. */
  deal_score?: number | null;
  /** Taager's sale, when it covers the whole day; `lasts` = it runs three days longer. */
  sale?: { price_minor: number; cost_minor: number; lasts?: boolean } | null;
};
export type DailyInputs = { today: string; target: { day: string; starts_at: string; ends_at: string }; facts: DailyFacts; deals?: boolean; listings: DailyListing[] };
export type DailyProposal = {
  kind: "markdown"; listing_id: string; quantity: 1; price_minor: number;
  /** For the owner's eyes only: why this product, what it saves the shopper, what it earns. */
  meta: { why: string; saving_pct: number; regular_minor: number; profit_minor: number; category: string | null; taager_sale: true };
};
/** Under this many offers a store's home section is hidden, so smaller real cuts may fill it. */
export const DAILY_FEW = 4;
const MAX = 12, PER_SECTION = 3, REPEAT_DAYS = 7, DAY = 86_400_000;

/** The facts with the cost of undelivered orders the nightly prices and the price audit count (Taager's measured delivery rate), never less
 * than the database's own figure (29 Dec 2026: four Egypt offers earned a few cents under the floor by the audit). */
export const withPlanningCost = (f: DailyFacts, planningBps: number, m: MarketFacts): DailyFacts => ({ ...f, undelivered_cost_minor: Math.max(f.undelivered_cost_minor, undeliveredCostPerDelivered(planningBps, m)) });
/** Delivered profit exactly as the database computes it (store_profit minus the market's cost of undelivered orders). */
export function dailyProfit(price: number, cost: number, floor: number | null, f: DailyFacts): number {
  return price - cost - Math.ceil((Math.max(0, price - (floor ?? cost)) * f.vat_added_profit_bps) / 10000) - f.undelivered_cost_minor;
}
/** What an offer at this price must earn: the store's floor per delivered order, and the share that pays for free delivery. */
export const dailyRequired = (price: number, f: DailyFacts, m: MarketFacts) => Math.max(f.margin_floor_minor, hasFreeDelivery(m.code) ? Math.ceil((price * ORDER_MIN_MARGIN_BPS) / 10000) : 0);

/** What the product costs for one day's offer, and the lowest price Taager accepts (the same sum as store_daily_offer_state). */
export function dayCost(l: Pick<DailyListing, "cost_minor" | "floor_minor" | "sale">, f: DailyFacts): { cost: number; floor: number | null } {
  if (!f.proven || !l.sale?.lasts) return { cost: l.cost_minor, floor: l.floor_minor };
  return { cost: l.cost_minor - Math.floor(Math.max(l.cost_minor - l.sale.cost_minor, 0) / 2), floor: l.floor_minor === null ? l.sale.price_minor : Math.min(l.floor_minor, l.sale.price_minor) };
}
/** The lowest price the money rules allow for one piece, whatever its style; null when no price under today's does. */
export function cutRange(l: Pick<DailyListing, "price_minor" | "cost_minor" | "floor_minor" | "sale">, m: MarketFacts, f: DailyFacts): number | null {
  const { cost, floor } = dayCost(l, f), ok = (p: number) => dailyProfit(p, cost, floor, f) >= dailyRequired(p, f, m) && dailyProfit(p, l.cost_minor, null, f) >= deliveryPart(p, m);
  let lo = Math.max(floor ?? 1, cost + 1), hi = l.price_minor;
  if (hi <= lo || !ok(hi)) return null;
  while (lo < hi) { const mid = Math.floor((lo + hi) / 2); if (ok(mid)) hi = mid; else lo = mid + 1; }
  return lo < l.price_minor ? lo : null;
}

const words = (t: string) => new Set(t.normalize("NFKC").replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3));
function alike(a: DailyListing, b: DailyListing): boolean {
  if (a.family_key && a.family_key === b.family_key) return true;
  const x = words(a.title), y = words(b.title), min = Math.min(x.size, y.size);
  if (!min) return false;
  let n = 0; for (const w of x) if (y.has(w)) n++;
  return n / min >= 0.6;
}
/** The shopper-friendly price nearest to `target` inside [lo, hi] that passes `ok`; null when none does. */
function pick(lo: number, hi: number, target: number, m: MarketFacts, ok: (p: number) => boolean): number | null {
  if (hi < lo) return null;
  const c = pricePoints(lo, hi, m).filter((p) => p >= lo && p <= hi && ok(p)).sort((a, b) => Math.abs(a - target) - Math.abs(b - target) || a - b);
  return c[0] ?? null;
}

type Candidate = DailyProposal & { l: DailyListing; points: number };
function candidateFor(l: DailyListing, i: DailyInputs, m: MarketFacts, dayStart: number, minSaving: number): Candidate | null {
  const f = i.facts, now = l.price_minor;
  if (!Number.isSafeInteger(now) || !Number.isSafeInteger(l.cost_minor) || now <= 0 || l.cost_minor <= 0) return null;
  if (!f.proven || !l.sale) return null;
  if (i.deals && typeof l.deal_score !== "number") return null;
  if (l.last_offered && Date.parse(i.target.day) - Date.parse(l.last_offered) <= REPEAT_DAYS * DAY) return null;
  // A cut is real only from a price that held at least a full day before the offer's day.
  const held = l.price_since ? dayStart - Date.parse(l.price_since) : NaN;
  if (l.price_since && !(held >= DAY)) return null;
  // The former price can be crossed out: 30 days at it, with no other daily price in between.
  const crossed = held >= WAS_PRICE_DAYS * DAY && !(l.last_offered && Date.parse(i.target.day) - Date.parse(l.last_offered) <= WAS_PRICE_DAYS * DAY);
  // A set that holds this product must stay cheaper than its pieces at the day's price.
  const setsOk = (p: number) => (l.in_sets ?? []).every((s) => s.price_minor < s.separate_minor - Math.max(1, s.quantity) * (now - p));
  const { cost, floor } = dayCost(l, f), profit = (p: number) => dailyProfit(p, cost, floor, f);
  const p = pick(Math.max(floor ?? 1, cost + 1), Math.floor(now * (1 - minSaving)), Math.round(now * (1 - DAILY_SAVING.target)), m, (v) => profit(v) >= dailyRequired(v, f, m) && dailyProfit(v, l.cost_minor, null, f) >= deliveryPart(v, m) && setsOk(v));
  if (p === null) return null;
  const fresh = !!l.created_at && dayStart - Date.parse(l.created_at) < 30 * DAY, moving = Number(l.stock_per_day ?? 0);
  const why = ["on sale at Taager", crossed ? "the usual price held 30 days, so it is crossed out" : null, fresh ? "new at the supplier this month" : null,
    moving >= 3 ? `about ${Math.round(moving)} pieces a day leaving the supplier's stock` : null].filter(Boolean).join("; ") + ".";
  return { kind: "markdown", listing_id: l.listing_id, quantity: 1, price_minor: p, l,
    points: Math.min(10, Math.max(0, Number(l.deal_score ?? 0)) / 10) + (crossed ? 3 : 0) + (fresh ? 3 : 0) + (moving >= 3 ? 2 : moving >= 1 ? 1 : 0) + Math.min(3, Math.max(0, Number(l.score ?? 0)) / 3) + Math.min(2, ((now - p) / now) * 10),
    meta: { why, saving_pct: Math.round(((now - p) / now) * 1000) / 10, regular_minor: now, profit_minor: profit(p), category: l.category, taager_sale: true } };
}

/**
 * Tomorrow's price cuts for one store: spread across sections (at most 3 a section), no two near-identical products, at
 * most 12. Cuts of 15% and more first; smaller ones (from 10%) only up to the four the home section needs. Fewer real
 * ones than that: it returns what is real, down to none. It never pads.
 */
export function proposeDailyOffers(i: DailyInputs, m: MarketFacts): DailyProposal[] {
  const dayStart = Date.parse(i.target.starts_at), dayEnd = Date.parse(i.target.ends_at);
  if (!Number.isFinite(dayStart) || !Number.isFinite(dayEnd) || dayEnd <= dayStart) return [];
  const chosen: Candidate[] = [], perSection: Record<string, number> = {};
  for (const [minSaving, upTo] of [[DAILY_SAVING.min, MAX], [DAILY_SAVING.fallback, DAILY_FEW]] as const) {
    if (chosen.length >= upTo) continue;
    const all = i.listings.map((l) => candidateFor(l, i, m, dayStart, minSaving)).filter((c): c is Candidate => c !== null)
      .sort((a, b) => b.points - a.points || a.l.slug.localeCompare(b.l.slug));
    for (const c of all) {
      if (chosen.length >= upTo) break;
      const section = c.l.category ?? "other";
      if ((perSection[section] ?? 0) >= PER_SECTION || chosen.some((x) => x.l.listing_id === c.l.listing_id || alike(x.l, c.l))) continue;
      perSection[section] = (perSection[section] ?? 0) + 1;
      chosen.push(c);
    }
  }
  return chosen.map(({ kind, listing_id, quantity, price_minor, meta }) => ({ kind, listing_id, quantity, price_minor, meta }));
}

/** PostHog query: yesterday's views, clicks and add-to-cart for the daily offers, counts only (no person, no session). */
export function dailyOffersStatsQuery(market: string, fromIso: string, toIso: string, slugs: string[], staging = false): string {
  const t = (iso: string) => { const d = new Date(iso); if (!Number.isFinite(d.getTime())) throw Error("invalid_instant"); return d.toISOString().slice(0, 19).replace("T", " "); };
  if (!/^[a-z]{2}$/.test(market)) throw Error("invalid_market");
  const list = slugs.filter((s) => /^[a-z0-9][a-z0-9-]{1,159}$/.test(s)).map((s) => `'${s}'`).join(",") || "''";
  return `select countIf(event = 'products_seen' and properties.placement = 'daily_offers') as views,
 countIf(event = 'product_clicked' and properties.placement = 'daily_offers') as clicks,
 countIf(event = 'add_to_cart' and properties.slug in (${list})) as add_to_cart
from events where timestamp >= toDateTime('${t(fromIso)}') and timestamp < toDateTime('${t(toIso)}') and properties.market = '${market}' and properties.staging = ${staging ? "true" : "false"}
 and event in ('products_seen','product_clicked','add_to_cart')`;
}
