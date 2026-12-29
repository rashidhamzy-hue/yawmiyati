// The deal list (owner, 27 Dec 2026; docs/handoff/TAAGER-DEALS-2026-12-27.md): one ranked list per store of what to push today,
// with the reasons. It feeds the daily offers now and the ads and social media system next.
// Who may be on it is the database's decision (brain_deal_allowed): shown, featured, its main picture approved, at the normal
// profit, not nearly out. This file only leaves out what is clearly dearer than the market, and puts the rest in order.
// What Taager itself pushes goes first (owner, 28 Dec 2026): a sale we hold, its limited time offers, its quantity discounts where
// several pieces really cost less each. Within that group, and after it, the points decide.
// Pure functions, integer minor units, no I/O. `figures` holds profit: owner and service role only, never public.
import { cutRange, dailyProfit, type DailyFacts } from "./daily-offers.ts";
import { minorToReportUsd, type MarketFacts } from "./markets.ts";

export type DealInput = {
  listing_id: string; title: string; category: string | null; price_minor: number; cost_minor: number; floor_minor: number | null; price_since?: string | null;
  door_minor: number; market_door_minor: number | null; video: boolean; stock_per_day: number; stock_low: number | null;
  /** Taager's own rates for the product, 0 to 1. Null when Taager shows none yet. */
  confirmation: number | null; delivery: number | null;
  sale: { price_minor: number; cost_minor: number; expires_at?: string | null } | null; better_tiers: boolean; changes: string[]; lists: Record<string, number>;
  /** Taager's special categories the product is in, known by their name (sync v11): friday, gomla, bundles, seasonal, offers. */
  special?: string[];
};
export type Deal = { listing_id: string; score: number; reasons: string[]; figures: { profit_usd: number; saving_pct: number; market_pct: number | null; confirmation_pct: number | null; delivery_pct: number | null; taager_sale: boolean; video: boolean } };
/** Dearer at the door than this against the cheapest identical item: never pushed (owner's 1.30x, 20 Dec 2026). */
export const DEAL_MARKET_MAX = 1.3;

const clamp = (v: number, hi: number) => Math.min(hi, Math.max(0, v));
const share = (v: number | null) => (typeof v === "number" && v > 0 ? Math.min(1, v > 1 ? v / 100 : v) : null);
const DAY = 86_400_000;

export function rankDeals(rows: DealInput[], m: MarketFacts, f: DailyFacts, now: number): Deal[] {
  const out: (Deal & { title: string; first: boolean })[] = [];
  for (const r of rows) {
    if (!Number.isSafeInteger(r.price_minor) || !Number.isSafeInteger(r.cost_minor) || r.price_minor <= 0 || r.cost_minor <= 0) continue;
    const market = r.market_door_minor && r.market_door_minor > 0 ? r.door_minor / r.market_door_minor : null;
    if (market !== null && market > DEAL_MARKET_MAX) continue;
    const profit = dailyProfit(r.price_minor, r.cost_minor, r.floor_minor, f);
    if (profit < f.margin_floor_minor) continue;
    // The deepest honest cut the money rules allow today (whole price points are chosen later).
    const cut = cutRange({ price_minor: r.price_minor, cost_minor: r.cost_minor, floor_minor: r.floor_minor }, m, f), saving = cut === null ? 0 : (r.price_minor - cut) / r.price_minor;
    const held = r.price_since ? now - Date.parse(r.price_since) >= 30 * DAY : false;
    const conf = share(r.confirmation), del = share(r.delivery), has = (k: string) => r.changes.includes(k);
    const cheaper = has("cost_down") || (r.better_tiers && has("tiers_changed")) || has("addon_changed");
    let score = 0; const reasons: string[] = [];
    const add = (points: number, why?: string | false | null) => { score += points; if (why) reasons.push(why); };
    if (r.sale) add(18, "on sale at Taager"); else if (cheaper) add(12, has("cost_down") ? "cheaper at Taager this week" : "better quantity price at Taager this week");
    // A lower price needs a Taager sale (owner, 28 Dec 2026): only then is there room for a cut; otherwise it is simply a good margin.
    add(clamp(saving / 0.2, 1) * 22, saving >= 0.1 && (!r.sale ? "good margin" : held ? `room for ${Math.floor(saving * 100)}% off a price held 30 days` : `room for ${Math.floor(saving * 100)}% off`));
    add(clamp(profit / f.margin_floor_minor / 3, 1) * 15, profit >= 2 * f.margin_floor_minor && "good profit");
    if (market !== null) add(market <= 1 ? 12 : clamp((DEAL_MARKET_MAX - market) / 0.3, 1) * 8, market <= 1 && "cheaper than other shops, delivered"); else add(3);
    add(conf === null || del === null ? 4 : clamp((conf * del) / 0.6, 1) * 12, conf !== null && del !== null && conf * del >= 0.45 && `${Math.round(conf * 100)}% confirmed and ${Math.round(del * 100)}% delivered at Taager`);
    add(r.stock_per_day >= 3 ? 6 : r.stock_per_day >= 1 ? 3 : 0, r.stock_per_day >= 3 && "selling fast at Taager");
    add(r.stock_low !== null && r.stock_low >= 100 ? 4 : 1, r.stock_low !== null && r.stock_low >= 100 && "plenty in stock");
    const timed = !!r.lists["list:offers"], several = !!r.lists["list:discount-on-quantities"] && r.better_tiers;
    const offers = Object.keys(r.lists).find((k) => k !== "list:discount-on-quantities" && /offer|sale|deal|discount|campaign|promo/.test(k));
    if (timed && !r.sale) add(8, "in Taager's limited time offers"); else if (several && !cheaper) add(8, "cheaper at Taager for several pieces");
    if (r.lists["best_seller"]) add(5, "a Taager best seller"); else if (offers && !timed) add(4, "in a Taager offers list"); else if (r.lists["featured"]) add(3, "featured by Taager");
    const sp = r.special ?? [];
    if (sp.includes("friday")) add(5, "in Taager's White Friday category"); else if (sp.includes("offers") && !timed && !offers) add(4, "in Taager's offers category"); else if (sp.includes("seasonal")) add(3, "in a seasonal category at Taager");
    if (sp.includes("gomla") && r.better_tiers && !several) add(3, "in Taager Gomla, cheaper for several pieces"); else if (sp.includes("bundles")) add(1);
    if (r.video) add(4, "has a video");
    if (has("new_product") || has("back_in_stock")) add(2, has("new_product") ? "new at Taager" : "back in stock");
    out.push({ first: !!r.sale || timed || several, listing_id: r.listing_id, title: r.title, score: Math.round(score * 10) / 10, reasons, figures: { profit_usd: Math.round(minorToReportUsd(profit, m) * 100) / 100, saving_pct: Math.round(saving * 1000) / 10,
      market_pct: market === null ? null : Math.round(market * 100), confirmation_pct: conf === null ? null : Math.round(conf * 100), delivery_pct: del === null ? null : Math.round(del * 100), taager_sale: !!r.sale, video: r.video } });
  }
  return out.sort((a, b) => Number(b.first) - Number(a.first) || b.score - a.score || a.listing_id.localeCompare(b.listing_id)).map(({ title: _t, first: _f, ...d }) => d);
}
