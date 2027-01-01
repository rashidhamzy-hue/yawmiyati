import { describe, expect, it } from "vitest";
import { MARKETS, orderRate, usdToMinor, type Market, type MarketFacts } from "../../supabase/functions/_shared/brain/markets.ts";
import { decidePrice, floorMinor, netPerDelivered, reprice, smartFor, smartInput, type CompetitorEvidence } from "../../supabase/functions/_shared/brain/economics.ts";
import { loadMarketStrict } from "../../supabase/functions/_shared/brain/taager-facts.ts";
import { proposeOffers, type OfferListing } from "../../supabase/functions/_shared/brain/offers.ts";
import { auditPrices, type AuditListing } from "../../supabase/functions/_shared/brain/price-audit.ts";
import { AD_MIN_PROFIT_USD } from "../../supabase/functions/_shared/pricing/ad-rule.ts";
import { closeTheGap } from "../../supabase/functions/_shared/pricing/cart-closer.ts";
import { DELIVERY_FEE, FREE_DELIVERY_FROM, PROFIT_LEVEL_USD } from "../../supabase/functions/_shared/pricing/offer-rules.ts";
import { allowed, deadZone, nightStep, oneChange, safeNow, savedRole, smartPrice } from "../../supabase/functions/_shared/pricing/smart.ts";

// Smart pricing (owner, 28 Dec 2026, docs/handoff/SMART-PRICING.md). Every figure here is made up; none is a real supplier figure.
const REPORT: Record<Market, number> = { sa: 3.75, ae: 3.6725, om: 0.3845, eg: 54, iq: 1515 }, CODES = Object.keys(REPORT) as Market[];
const on = (code: Market): MarketFacts => ({ ...MARKETS[code], smart: true, reportPerUsd: REPORT[code] });
const usd = (code: Market, v: number) => Math.round(v * MARKETS[code].perUsd * 10 ** MARKETS[code].minorDigits);
const shop = (price: number, match: "exact" | "similar" = "exact", delivery: number | null = 0): CompetitorEvidence => ({ retailer: "Shop", url: "https://shop.example/1", price_minor: price, delivery_minor: delivery, match, confidence: 0.95, credible: true });
type Made = { cost: number; min: number; max?: number | null; now?: number | null; shops?: CompetitorEvidence[]; not_featured?: boolean; owner_price?: boolean };
const args = (code: Market, p: Made) => ({ m: on(code), inputs: { cost_minor: p.cost, floor_minor: p.min, suggested_minor: null, max_minor: p.max ?? null }, competitors: p.shops ?? [], current_price_minor: p.now ?? null, not_featured: p.not_featured, owner_price: p.owner_price });
const ask = (code: Market, p: Made) => smartFor(args(code, p));
function rng(seed: number) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function random(code: Market, r: () => number): Made {
  const cost = usd(code, 1 + r() ** 2 * 70), min = cost + usd(code, r() * 8), now = Math.round(min * (0.85 + r() * 0.9));
  return { cost, min, now, max: r() < 0.3 ? Math.round(min * (1 + r())) : null, not_featured: r() < 0.3,
    shops: r() < 0.4 ? [shop(Math.round(min * (0.7 + r() * 1.2)), "exact", r() < 0.5 ? null : 0)] : r() < 0.3 ? [shop(Math.round(min * (0.8 + r() * 1.5)), "similar")] : [] };
}

describe("the corridor", () => {
  it("is at or above Taager's minimum, never loses, and keeps 12.5% and the order's floor after a delivery we pay", () => {
    for (const code of CODES) {
      const r = rng(11);
      for (let i = 0; i < 400; i++) {
        const p = random(code, r), a = args(code, p), s = ask(code, p);
        if (!s.corridor) { expect(s.target_minor).toBeNull(); expect(s.out).toBeTruthy(); continue; }
        const t = s.target_minor!, input = smartInput(a);
        const free = t >= FREE_DELIVERY_FROM[code] ? DELIVERY_FEE[code] : 0, net = netPerDelivered(t, { cost_minor: p.cost, floor_minor: p.min }, a.m, a.m.defaultDeliveryRateBps);
        expect(allowed(input, t)).toBe(true); expect(t).toBeGreaterThanOrEqual(p.min); expect(net * 8).toBeGreaterThanOrEqual(t); expect(net - free).toBeGreaterThanOrEqual(floorMinor(a.m));
        if (p.max) expect(t).toBeLessThanOrEqual(p.max);
        if (s.weak) continue; // a ceiling it cannot keep: sold at its lowest allowed price, never featured
        expect(deadZone(t, DELIVERY_FEE[code], FREE_DELIVERY_FROM[code])).toBe(false);
        if (p.cost < usd(code, 8)) expect(t).toBeLessThanOrEqual(2 * p.cost);
        const same = p.shops![0]; if (same?.match === "exact") expect(t + (free ? 0 : DELIVERY_FEE[code])).toBeLessThanOrEqual(1.15 * (same.price_minor + (same.delivery_minor ?? 0)));
      }
    }
  });
  it("ends 15% over the same item's stated price at a real shop: an unstated delivery is not counted", () => {
    const p = { cost: 3000, min: 3500, now: 9900 };
    expect(ask("sa", { ...p, shops: [shop(9000, "exact", 0)] }).corridor!.high_minor! + DELIVERY_FEE.sa).toBeLessThanOrEqual(10350);
    expect(ask("sa", { ...p, shops: [shop(9000, "exact", null)] }).corridor!.high_minor!).toBe(ask("sa", { ...p, shops: [shop(9000, "exact", 0)] }).corridor!.high_minor!);
    expect(ask("sa", { ...p, shops: [shop(9000, "exact", 2800)] }).corridor!.high_minor!).toBeGreaterThan(9000);
  });
  it("ends at double the cost under US$8, counted at the payout rate once it is proven, else at today's", () => {
    const code: Market = "eg", between = Math.round((8 * (MARKETS.eg.perUsd + 60)) / 2 * 100), made = { cost: between, min: between, now: between * 3 }; // under US$8 at 60, over it at 48
    expect(ask(code, made).corridor!.high_minor).toBeNull();
    const a = args(code, made); expect(smartFor({ ...a, m: { ...a.m, payoutPerUsd: 60 } }).corridor!.high_minor!).toBeLessThanOrEqual(2 * between);
    expect(ask(code, { cost: usd(code, 8) + 100, min: usd(code, 8) + 100, now: usd(code, 20) }).corridor!.high_minor).toBeNull();
  });
  it("closes only on a hard limit; a ceiling it cannot keep marks it instead: on sale, never featured", () => {
    expect(ask("sa", { cost: 0, min: 0, now: 9900 }).out).toBe("no_cost");
    expect(ask("sa", { cost: 9000, min: 10500, now: 12900, shops: [shop(9900)] })).toMatchObject({ weak: "dearer_than_shop" });
    expect(ask("sa", { cost: 1000, min: 2600, now: 2900 })).toMatchObject({ weak: "over_double_cost" });
    expect(ask("sa", { cost: 9000, min: 9500, max: 9900, now: 9900 }).out).toBe("supplier_maximum");
    expect(ask("sa", { cost: 21000, min: 24000, max: 25000, now: 24900 }).out).toBe("free_delivery_share");
  });
});

describe("the roles", () => {
  const role = (code: Market, p: Made) => ask(code, p).role;
  it("attract, normal, profit and add-on, each by its rule", () => {
    expect(role("sa", { cost: 10000, min: 11000, now: 14900, shops: [shop(12500, "exact", null)] })).toBe("attract"); // no room for an order's profit beside that shop: marked, never featured
    expect(role("sa", { cost: 10000, min: 11000, now: 14900, shops: [shop(12900, "exact", null)] })).toBe("add_on"); // room to keep its share, none for an order's profit alone
    expect(role("sa", { cost: 10000, min: 11000, now: 14900, shops: [shop(13900, "exact", null)] })).toBe("attract");
    expect(role("sa", { cost: 6000, min: 7000, now: 12900, shops: [shop(14900, "exact", null)] })).toBe("normal");
    expect(role("sa", { cost: 6000, min: 7000, now: 9900 })).toBe("normal");
    expect(role("sa", { cost: 6000, min: 7000, now: 9900, shops: [shop(14900, "similar")] })).toBe("profit");
    expect(role("sa", { cost: 1200, min: 1500, now: 1900 })).toBe("add_on");
  });
  it("an add-on cannot keep its ceilings and earn an order's profit alone: it is marked, and never enough to be advertised", () => {
    for (const code of CODES) {
      expect(PROFIT_LEVEL_USD.normal[code]).toBeLessThan(AD_MIN_PROFIT_USD[code]);
      const r = rng(5); let seen = 0;
      for (let i = 0; i < 600; i++) { const p = random(code, r), a = args(code, p), s = ask(code, p); if (s.role !== "add_on" || !s.corridor) continue; seen++;
        expect(s.weak).toBeTruthy(); expect(netPerDelivered(s.target_minor!, { cost_minor: p.cost, floor_minor: p.min }, a.m, a.m.defaultDeliveryRateBps)).toBeGreaterThanOrEqual(floorMinor(a.m)); }
      expect(seen).toBeGreaterThan(10);
    }
  });
  it("what merely similar items cost moves a price slowly, never in the first alignment's one big step (1 Jan 2027)", () => {
    const p = { cost: 6000, min: 8500, now: 9900, shops: [shop(14900, "similar")] }, night = smartFor({ ...args("sa", p), role_before: "profit" }), first = smartFor({ ...args("sa", p), align: true });
    expect(night.next_minor!).toBeGreaterThan(9900); expect(night.next_minor!).toBeLessThanOrEqual(9900 * 1.05); expect(first.next_minor).toBe(9900);
  });
  it("is read back from what was saved, and nothing else is", () => {
    expect(savedRole({ smart: { role: "profit" } })).toBe("profit"); expect(savedRole({ smart: { role: "best" } })).toBeNull(); expect(savedRole(null)).toBeNull();
  });
});

describe("a night", () => {
  it("moves a price by at most 5%, arrives, and never leaves the corridor once inside it", () => {
    for (const code of CODES) {
      const r = rng(23);
      for (let i = 0; i < 120; i++) {
        const p = random(code, r); let now = p.now!, inside = false, nights = 0;
        for (; nights < 60; nights++) {
          const a = args(code, { ...p, now }), s = smartFor(a), input = smartInput(a);
          if (!s.corridor) break;
          expect(Math.abs(s.next_minor! - now) * 20).toBeLessThanOrEqual(now);
          if (inside) expect(allowed(input, s.next_minor!)).toBe(true);
          inside ||= allowed(input, s.next_minor!);
          expect(s.rests).toBe(!safeNow(input, now));
          if (s.next_minor === now) { expect(allowed(input, now)).toBe(true); break; }
          now = s.next_minor!;
        }
        expect(nights).toBeLessThan(60);
      }
    }
  });
  it("walks to a far price in steps", () => {
    const input = smartInput(args("sa", { cost: 6000, min: 7000, now: 9900 }));
    expect(nightStep(input, 9900, 14900)).toBe(10350); expect(nightStep(input, 14900, 9900)).toBe(14200);
    expect(nightStep(input, 14900, 14500)).toBe(14500);
  });
  it("changes one thing: a price outside the corridor first, then the role, then the price, then the offers", () => {
    const x = { outside: false, role_before: "normal", role: "normal", price_moves: true } as const;
    expect(oneChange({ ...x, outside: true, role: "attract" })).toBe("price"); expect(oneChange({ ...x, role: "attract", offers_change: true })).toBe("role");
    expect(oneChange({ ...x, offers_change: true })).toBe("price"); expect(oneChange({ ...x, price_moves: false, offers_change: true })).toBe("offers");
    expect(oneChange({ ...x, role_before: null })).toBe("role"); expect(oneChange({ ...x, price_moves: false })).toBe("none");
  });
  it("the price waits when the role changes, and no offer is worked out for a product that changed", () => {
    const a = { ...args("sa", { cost: 6000, min: 7000, now: 12900, shops: [shop(11900, "exact", null)] }), current_price_minor: 12900 };
    expect(reprice(a).action).toBe("change"); // dearer than the shop: outside, so it moves at once
    expect(reprice({ ...a, role_before: null }).action).toBe("change");
    const inside = { ...a, competitors: [shop(16900, "exact", null)] };
    expect(reprice({ ...inside, role_before: "normal" }).action).toBe("change"); expect(reprice({ ...inside, role_before: null })).toMatchObject({ action: "keep" });
    const l: OfferListing = { listing_id: "a", slug: "a", title: "جوارب قطنية", category: "home", price_minor: 4900, cost_minor: 1500, floor_minor: 2500, rank: 1, tiers: [{ quantity: 2, price_minor: 4500, cost_minor: 2700 }] };
    expect(proposeOffers({ market: on("sa"), listings: [l] }).quantity.length).toBe(1);
    expect(proposeOffers({ market: on("sa"), listings: [l], changed: new Set(["a"]) }).quantity).toEqual([]);
  });
  it("leaves a price the owner approved alone while it is safe", () => {
    expect(ask("sa", { cost: 6000, min: 7000, now: 12900, shops: [shop(9900)], owner_price: true }).next_minor).toBe(12900);
    expect(ask("sa", { cost: 6000, min: 13500, now: 12900, owner_price: true }).next_minor).toBeGreaterThan(12900);
  });
});

describe("the brake on rises (owner, 1 Jan 2027)", () => {
  const rules = { real_above_bps: 1500, similar_above_bps: null, days: 30, first_rise_bps: 800, rise_above_similar_bps: 700 }; // invented: the store's own stand in the database
  it("the first alignment rises by the first step at most, falls the whole way, and never passes its target", () => {
    for (const code of CODES) { const r = rng(5); let up = 0, down = 0;
      for (let i = 0; i < 400; i++) {
        const p = random(code, r), a = args(code, p), s = smartFor({ ...a, m: { ...a.m, rules }, align: true }), now = p.now!; if (!s.corridor) continue;
        if (s.next_minor! > now) { up++; expect((s.next_minor! - now) * 10000).toBeLessThanOrEqual(now * 800); expect(s.next_minor!).toBeLessThanOrEqual(s.target_minor!); }
        else if (s.next_minor! < now) { down++; expect(s.next_minor).toBe(s.target_minor); }
      }
      expect(Math.min(up, down)).toBeGreaterThan(5);
    }
  });
  it("in every store no price rises above the cheapest similar store and its allowance, smart pricing on or off; a fall is never held", () => {
    for (const code of CODES) for (const smart of [true, false]) { const r = rng(9); let held = 0;
      for (let i = 0; i < 400; i++) {
        const p = random(code, r), a = args(code, p), now = p.now!, similar = Math.round(now * (0.8 + r() * 0.6)), m = { ...a.m, smart, rules }, x = reprice({ ...a, m, similar_door_minor: similar }), free = reprice({ ...a, m });
        const to = x.new_price_minor ?? now, door = (v: number) => v + (v >= FREE_DELIVERY_FROM[code] ? 0 : DELIVERY_FEE[code]);
        if (x.action === "change" && to > now) expect(door(to) * 10000).toBeLessThanOrEqual(similar * 10700);
        if (free.action === "change" && free.new_price_minor! > now && x.action === "keep") held++;
        if (free.action === "change" && free.new_price_minor! < now) expect(to).toBeLessThanOrEqual(now);
      }
      expect(held).toBeGreaterThan(smart ? 3 : 0);
    }
  });
});

describe("profit is judged per order", () => {
  it("no order of any products loses, whatever is in it, with tax on the whole profit", () => {
    for (const code of CODES) {
      const r = rng(41), m = on(code), pool: { price: number; left: number }[] = [];
      for (let i = 0; i < 500; i++) { const p = random(code, r), s = ask(code, p); if (s.corridor) pool.push({ price: s.target_minor!, left: smartInput(args(code, p)).net_cautious(s.target_minor!) }); }
      // The thinnest first: the orders most likely to lose, and every one of them just over the free-delivery amount.
      pool.sort((a, b) => a.left / a.price - b.left / b.price);
      for (let i = 0; i < 2000; i++) {
        let price = 0, left = 0; while (price < FREE_DELIVERY_FROM[code]) { const x = pool[Math.floor(r() ** 3 * pool.length)]!; price += x.price; left += x.left; }
        expect(left - DELIVERY_FEE[m.code]).toBeGreaterThanOrEqual(0);
      }
    }
  });
  it("an add-on may have Taager's quantity price when the whole order earns the floor, and never leads a pair", () => {
    const m = on("sa"), one = { cost: 1500, price: 2900 }, l: OfferListing = { listing_id: "a", slug: "a", title: "جوارب قطنية", category: "home", price_minor: one.price, cost_minor: one.cost, floor_minor: 1800, rank: 1, role: "add_on",
      tiers: [{ quantity: 2, price_minor: 3500, cost_minor: 2400 }, { quantity: 3, price_minor: 5000, cost_minor: 3300 }] };
    expect(netPerDelivered(one.price, { cost_minor: one.cost, floor_minor: 1800 }, m, 7500)).toBeLessThan(floorMinor(m));
    const q = proposeOffers({ market: m, listings: [l] }).quantity;
    expect(q.length).toBeGreaterThan(0); for (const x of q) expect(x.profit_minor).toBeGreaterThanOrEqual(floorMinor(m));
    expect(proposeOffers({ market: MARKETS.sa, listings: [l] }).quantity).toEqual([]); // the older rule, while the switch is off
    const grinder = (id: string, title: string, price: number, cost: number, more: Partial<OfferListing> = {}): OfferListing => ({ listing_id: id.repeat(10), slug: id, title, category: "kitchen", price_minor: price, cost_minor: cost, floor_minor: cost + 500, rank: 1, ...more });
    const pair = (role: OfferListing["role"]) => proposeOffers({ market: m, listings: [grinder("a", "ماكينة تحضير القهوة", 14900, 9000, { role }), grinder("b", "مطحنة قهوة", 7900, 4500, { role: "add_on", second_price_minor: 4500, second_cost_minor: 3500 })] }).bundles.length;
    expect(pair("normal")).toBe(1); expect(pair("add_on")).toBe(0);
  });
});

describe("dollars", () => {
  it("no floor moves until the payout rate is proven (owner, 30 Dec 2026)", () => {
    for (const code of CODES) expect(floorMinor(on(code))).toBe(floorMinor(MARKETS[code]));
    expect(floorMinor({ ...on("eg"), payoutPerUsd: 60 })).toBe(3 * 60 * 100);
    expect(floorMinor(MARKETS.eg)).toBe(3 * 48 * 100); expect(floorMinor({ ...MARKETS.eg, reportPerUsd: 54, payoutPerUsd: 60 })).toBe(3 * 48 * 100); // off: as before
    const { reportPerUsd: _none, ...unread } = on("iq"); expect(orderRate(unread)).toBe(MARKETS.iq.perUsd);
    expect(floorMinor(on("sa"), "flexible")).toBe(floorMinor(on("sa"))); // one level: the lower one is gone
    expect(usdToMinor(1, MARKETS.eg)).toBe(4800);
  });
});

describe("the switch", () => {
  const db = (switchRow: () => Promise<unknown[]>) => ({ select: async (table: string) => (table === "reporting_rates" ? [{ per_usd: 54 }] : table === "store_smart_pricing" ? switchRow() : []) }) as never;
  it("is off without a table, a row or a yes", async () => {
    for (const rows of [async () => [], async () => [{ enabled: false, payout_proven: true, payout_per_usd: 60 }], async () => { throw Error("db_GET_store_smart_pricing_404: {}"); }]) {
      const { m } = await loadMarketStrict(db(rows), "eg"); expect(m.smart).toBeUndefined(); expect(floorMinor(m)).toBe(14400);
    }
  });
  it("is on with its rate, and a switch that cannot be read stops the night instead of using the older rules", async () => {
    const { m } = await loadMarketStrict(db(async () => [{ enabled: true, payout_proven: false, payout_per_usd: 60 }]), "eg"); expect(m.smart).toBe(true); expect(floorMinor(m)).toBe(14400);
    expect(floorMinor((await loadMarketStrict(db(async () => [{ enabled: true, payout_proven: true, payout_per_usd: 60 }]), "eg")).m)).toBe(18000);
    await expect(loadMarketStrict(db(async () => { throw Error("db_GET_store_smart_pricing_503: "); }), "eg")).rejects.toThrow("market_facts_unreadable");
  });
  it("off, a decision carries nothing of the new rules", () => {
    const a = { ...args("sa", { cost: 6000, min: 7000, now: 9900 }), m: MARKETS.sa, current_price_minor: 9900 };
    expect(decidePrice(a).smart).toBeUndefined(); expect(reprice(a).decision.smart).toBeUndefined();
    expect(decidePrice({ ...a, m: on("sa") }).smart?.role).toBe("normal");
  });
});

describe("the price audit with the switch on", () => {
  const L = (p: Made): AuditListing => ({ listing_id: "x", sku: "X", slug: "x", title: "منتج", category: "home", price_minor: p.now!, cost_minor: p.cost, floor_minor: p.min, max_minor: p.max ?? null, tiers: [], is_bundle: false, band_exception: false, price_since: null, synced_at: null });
  const flags = (p: Made, m = on("sa")) => auditPrices({ listings: [L(p)], offers: [], daily_offers: [], evidence: (p.shops ?? []).map((s) => ({ ...s, sku: "X", seen_at: "2026-12-27T00:00:00Z" })), delivery_rate_bps: null }, m, Date.parse("2026-12-28T00:00:00Z")).rows[0]!.flags;
  it("an add-on at its price and a price on its way are right; a price under the order's floor and one out of its limits are flagged", () => {
    const addOn = { cost: 1500, min: 1800 }; expect(flags({ ...addOn, now: ask("sa", { ...addOn, now: 2900 }).target_minor! })).toEqual([]); expect(flags({ ...addOn, now: 2900 })).toEqual(["profit_under_floor"]); expect(flags({ cost: 1500, min: 1800, now: 2900 }, MARKETS.sa)).toContain("profit_under_floor");
    expect(flags({ cost: 6000, min: 7000, now: 14900, shops: [shop(12900, "exact", null)] })).toEqual([]);
    expect(flags({ cost: 9000, min: 9500, max: 9900, now: 9900 })).toContain("rule_wants_another_price");
    expect(flags({ cost: 9000, min: 10500, now: 12900, shops: [shop(9900)] })).toEqual([]); // dearer than a shop at its lowest allowed price: marked, not a fault
  });
});

describe("the cart suggestion that closes the gap", () => {
  const cart = [{ price_minor: 15000, profit_minor: 4000 }], base = { cart, free_from_minor: 23900, fee_minor: 2800 };
  it("is the one that leaves the most for the whole order", () => {
    const got = closeTheGap({ ...base, candidates: [{ id: "near", price_minor: 8900, profit_minor: 1500 }, { id: "best", price_minor: 9900, profit_minor: 3900 }, { id: "short", price_minor: 5000, profit_minor: 4900 }, { id: "loses", price_minor: 9000, profit_minor: -1300 }] });
    expect(got.map((x) => x.id)).toEqual(["best", "near"]); expect(got[0]!.order_profit_minor).toBe(4000 + 3900 - 2800);
  });
  it("is nothing for an empty cart, a cart that ships free already, or a store without an amount", () => {
    const candidates = [{ id: "a", price_minor: 9900, profit_minor: 3000 }];
    expect(closeTheGap({ ...base, cart: [], candidates })).toEqual([]); expect(closeTheGap({ ...base, cart: [{ price_minor: 23900, profit_minor: 4000 }], candidates })).toEqual([]); expect(closeTheGap({ ...base, free_from_minor: null, candidates })).toEqual([]);
  });
  it("gives the same answer whatever the order of the list, cheaper to pay on a tie", () => {
    const c = [{ id: "b", price_minor: 9900, profit_minor: 3000 }, { id: "a", price_minor: 9900, profit_minor: 3000 }, { id: "c", price_minor: 9000, profit_minor: 3000 }];
    expect(closeTheGap({ ...base, candidates: c }).map((x) => x.id)).toEqual(["c", "a", "b"]); expect(closeTheGap({ ...base, candidates: [...c].reverse() }).map((x) => x.id)).toEqual(["c", "a", "b"]);
  });
});
it("the pure rule alone gives the same answer as through the pricing code", () => { const a = args("ae", { cost: 5000, min: 6000, now: 9900 }); expect(smartPrice(smartInput(a))).toEqual(smartFor(a)); });
