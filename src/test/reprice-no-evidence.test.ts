import { describe, expect, it } from "vitest";
import { MARKETS } from "../../supabase/functions/_shared/brain/markets.ts";
import { MARGIN_BAND, floorMinor, marginBps, nearestInBand, netPerDelivered, pricePoints, reprice } from "../../supabase/functions/_shared/brain/economics.ts";

// Session 13b: two Egypt products published without a shop price sat above the 50% ceiling every night, because the
// nightly re-price skipped every product without shop evidence. A price that breaks the band now moves by itself.
describe("re-price without a shop price", () => {
  const m = MARKETS.eg, rate = m.defaultDeliveryRateBps;
  const cost = 20000, min = 30000, inputs = { cost_minor: cost, floor_minor: min as number | null, suggested_minor: null };
  const bpsAt = (p: number) => marginBps(netPerDelivered(p, { cost_minor: cost, floor_minor: min }, m, rate, false), p);
  const points = pricePoints(cost + 1, cost * 8, m);
  const above = points.find((p) => p >= min && bpsAt(p) > MARGIN_BAND.maxBps)!;
  it("moves a price above the 50% ceiling to the nearest price inside the band", () => {
    expect(above).toBeGreaterThan(0);
    const r = reprice({ inputs, competitors: [], m, deliveryRateBps: rate, current_price_minor: above, current_delivery_included: false });
    expect(r.action).toBe("change");
    expect(r.forced).toBe(true);
    expect(r.new_price_minor!).toBeLessThan(above);
    expect(bpsAt(r.new_price_minor!)).toBeLessThanOrEqual(MARGIN_BAND.maxBps);
    expect(netPerDelivered(r.new_price_minor!, { cost_minor: cost, floor_minor: min }, m, rate, false)).toBeGreaterThanOrEqual(floorMinor(m));
    // the nearest one: no price point between it and the old price is inside the band
    expect(points.filter((p) => p > r.new_price_minor! && p < above && bpsAt(p) <= MARGIN_BAND.maxBps)).toEqual([]);
    expect(r.new_price_minor).toBe(nearestInBand({ cost_minor: cost, floor_minor: min, current_price_minor: above, delivery_included: false, m, deliveryRateBps: rate }));
    expect(r.decision.state === "priced" && r.decision.price_minor).toBe(r.new_price_minor);
  });
  it("then leaves the new price alone: no forced change for a price inside the band", () => {
    const first = reprice({ inputs, competitors: [], m, deliveryRateBps: rate, current_price_minor: above, current_delivery_included: false });
    const again = reprice({ inputs, competitors: [], m, deliveryRateBps: rate, current_price_minor: first.new_price_minor!, current_delivery_included: false });
    expect(again.forced).toBeUndefined();
  });
  it("never steps under Taager's minimum", () => {
    const high = points.filter((p) => bpsAt(p) <= MARGIN_BAND.maxBps).at(-1)!;
    const near = nearestInBand({ cost_minor: cost, floor_minor: high, current_price_minor: above, delivery_included: false, m, deliveryRateBps: rate });
    expect(near).toBe(high);
    expect(nearestInBand({ cost_minor: cost, floor_minor: above, current_price_minor: above, delivery_included: false, m, deliveryRateBps: rate })).toBeNull();
  });
});
