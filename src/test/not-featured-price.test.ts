import { describe, expect, it } from "vitest";
import { MARKETS } from "../../supabase/functions/_shared/brain/markets.ts";
import { floorMinor, lowestEarning, marginBps, netPerDelivered, pricePoints, reprice, type CompetitorEvidence } from "../../supabase/functions/_shared/brain/economics.ts";
import { auditPrices, type AuditListing } from "../../supabase/functions/_shared/brain/price-audit.ts";

// Owner, 25 Dec 2026, rules 7 and 8: a product that is not featured is sold at the lowest price that earns the floor.
// Invented figures (never a real supplier cost).
describe("the price of a product that is not featured", () => {
  const m = MARKETS.eg, rate = m.defaultDeliveryRateBps, cost = 50000, min = 50000;
  const net = (p: number) => netPerDelivered(p, { cost_minor: cost, floor_minor: min }, m, rate, false);
  const low = lowestEarning({ cost_minor: cost, floor_minor: min, m })!;
  const cheaper: CompetitorEvidence[] = [{ retailer: "Shop", url: "https://shop.example/1", price_minor: 52000, delivery_minor: 0, match: "exact", confidence: 0.95, credible: true } as CompetitorEvidence];
  const at = (price: number, over: object = {}, not_featured = true) =>
    reprice({ inputs: { cost_minor: cost, floor_minor: min, suggested_minor: null, max_minor: null }, competitors: cheaper, m, deliveryRateBps: rate, current_price_minor: price, not_featured, ...over });

  it("is the lowest price point that earns the floor, and never above Taager's maximum", () => {
    expect(net(low)).toBeGreaterThanOrEqual(floorMinor(m));
    expect(marginBps(net(low), low)).toBeGreaterThanOrEqual(500);
    for (const p of pricePoints(min, low - 1, m)) expect(net(p) < floorMinor(m) || marginBps(net(p), p) < 500).toBe(true);
    expect(lowestEarning({ cost_minor: cost, floor_minor: min, max_minor: low, m })).toBe(low);
    expect(lowestEarning({ cost_minor: cost, floor_minor: min, max_minor: min + 1000, m })).toBeNull();
  });
  it("stays where it is although a shop is cheaper", () => expect(at(low).action).toBe("keep"));
  it("rises to the lowest earning price when Taager's cost rises, and is hidden when the maximum cannot earn the floor", () => {
    const r = at(min + 500);
    expect(r.action).toBe("change"); expect(r.forced).toBe(true); expect(r.new_price_minor).toBe(low); expect(r.decision.price_minor).toBe(low);
    expect(at(min + 500, { inputs: { cost_minor: cost, floor_minor: min, suggested_minor: null, max_minor: min + 1000 } }).action).toBe("pause");
  });
  it("comes down when it is above a new Taager maximum", () => {
    const r = at(low * 2, { inputs: { cost_minor: cost, floor_minor: min, suggested_minor: null, max_minor: low } });
    expect(r.action).toBe("change"); expect(r.new_price_minor).toBe(low);
  });
  it("shows no flag in the price audit, while the floor still counts", () => {
    const L = (price: number): AuditListing => ({ listing_id: "x", sku: "X", slug: "x", title: "منتج", category: "home", price_minor: price, cost_minor: cost, floor_minor: min, max_minor: null, tiers: [], is_bundle: false,
      delivery_included: false, priced_with_delivery: false, band_exception: false, price_since: null, synced_at: null, not_featured: true });
    const run = (price: number) => auditPrices({ listings: [L(price)], offers: [], daily_offers: [], delivery_rate_bps: null,
      evidence: [{ sku: "X", retailer: "Shop", url: "https://shop.example/1", price_minor: 52000, delivery_minor: 0, match: "exact", confidence: 0.95, credible: true, source: "research", seen_at: "2026-12-24T00:00:00Z" }] }, m, Date.parse("2026-12-25T00:00:00Z")).rows[0]!.flags;
    expect(run(low)).toEqual([]);
    expect(run(min + 500)).toContain("profit_under_floor");
  });
});
