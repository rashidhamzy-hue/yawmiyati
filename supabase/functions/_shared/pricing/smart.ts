// Smart pricing (owner, 28 Dec 2026, completed 1 Jan 2027; docs/handoff/SMART-PRICING.md). One switch per store: `store_smart_pricing.enabled`.
//
// One product has hard limits, ceilings and a role:
//   hard      the supplier's minimum and maximum, 12.5% of the price kept after every cost, no order that loses, and the store's order
//             floor when it is the only thing in the order, a delivery we pay included. No price ever breaks one of them; a product no price fits rests.
//   ceilings  the owner's limits over the same item at a real shop and, in Saudi Arabia, over the cheapest similar store, double the cost of a product that
//             costs under US$8, and never just under the free-delivery amount, where a dearer product would cost the shopper less.
//             A product that cannot keep a ceiling stays on sale at its lowest allowed price and is never featured (`weak`).
//   role      attract (same item elsewhere, thin margin) · normal · profit (looked for, only similar items found) ·
//             add_on (inside its ceilings one piece cannot earn an order's profit: never the main product, never advertised).
//   step      one night moves a price by at most 5%, and one thing changes per product. In the one first alignment of a store that
//             never sold anything (`align`) a price falls the whole way and rises by at most `first_rise_bps`; the rest climbs 5% a night.
//   brake     in every store no price rises to where it costs more at the door than `rise_cap_minor` (the cheapest similar store and a little;
//             owner, 1 Jan 2027). It never takes a price down: only Saudi Arabia follows similar stores downwards (`similar_cap_minor`).
// Pure: the caller gives the sums (brain/economics.ts smartFor) and the percentages (table `price_rules`).
import { styleAbove, styleBelow, styleFrom } from "./price-style.ts";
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
  | { basis: "exact"; door_minor: number; /** The most our own door total may be to pass: 15% over its stated total. */ pass_minor?: number | null }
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
  /** Saudi Arabia: the most our door total may be beside the cheapest similar store (other sellers of the same suppliers). Null: no such check. */
  similar_cap_minor?: number | null;
  /** Every store: the most our door total may be after a RISE. Null: no similar store is known. */ rise_cap_minor?: number | null;
  /** The store's one first alignment: down straight to the price, up by at most `first_rise_bps`. */ align?: boolean; first_rise_bps?: number;
  not_featured?: boolean; owner_price?: boolean;
};
export type SmartOut = "no_cost" | "free_delivery_share" | "supplier_maximum" | "several_limits";
export const SMART_OUT: Record<SmartOut, string> = {
  no_cost: "Taager states no cost for it.",
  free_delivery_share: "Alone it ships free, and then it keeps less than an order must.",
  supplier_maximum: "Even at Taager's maximum price it keeps less than an order must.",
  several_limits: "No price keeps every limit at once.",
};
/** A ceiling the product cannot keep: it stays on sale at its lowest allowed price, never featured and never advertised. */
export type SmartWeak = "dearer_than_shop" | "dearer_than_similar" | "over_double_cost" | "under_free_delivery";
export const SMART_WEAK: Record<SmartWeak, string> = {
  dearer_than_shop: "A real shop sells the same item for clearly less, and no lower price is allowed.",
  dearer_than_similar: "A similar store is cheaper, and no lower price is allowed.",
  over_double_cost: "A cheap product: what an order must earn puts it above double its cost.",
  under_free_delivery: "It sits just under the free-delivery amount, and neither a lower nor a higher price is allowed.",
};
export type SmartAnswer = {
  role: SmartRole;
  /** `high_minor` null: nothing limits it from above. */
  corridor: { low_minor: number; high_minor: number | null } | null;
  /** Why no price is allowed. Only with `corridor: null`. */
  out?: SmartOut;
  /** Set when a ceiling cannot be kept: on sale, never featured. */
  weak?: SmartWeak | null;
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

const ships = (a: SmartInput, price: number): boolean => a.free_from_minor !== null && price >= a.free_from_minor;
/** What one piece costs at the door. */
export const doorOf = (a: SmartInput, price: number): number => price + (ships(a, price) ? 0 : a.fee_minor);
/**
 * Just under the free-delivery amount: with its fee the product costs more at the door than one priced at the amount itself
 * (owner, 1 Jan 2027). Such a price moves up to the amount or down, never into a loss.
 */
export const deadZone = (price: number, fee: number, freeFrom: number | null): boolean => freeFrom !== null && price < freeFrom && price + fee > freeFrom;

/**
 * The limits nothing may break: Taager's two, no loss in any order, 12.5% of the price kept (offer-rules.ts), and the order's floor when
 * the piece is ordered alone, after the delivery we pay from the free-delivery amount on. Until 1 Jan 2027 the 12.5% too was asked after
 * that delivery: on the real catalogue it raised four times as many prices as it protected (docs/handoff/SMART-PRICING.md, section 3).
 */
export function hard(a: SmartInput, price: number, skip: { free?: false; max?: false; floor?: false } = {}): boolean {
  if (price <= 0 || a.cost_minor === null || a.cost_minor <= 0) return false;
  if (price < (a.min_minor ?? 0) || (skip.max !== false && a.max_minor !== null && price > a.max_minor)) return false;
  const kept = a.net(price) - (ships(a, price) && skip.free !== false ? a.fee_minor : 0);
  return kept >= (skip.floor === false ? 0 : a.order_floor_minor) && a.net(price) * 10000 >= ORDER_MIN_MARGIN_BPS * price && a.net_cautious(price) >= orderPart(price, a.fee_minor, a.free_from_minor);
}
const CEILINGS: Record<SmartWeak, (a: SmartInput, price: number) => boolean> = {
  dearer_than_shop: (a, p) => a.shop.basis !== "exact" || doorOf(a, p) <= (a.shop.pass_minor ?? a.shop.door_minor),
  dearer_than_similar: (a, p) => a.similar_cap_minor == null || doorOf(a, p) <= a.similar_cap_minor,
  over_double_cost: (a, p) => a.cost_minor! >= a.cheap_cost_minor || p <= CHEAP_MAX_TIMES * a.cost_minor!,
  under_free_delivery: (a, p) => !deadZone(p, a.fee_minor, a.free_from_minor),
};
const ALL = Object.keys(CEILINGS) as SmartWeak[];
type Corridor = { weak: SmartWeak | null; fits: (price: number) => boolean; ok: number[]; add_on: boolean };
const known = new WeakMap<SmartInput, Corridor>();
/** The corridor of this product: inside every ceiling where one price can be, else only the hard limits (then it is `weak`). */
function corridorOf(a: SmartInput): Corridor {
  const had = known.get(a); if (had) return had;
  const from = Math.max(a.min_minor ?? 0, (a.cost_minor ?? 0) + 1);
  // Far enough to find every price: past double the cost, the way to the order's profit and every price we know.
  const far = Math.max(from * 2, (a.cost_minor ?? 0) * 3 + a.order_floor_minor * 2, (a.now_minor ?? 0) * 2, (a.free_from_minor ?? 0) * 2), to = a.max_minor ?? far;
  const under = (list: readonly SmartWeak[]) => (p: number) => list.every((c) => CEILINGS[c](a, p));
  const both = (f: (p: number) => boolean) => (p: number) => hard(a, p) && f(p);
  const answer = (c: Corridor) => { known.set(a, c); return c; };
  const strict = both(under(ALL)), ok = prices(a, from, to, strict);
  if (ok.length) return answer({ weak: null, fits: strict, ok, add_on: false });
  // Which ceiling closes it: the first one that alone leaves no price, else the first whose absence opens one.
  const weak = ALL.find((c) => !prices(a, from, to, both(under([c]))).length) ?? ALL.find((c) => prices(a, from, to, both(under(ALL.filter((x) => x !== c)))).length) ?? "dearer_than_shop";
  // Without the order's floor its ceilings would have had room: one piece is an add-on.
  const add_on = prices(a, from, to, (p) => hard(a, p, { floor: false }) && under(ALL)(p)).length > 0;
  for (const keep of [["under_free_delivery"], []] as SmartWeak[][]) {
    const fits = both(under(keep)), list = prices(a, from, to, fits);
    if (list.length) return answer({ weak, fits, ok: list, add_on });
  }
  return answer({ weak: null, fits: () => false, ok: [], add_on: false });
}
/** Is this price inside the product's corridor? */
export const allowed = (a: SmartInput, price: number): boolean => corridorOf(a).fits(price);
/** What the database checks on every read: under it the product is hidden until the price is back. */
export const safeNow = (a: SmartInput, price: number): boolean => a.cost_minor !== null && a.cost_minor > 0 && price >= (a.min_minor ?? 0) && (a.max_minor === null || price <= a.max_minor)
  && a.net(price) >= a.order_floor_minor && a.net(price) * 10000 >= ORDER_MIN_MARGIN_BPS * price && a.net_cautious(price) >= orderPart(price, a.fee_minor, a.free_from_minor);

/** Every price of the market's style from `from` to `to`; exact amounts only when the style has none that fits. */
function prices(a: SmartInput, from: number, to: number, fits: (price: number) => boolean): number[] {
  const out: number[] = [];
  for (let p = styleFrom(a.market, Math.max(1, from)); p <= to && out.length < 4000; p = styleAbove(a.market, p)) if (fits(p)) out.push(p);
  if (out.length) return out;
  const tick = TICK[a.market];
  for (let p = Math.ceil(from / tick) * tick; p <= to && out.length < 8000; p += tick) if (fits(p)) out.push(p);
  if (!out.length) for (const p of [from, to]) if (fits(p)) out.push(p);
  return out;
}

/** May a price go up to this one? What a shopper pays at the door is compared, delivery included. */
export const riseFits = (a: SmartInput, price: number): boolean => a.rise_cap_minor == null || doorOf(a, price) <= a.rise_cap_minor;
/** Tonight's price on the way to `target`: at most 5% (`most`), in the market's style where it has a price in reach. Never out of the corridor once inside it. */
export function nightStep(a: SmartInput, now: number, target: number, most = NIGHT_MOVE_BPS): number {
  const reach = Math.floor((now * most) / 10000), up = target > now;
  if (Math.abs(target - now) <= reach && (!up || riseFits(a, target))) return target;
  const edge = up ? Math.min(now + reach, target) : now - reach, inside = allowed(a, now), fits = (p: number) => p > 0 && (up ? p > now && p <= edge && riseFits(a, p) : p < now && p >= edge) && (!inside || allowed(a, p));
  for (let p: number | null = up ? styleBelow(a.market, edge + 1) : styleFrom(a.market, edge); p !== null && (up ? p > now : p < now); p = up ? styleBelow(a.market, p) : styleAbove(a.market, p)) if (fits(p)) return p;
  const tick = TICK[a.market];
  for (let p = up ? Math.floor(edge / tick) * tick : Math.ceil(edge / tick) * tick; up ? p > now : p < now; p += up ? -tick : tick) if (fits(p)) return p;
  return (!inside || allowed(a, edge)) && (!up || riseFits(a, edge)) ? edge : now;
}

export function smartPrice(a: SmartInput): SmartAnswer {
  const gone = (out: SmartOut): SmartAnswer => ({ role: "normal", corridor: null, out, target_minor: null, next_minor: null, rests: false, why: SMART_OUT[out] });
  const cost = a.cost_minor;
  if (cost === null || cost <= 0) return gone("no_cost");
  const now = a.now_minor, cheap = cost < a.cheap_cost_minor, { weak, ok, add_on } = corridorOf(a);
  if (!ok.length) {
    const from = Math.max(a.min_minor ?? 0, cost + 1), to = a.max_minor ?? from * 4, opens = (skip: Parameters<typeof hard>[2], end = to) => prices(a, from, end, (p) => hard(a, p, skip)).length > 0;
    return gone(opens({ free: false }) ? "free_delivery_share" : a.max_minor !== null && opens({ max: false }, a.max_minor * 4) ? "supplier_maximum" : "several_limits");
  }
  const low = ok[0]!, top = ok[ok.length - 1]!, exact = a.shop.basis === "exact", open = a.max_minor === null && (weak !== null || (!exact && !cheap && a.similar_cap_minor == null));
  const share = (p: number) => (a.net(p) * 10000) / p, door = (p: number) => doorOf(a, p);
  /** The least at the door; the same door: the dearer price, because it ships free. */
  const least = (list: readonly number[]) => list.reduce((x, y) => (door(y) < door(x) || (door(y) === door(x) && y > x) ? y : x));
  // The owner's standing limits on a RISE: 50% margin (70% when not featured), and 40% over the supplier's minimum without the same item at a shop.
  const wide = a.not_featured ? TOP_MARGIN_BPS.other : TOP_MARGIN_BPS.featured;
  const calm = ok.filter((p) => p === low || (share(p) <= wide && (exact || a.not_featured === true || !a.min_minor || p * 10000 <= a.min_minor * RAISE_LIMIT_BPS)));
  const start = now ?? Math.max(a.start_minor ?? 0, a.min_minor ?? 0, low);

  const role: SmartRole = add_on ? "add_on" : exact ? (weak === "dearer_than_shop" || share(top) < THIN_MARGIN_BPS ? "attract" : "normal") : a.shop.basis === "similar" ? "profit" : "normal";
  const corridor = { low_minor: low, high_minor: open ? null : top }, rests = now !== null && !safeNow(a, now), zone = now !== null && deadZone(now, a.fee_minor, a.free_from_minor);
  // A price the owner approved is the owner's: it stays as long as it is safe, outside the dead zone and, in Saudi Arabia, within reach of the similar stores.
  if (a.owner_price && now !== null && !rests && !zone && CEILINGS.dearer_than_similar(a, now)) return { role, corridor, weak: CEILINGS.dearer_than_shop(a, now) ? null : "dearer_than_shop", target_minor: now, next_minor: now, rests: false, why: "The owner approved this price." };

  let target: number, why: string;
  const last = (list: readonly number[]) => list[list.length - 1]!;
  if (weak) {
    target = least(ok); why = SMART_WEAK[weak] + " It is sold at its lowest allowed price and never featured.";
  } else if (a.shop.basis === "exact") {
    const shop = a.shop.door_minor, under = calm.filter((p) => door(p) * 10000 <= shop * UNDER_SHOP_BPS);
    target = under.length ? last(under) : least(ok); why = under.length ? "Just under the cheapest shop that sells the same item, delivery included." : "The lowest price allowed: the shops leave little room.";
  } else {
    // No price of the same item at a real shop is known: the price stays, inside its limits.
    if (zone) {
      const below = calm.filter((p) => p < now!), above = calm.filter((p) => p > now!), near = [...(below.length ? [last(below)] : []), ...(above.length ? [above[0]!] : [])];
      target = near.length ? least(near) : least(ok); why = "Just under the free-delivery amount it cost more at the door than a dearer product: moved to the price that is better for the shopper.";
    } else {
      target = now !== null && allowed(a, now) ? now : nearest(calm, start); why = now !== null && !CEILINGS.dearer_than_similar(a, now) ? "A similar store is cheaper: the price comes within reach of it." : "No shop sells the same item: the price stays inside its limits.";
    }
    // Slowly only, 5% a night: what other, merely similar items cost is too little to rest the first alignment's one big step on.
    if (role === "profit" && a.shop.basis === "similar" && !a.align) {
      const shop = a.shop.door_minor, room = calm.filter((p) => p > target && door(p) <= shop);
      if (room.length) { target = last(room); why = "Only similar items at the shops: it may earn more, and stays under what they cost."; }
    }
  }
  if (now === null) return { role, corridor, weak, target_minor: target, next_minor: target, rests: false, why };
  const inside = allowed(a, now);
  if (inside && Math.abs(target - now) * 10000 < STILL_RIGHT_BPS * now && !(exact && door(now) * 10000 > (a.shop as { door_minor: number }).door_minor * UNDER_SHOP_BPS && target < now)) return { role, corridor, weak, target_minor: now, next_minor: now, rests, why: "Still right." };
  const next = a.align && target <= now ? target : nightStep(a, now, target, a.align ? a.first_rise_bps ?? NIGHT_MOVE_BPS : NIGHT_MOVE_BPS);
  if (next === now && target > now && !riseFits(a, target)) return { role, corridor, weak: weak ?? (zone ? "under_free_delivery" : null), target_minor: now, next_minor: now, rests, why: "It would have to rise, but a similar store sells it for less: the price stays." };
  return { role, corridor, weak, target_minor: target, next_minor: next, rests, why };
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
