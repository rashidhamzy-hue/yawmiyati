import { describe, expect, it } from "vitest";
import { MARKETS } from "../../supabase/functions/_shared/brain/markets";
import { normalizeTaager } from "../../supabase/functions/_shared/brain/taager-normalize";
import { productRow, stockOf } from "../../supabase/functions/_shared/owner/products.ts";
import { productHead } from "@/lib/seo/route-head";
import { fact, NOW } from "./helpers/owner-pages-data";

// A Taager bundle has no stock count of its own (owner, 28 Dec 2026): its band is always "not_available" and its number 0. Made-up figures.
// The rule itself lives in the database: docs/taager-bundle-stock-test.sql.
const row = (over: Record<string, unknown> = {}, merchant: Record<string, unknown> = { orderable: true, preorderable: false }) => ({ market: "ae", sku: "B1", product_id: 1, variant_id: 0, item_type: "bundle", name: "طقم", alternatives: null,
  listing: { financials: { price: 90, originalPrice: 60, profit: 30 }, stockAvailability: { stockBucket: "not_available", remainingQuantity: 0 } },
  detail: { name: "طقم", active: true, variant: { sku: "B1", images: ["https://media.taager.com/b.jpg"], description: "وصف", financials: { price: 90, originalPrice: 60, profit: 30 }, availability: "available", merchantInfo: merchant, bundleItems: [{ sku: "P1", quantity: 2 }] } }, ...over });
const read = (r: ReturnType<typeof row>) => normalizeTaager("ae", MARKETS.ae, r as never, NOW);

describe("a bundle's stock", () => {
  it("the brain never reads the bundle's own band, and follows the database's answer", () => {
    expect(read(row()).stock_status).toBe("instock");
    expect(JSON.stringify(read(row()))).not.toContain("not_available");
    expect(read(row({ orderable: false })).stock_status).not.toBe("instock");
  });
  it("preorderable never means in stock", () => expect(read(row({}, { orderable: false, preorderable: true })).stock_status).not.toBe("instock"));
  it("the owner's page never calls an unknown amount None, and never gives it a number", () => {
    const b = { gone: false, orderable: true, bundle: true } as Parameters<typeof stockOf>[0];
    expect(stockOf({ ...b, pieces: 7 })).toBe("About 7");
    expect(stockOf({ ...b, pieces_unknown: true, pieces: 7 })).toBe("Pieces unknown");
    expect(stockOf(b)).toBe("Quantity unknown");
    expect(stockOf({ ...b, orderable: false })).toBe("None");
  });
  it("a bundle with a piece we do not have on file is sold but never advertised", () => {
    const f = fact("sa", 1, { price: 45, cost: 12, min: 20, shop: 50 });
    expect(productRow("sa", f, null, { now: NOW }).ad_ok).toBe(true);
    expect(productRow("sa", { ...f, bundle: true, pieces_unknown: true }, null, { now: NOW })).toMatchObject({ ad_ok: false, ad_reasons: ["pieces_unknown"], stock: "Pieces unknown", shown: true });
  });
});

describe("structured data on a day with a lower price", () => {
  it("says the price the page and the lists say, and the normal one when there is none", () => {
    const detail = { listing_id: "L1", slug: "blender", title: "خلاط", description: "وصف", price_minor: "9900", currency: "SAR" };
    const page = (sale: unknown) => ({ seo: {}, images: [], videos: [], faq: [], category: "kitchen", sale, title: "خلاط", description: "وصف", lead: "", bullets: [], benefits: [], specs: [], in_box: [], how_to_use: [], care: [], contents: [], sections: [] });
    const price = (sale: unknown) => JSON.stringify(productHead("sa", { ...detail, page: page(sale), free_from: null } as never).scripts).match(/\\"price\\":\\"?([\d.]+)/)?.[1];
    expect(Number(price({ price_minor: 7900, ends_at: "2099-01-01T00:00:00Z" }))).toBe(79);
    expect(Number(price(null))).toBe(99);
  });
});
