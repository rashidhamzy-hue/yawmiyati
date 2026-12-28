// Smart pricing (owner, 28 Dec 2026; docs/handoff/SMART-PRICING.md). OFF in every store: `store_smart_pricing.enabled`.
//
// It replaces the fixed profit level per product. Profit is judged per ORDER; a product only has a corridor and a role:
//   corridor  every price that is allowed today. From below: the supplier's minimum, no order that loses, and 12.5% kept after
//             delivery and all costs. From above: the supplier's maximum, the same item at a real shop with its delivery, and
//             double the cost of a product that costs under US$8. Outside it a product is not sold.
//   role      attract (same item elsewhere, thin margin) · normal · profit (looked for, only similar items found) ·
//             add_on (one piece cannot earn an order's profit: a second product or several pieces, never advertised alone).
//   step      one night moves a price by at most 5%, and one thing changes per product.
// Pure: the caller gives the sums (brain/economics.ts smartFor), so no supplier figure and no rate is written here.
import { styleAbove, styleBelow, styleFrom } from "./delivered.ts";
import { ORDER_MIN_MARGIN_BPS } from "./offer-rules.ts";
import type { PriceMarket } from "./switch.ts";

export type SmartRole = "attract" | "normal" | "profit" | "add_on";
export const SMART_ROLES: readonly SmartRole[] = ["attract", "normal", "profit", "add_on"];
/** A price moves by at most this much in one night. */
export const NIGHT_MOVE_BPS = 500;
/** A product that costs less than this is never sold above double its cost. */
export const CHEAP_COST_USD = 8, CHEAP_MAX_TIMES = 2;
/** "Thin": less than this share is left even at the highest price the shops allow. */
export const THIN_MARGIN_BPS = 2500;
/** Just under the cheapest shop. */
export const UNDER_SHOP_BPS = 9800;
/** Without the same item at a shop a featured price is not raised past this much of the supplier's minimum (owner, 20 and 25 Dec 2026). */
export const RAISE_LIMIT_BPS = 14000;
/** The widest margins (owner): featured, and not featured. */
export const TOP_MARGIN_BPS = { featured: 5000, other: 7000 } as const;
/** A difference smaller than this is left alone, so prices do not flicker. */
export const STILL_RIGHT_BPS = 400;

export type SmartShop =
  /** The cheapest identical item at a real shop, delivery included (an unstated one counts as the country's fee). */
  | { basis: "exact"; door_minor: number }
  /** Shops were read and only similar items were found: what they usually cost at the door. */
  | { basis: "similar"; door_minor: number }
  | { basis: "none" };
export type SmartInput = {
  market: PriceMarket;
  cost_minor: number | null; min_minor: number | null; max_minor: number | null;
  /** The price today; null for a product that is not on sale yet. */
  now_minor: number | null;
  /** The price to start from when there is none today (the supplier's suggested price). */
  start_minor?: number | null;
  /** What one piece leaves at this price, after cost, tax and refused orders, before a delivery we pay. */
  net: (price: number) => number;
  /** The same with tax on the whole profit: how an order of several things is judged. */
  net_cautious: (price: number) => number;
  /** The delivery fee, and the order amount that ships free (null: none). */
  fee_minor: number; free_from_minor: number | null;
  /** The profit an order must earn, in minor units at the reporting rate. */
  order_floor_minor: number;
  /** US$8 at the same rate. */
  cheap_cost_minor: number;
  shop: SmartShop;
  not_featured?: boolean; owner_price?: boolean;
};
export type SmartOut = "no_cost" | "dearer_than_shop" | "over_double_cost" | "free_delivery_share" | "supplier_maximum" | "several_limits";
export const SMART_OUT: Record<SmartOut, string> = {
  no_cost: "Taager states no cost for it.",
  dearer_than_shop: "The same item with delivery is cheaper at a real shop than our lowest allowed price.",
  over_double_cost: "It costs under US$8, and its lowest allowed price is above double its cost.",
  free_delivery_share: "Alone it ships free, and then it keeps less than 12.5%.",
  supplier_maximum: "Even at Taager's maximum price it keeps less than 12.5%.",
  several_limits: "No price keeps every limit at once.",
};
export type SmartAnswer = {
  role: SmartRole;
  /** `high_minor` null: nothing limits it from above. */
  corridor: { low_minor: number; high_minor: number | null } | null;
  /** Why no price is allowed. Only with `corridor: null`. */
  out?: SmartOut;
  /** Where the price is going, and what it is after tonight. Null when it leaves the store. */
  target_minor: number | null; next_minor: number | null;
  /** Today's price is under a safety limit: the database hides the product until its price is back. */
  rests: boolean;
  why: string;
};

const TICK: Record<PriceMarket, number> = { sa: 50, ae: 50, om: 50, eg: 100, iq: 250_000 };
const nearest = (list: readonly number[], to: number) => list.reduce((a, b) => (Math.abs(b - to) < Math.abs(a - to) ? b : a));
/** What this much of an order pays of a free delivery; a product that keeps it can be in any order without a loss. */
export const orderPart = (price: number, fee: number, freeFrom: number | null): number => (freeFrom === null ? 0 : Math.min(fee, Math.ceil((fee * price) / freeFrom)));

type Limits = { shop?: false; double?: false; free?: false };
/** Is this price inside the corridor? `skip` leaves a limit out, to name the one that closes it. */
export function allowed(a: SmartInput, price: number, skip: Limits = {}): boolean {
  if (price <= 0 || a.cost_minor === null || a.cost_minor <= 0) return false;
  if (price < (a.min_minor ?? 0) || (a.max_minor !== null && price > a.max_minor)) return false;
  const alone = a.free_from_minor !== null && price >= a.free_from_minor, net = a.net(price), kept = net - (alone && skip.free !== false ? a.fee_minor : 0);
  if (kept < 0 || kept * 10000 < ORDER_MIN_MARGIN_BPS * price || a.net_cautious(price) < orderPart(price, a.fee_minor, a.free_from_minor)) return false;
  if (skip.shop !== false && a.shop.basis === "exact" && price + (alone ? 0 : a.fee_minor) > a.shop.door_minor) return false;
  return skip.double === false || a.cost_minor >= a.cheap_cost_minor || price <= CHEAP_MAX_TIMES * a.cost_minor;
}
/** What the database checks on every read: under it the product is hidden until the price is back. */
export const safeNow = (a: SmartInput, price: number): boolean => a.cost_minor !== null && a.cost_minor > 0 && price >= (a.min_minor ?? 0) && (a.max_minor === null || price <= a.max_minor)
  && a.net(price) >= 0 && a.net(price) * 10000 >= ORDER_MIN_MARGIN_BPS * price && a.net_cautious(price) >= orderPart(price, a.fee_minor, a.free_from_minor);

/** Every price of the market's style from `from` to `to`; exact amounts only when the style has none that is allowed. */
function prices(a: SmartInput, from: number, to: number, skip: Limits = {}): number[] {
  const out: number[] = [];
  for (let p = styleFrom(a.market, Math.max(1, from)); p <= to && out.length < 4000; p = styleAbove(a.market, p)) if (allowed(a, p, skip)) out.push(p);
  if (out.length) return out;
  const tick = TICK[a.market];
  for (let p = Math.ceil(from / tick) * tick; p <= to && out.length < 8000; p += tick) if (allowed(a, p, skip)) out.push(p);
  if (!out.length) for (const p of [from, to]) if (allowed(a, p, skip)) out.push(p);
  return out;
}

/** Tonight's price on the way to `target`: at most 5%, in the market's style where it has a price in reach. Never out of the corridor once inside it. */
export function nightStep(a: SmartInput, now: number, target: number): number {
  const reach = Math.floor((now * NIGHT_MOVE_BPS) / 10000);
  if (Math.abs(target - now) <= reach) return target;
  const up = target > now, edge = up ? now + reach : now - reach, inside = allowed(a, now), fits = (p: number) => p > 0 && (up ? p > now && p <= edge : p < now && p >= edge) && (!inside || allowed(a, p));
  for (let p: number | null = up ? styleBelow(a.market, edge + 1) : styleFrom(a.market, edge); p !== null && (up ? p > now : p < now); p = up ? styleBelow(a.market, p) : styleAbove(a.market, p)) if (fits(p)) return p;
  const tick = TICK[a.market];
  for (let p = up ? Math.floor(edge / tick) * tick : Math.ceil(edge / tick) * tick; up ? p > now : p < now; p += up ? -tick : tick) if (fits(p)) return p;
  return !inside || allowed(a, edge) ? edge : now;
}

export function smartPrice(a: SmartInput): SmartAnswer {
  const gone = (out: SmartOut): SmartAnswer => ({ role: "normal", corridor: null, out, target_minor: null, next_minor: null, rests: false, why: SMART_OUT[out] });
  const cost = a.cost_minor;
  if (cost === null || cost <= 0) return gone("no_cost");
  const from = Math.max(a.min_minor ?? 0, cost + 1), now = a.now_minor, cheap = cost < a.cheap_cost_minor;
  // Far enough to find every price: past double the cost, the way to the order's profit and every price we know.
  const far = Math.max(from * 2, cost * 3 + a.order_floor_minor * 2, (now ?? 0) * 2, (a.free_from_minor ?? 0) * 2), to = a.max_minor ?? far;
  const ok = prices(a, from, to);
  if (!ok.length) {
    const opens = (skip: Limits) => prices(a, from, to, skip).length > 0;
    return gone(a.shop.basis === "exact" && opens({ shop: false }) ? "dearer_than_shop" : cheap && opens({ double: false }) ? "over_double_cost" : opens({ free: false }) ? "free_delivery_share"
      : a.max_minor !== null && !opens({ shop: false, double: false }) ? "supplier_maximum" : "several_limits");
  }
  const low = ok[0], top = ok[ok.length - 1], exact = a.shop.basis === "exact", open = a.max_minor === null && !exact && !cheap;
  const share = (p: number) => (a.net(p) * 10000) / p;
  // The owner's standing limits on a RISE: 50% margin (70% when not featured), and 40% over the supplier's minimum without the same item at a shop.
  const wide = a.not_featured ? TOP_MARGIN_BPS.other : TOP_MARGIN_BPS.featured;
  const calm = ok.filter((p) => p === low || (share(p) <= wide && (exact || a.not_featured === true || !a.min_minor || p * 10000 <= a.min_minor * RAISE_LIMIT_BPS)));
  const start = now ?? Math.max(a.start_minor ?? 0, a.min_minor ?? 0, low), reach = Math.max(calm[calm.length - 1], now !== null && allowed(a, now) ? now : 0);

  const role: SmartRole = a.net(reach) < a.order_floor_minor ? "add_on"
    : exact ? (share(top) < THIN_MARGIN_BPS ? "attract" : "normal")
    : a.shop.basis === "similar" ? "profit" : "normal";
  const corridor = { low_minor: low, high_minor: open ? null : top }, rests = now !== null && !safeNow(a, now);
  // A price the owner approved is the owner's: it stays as long as it is safe.
  if (a.owner_price && now !== null && !rests) return { role, corridor, target_minor: now, next_minor: now, rests: false, why: "The owner approved this price." };

  let target: number, why: string;
  const door = (p: number) => p + (a.free_from_minor !== null && p >= a.free_from_minor ? 0 : a.fee_minor), last = (list: readonly number[]) => list[list.length - 1];
  if (a.shop.basis === "exact") {
    const shop = a.shop.door_minor, under = calm.filter((p) => door(p) * 10000 <= shop * UNDER_SHOP_BPS);
    target = under.length ? last(under) : low; why = under.length ? "Just under the cheapest shop that sells the same item, delivery included." : "The lowest price allowed: the shops leave little room.";
  } else {
    // No price of the same item is known: the price stays, inside the corridor, and earns an order's profit where the role asks for it.
    const earns = role === "add_on" ? calm : calm.filter((p) => a.net(p) >= a.order_floor_minor), pool = earns.length ? earns : [reach];
    target = now !== null && allowed(a, now) && (role === "add_on" || a.net(now) >= a.order_floor_minor) ? now : nearest(pool, start);
    why = "No shop sells the same item: the price stays inside its limits.";
    if (role === "profit" && a.shop.basis === "similar") {
      const shop = a.shop.door_minor, room = calm.filter((p) => p > target && door(p) <= shop);
      if (room.length) { target = last(room); why = "Only similar items at the shops: it may earn more, and stays under what they cost."; }
    }
  }
  if (now === null) return { role, corridor, target_minor: target, next_minor: target, rests: false, why };
  const inside = allowed(a, now);
  if (inside && Math.abs(target - now) * 10000 < STILL_RIGHT_BPS * now && !(exact && door(now) * 10000 > (a.shop as { door_minor: number }).door_minor * UNDER_SHOP_BPS && target < now)) return { role, corridor, target_minor: now, next_minor: now, rests, why: "Still right." };
  return { role, corridor, target_minor: target, next_minor: nightStep(a, now, target), rests, why };
}

// ---- one thing a night ---------------------------------------------------------------------------------------------
export type NightChange = "price" | "role" | "offers" | "none";
/**
 * What changes for this product tonight. A price outside its corridor goes first; then the role; then the price; then its offers.
 * The rest waits for another night. A role nobody saved yet is a change too, so the first night only gives the roles.
 */
export function oneChange(p: { outside: boolean; role_before: SmartRole | null; role: SmartRole; price_moves: boolean; offers_change?: boolean }): NightChange {
  if (p.outside && p.price_moves) return "price";
  if (p.role_before !== p.role) return "role";
  return p.price_moves ? "price" : p.offers_change ? "offers" : "none";
}
/** The role saved beside a price (`brain_listings.pricing.smart.role`). */
export function savedRole(pricing: unknown): SmartRole | null {
  const v = pricing && typeof pricing === "object" ? (pricing as { smart?: { role?: unknown } }).smart?.role : null;
  return SMART_ROLES.includes(v as SmartRole) ? (v as SmartRole) : null;
}
