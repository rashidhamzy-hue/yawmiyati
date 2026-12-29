// Taager's own bundles (owner, 28 Dec 2026, item 5): which of them to publish next, best first, with everything a later session
// needs to make the page: what is inside, the price, the pictures to look at and what is still open. Nothing is published here.
//  - A bundle must beat buying its pieces alone. A piece is counted at our own price when we sell it, else at the lowest price
//    Taager lets anyone sell it for (the careful side). A piece Taager does not list alone: the comparison is not possible, and
//    the bundle waits ("look") instead of being called cheaper.
//  - The price follows the store's ordinary rules (decidePrice), then comes down to 5% under the pieces if the rules allow.
//  - Order: demand (sales at Taager, its lists, its confirmed and delivered share), profit, and how it stands to the market.
//  - Pictures: only Taager's. A bundle needs one that shows everything in it (extras.bundle_picture_ok); a person must look.
// Pure functions, integer minor units, no I/O. `figures` holds supplier figures: service role only, never public.
import { decidePrice, floorMinor, pricePoints, profitDelivered } from "./economics.ts";
import { normalizeTaager, TAAGER_MAPPING, type TaagerCatalogRow } from "./taager-normalize.ts";
import { prefilterScan } from "./selection.ts";
import type { TaagerRank } from "./taager-economics.ts";
import { DELIVERY_FEE } from "../pricing/offer-rules.ts";
import { minorToReportUsd, type MarketFacts } from "./markets.ts";

export type BundlePiece = { sku: string; quantity: number; title: string | null; /** Our price, when we sell it. */ ours_minor: number | null; /** Taager's minimum price for it alone. */ min_minor: number | null };
export type BundleInput = TaagerCatalogRow & { pieces: BundlePiece[]; stock_per_day?: number; pieces_left?: number | null; best_seller_rank?: number | null; featured?: boolean; /** Cheapest identical bundle elsewhere, delivered. */ market_door_minor?: number | null };
export type BundleState = "ready" | "look" | "left_out";
export type BundleRow = {
  sku: string; state: BundleState; score: number; title: string; section: string | null; reasons: string[];
  price_minor: number | null; separate_minor: number | null;
  page: { contents: { sku: string; name: string | null; quantity: number }[]; pictures: string[]; videos: number; to_do: string[] };
  figures: { profit_usd: number | null; market_pct: number | null };
};
/** The bundle costs at least this much less than its pieces bought alone. */
export const BUNDLE_MIN_SAVING_BPS = 500;
/** Dearer at the door than this against the cheapest identical bundle: left out (the store's market rule). */
export const BUNDLE_MARKET_MAX = 1.3;

/** What the pieces cost bought alone, or null when one of them cannot be priced. */
export function piecesAlone(pieces: BundlePiece[]): number | null {
  let sum = 0;
  for (const p of pieces) {
    const one = p.ours_minor ?? p.min_minor;
    if (one === null || one <= 0 || !Number.isSafeInteger(p.quantity) || p.quantity < 1) return null;
    sum += one * p.quantity;
  }
  return pieces.length ? sum : null;
}

export function rankBundles(rows: BundleInput[], m: MarketFacts, opts: { now?: number; deliveryRateBps?: number } = {}): BundleRow[] {
  const now = opts.now ?? Date.now(), out: BundleRow[] = [];
  for (const r of rows) {
    const o = normalizeTaager(m.code, m, r, now), ranks = new Map<string, TaagerRank>([[r.sku, { best_seller_rank: r.best_seller_rank ?? null, featured: r.featured === true }]]);
    const s = prefilterScan([o], TAAGER_MAPPING, m, { now, taagerRanks: ranks })[0];
    if (!s) continue;
    const row: BundleRow = { sku: r.sku, state: "left_out", score: 0, title: o.title, section: s.category, reasons: [], price_minor: null, separate_minor: null,
      page: { contents: r.pieces.map((p) => ({ sku: p.sku, name: p.title, quantity: p.quantity })), pictures: o.images.slice(0, 12).map((i) => i.src), videos: o.videos.length, to_do: [] },
      figures: { profit_usd: null, market_pct: null } };
    out.push(row);
    if (s.stage !== "shortlisted") { row.reasons = s.reasons; continue; }
    const e = s.economics as { cost_minor: number; floor_minor: number; suggested_minor: number | null; max_minor?: number | null };
    const d = decidePrice({ inputs: e, competitors: [], m, deliveryRateBps: opts.deliveryRateBps ?? m.defaultDeliveryRateBps });
    if (d.state !== "priced" || !d.price_minor) { row.reasons = ["no price earns the floor"]; continue; }
    const alone = piecesAlone(r.pieces), cap = alone === null ? null : Math.floor((alone * (10_000 - BUNDLE_MIN_SAVING_BPS)) / 10_000);
    const cost = { cost_minor: e.cost_minor, floor_minor: e.floor_minor };
    let price = d.price_minor;
    if (cap !== null && price > cap) {
      // Down to the first price under the pieces; it must still earn the floor and keep the share every order keeps.
      const p = pricePoints(e.floor_minor, cap, m).filter((x) => x <= cap && profitDelivered(x, cost, m) >= Math.max(floorMinor(m), Math.ceil((x * 1250) / 10_000))).pop();
      if (p === undefined) { row.separate_minor = alone; row.reasons = ["not cheaper than its pieces alone"]; continue; }
      price = p;
    }
    const door = r.market_door_minor && r.market_door_minor > 0 ? (price + DELIVERY_FEE[m.code]) / r.market_door_minor : null;
    const profit = profitDelivered(price, cost, m), usd = minorToReportUsd(profit, m);
    Object.assign(row, { price_minor: price, separate_minor: alone });
    row.figures = { profit_usd: Math.round(usd * 100) / 100, market_pct: door === null ? null : Math.round(door * 100) };
    if (door !== null && door > BUNDLE_MARKET_MAX) { row.reasons = ["dearer than market"]; continue; }
    const perDay = r.stock_per_day ?? 0, saving = alone === null ? 0 : (alone - price) / alone;
    row.score = Math.round((s.prefilter_score + Math.min(20, perDay * 4) + Math.min(15, usd) + Math.min(15, saving * 50) + (door === null ? 0 : door <= 1 ? 10 : 4)) * 10) / 10;
    row.reasons = [...(perDay >= 1 ? ["selling at Taager"] : []), ...(r.best_seller_rank ? ["a Taager best seller"] : []), ...(alone === null ? [] : [`${Math.floor(saving * 100)}% less than its pieces alone`]), ...(door !== null && door <= 1 ? ["cheaper than other shops, delivered"] : [])];
    row.page.to_do = ["a picture that shows everything in the bundle", "the page text, from Taager's own facts", ...(door === null ? ["a market check"] : []),
      ...(alone === null ? ["one piece is not sold alone: compare by hand before saying it saves anything"] : []), ...(r.pieces.some((p) => !p.title) ? ["the name of a piece"] : []), ...(row.page.pictures.length ? [] : ["a picture"])];
    row.state = alone === null || !row.page.pictures.length ? "look" : "ready";
  }
  const order: Record<BundleState, number> = { ready: 0, look: 1, left_out: 2 };
  return out.sort((a, b) => order[a.state] - order[b.state] || b.score - a.score || a.sku.localeCompare(b.sku));
}
