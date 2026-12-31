import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { MARKETS } from "../../supabase/functions/_shared/brain/markets";
import { cutRange, dayCost, proposeDailyOffers, type DailyFacts, type DailyListing } from "../../supabase/functions/_shared/brain/daily-offers";
import { rankDeals, type DealInput } from "../../supabase/functions/_shared/brain/deal-list";
import { syncWords } from "../../supabase/functions/_shared/owner/in-sync";
import { dayMessage, stockMessage, syncMessage, todoLines, type Todo } from "../../supabase/functions/_shared/channel/messages";
import { prepareCategories, preparePlaces, prepareSections } from "../lib/store/taager-pages";
import { parseTaagerFile, syncNotNeeded } from "../lib/store/taager-import";

// Taager's changes and deals (owner, 27 Dec 2026). The whole way through the database is scripts/taager-deals-sim.ts.
const sa = MARKETS.sa, now = Date.parse("2026-12-27T09:00:00Z");
const facts: DailyFacts = { vat_added_profit_bps: 1500, margin_floor_minor: 1875, undelivered_cost_minor: 0 };
const D = (id: string, more: Partial<DealInput> = {}): DealInput => ({ listing_id: id, title: id, category: "home", price_minor: 15900, cost_minor: 8000, floor_minor: 11000, price_since: "2026-11-01T00:00:00Z", door_minor: 18700, market_door_minor: null, video: false, stock_per_day: 0, stock_low: 200, confirmation: null, delivery: null, sale: null, better_tiers: false, changes: [], lists: {}, ...more });

describe("the deal list", () => {
  it("puts a Taager sale first and gives reasons for every place", () => {
    const out = rankDeals([D("plain"), D("sale", { sale: { price_minor: 9000, cost_minor: 6000 } }), D("video", { video: true, lists: { best_seller: 1 } })], sa, facts, now);
    expect(out.map((d) => d.listing_id)).toEqual(["sale", "video", "plain"]);
    expect(out[0]!.reasons[0]).toBe("on sale at Taager");
    expect(out.every((d) => d.reasons.length > 0)).toBe(true);
  });
  it("puts Taager's limited time offers and quantity discounts before everything else", () => {
    const out = rankDeals([D("star", { video: true, stock_per_day: 5, confirmation: 0.9, delivery: 0.9, lists: { best_seller: 1 } }), D("timed", { lists: { "list:offers": 4 } }), D("several", { better_tiers: true, lists: { "list:discount-on-quantities": 2 } }), D("dearer", { lists: { "list:discount-on-quantities": 1 } })], sa, facts, now);
    expect(new Set(out.slice(0, 2).map((d) => d.listing_id))).toEqual(new Set(["timed", "several"]));
    expect(out[2]!.listing_id).toBe("star");
    expect(out.find((d) => d.listing_id === "timed")!.reasons).toContain("in Taager's limited time offers");
    // In the list, but several pieces do not cost less each: no reason and no better place.
    expect(out[3]!.listing_id).toBe("dearer"); expect(out[3]!.reasons.join()).not.toContain("several");
    expect(out.every((d) => !("first" in d))).toBe(true);
  });
  it("hears of Taager's special categories, known by name", () => {
    const why = (special: string[], more: Partial<DealInput> = {}) => rankDeals([D("x", { special, ...more })], sa, facts, now)[0]!.reasons.join();
    expect(why(["friday"])).toContain("White Friday category"); expect(why(["offers"])).toContain("offers category"); expect(why(["seasonal"])).toContain("seasonal");
    // Gomla helps only where several pieces really cost less each.
    expect(why(["gomla"])).not.toContain("Gomla"); expect(why(["gomla"], { better_tiers: true })).toContain("Gomla");
  });
  it("never lists what is over 1.30x the market or earns under the floor", () => {
    expect(rankDeals([D("dear", { market_door_minor: 14000 }), D("thin", { cost_minor: 14500 })], sa, facts, now)).toEqual([]);
  });
  it("counts Taager's rates when it shows them and stays neutral when it does not", () => {
    const score = (c: number | null, d: number | null) => rankDeals([D("x", { confirmation: c, delivery: d })], sa, facts, now)[0]!.score;
    expect(score(0.8, 0.9)).toBeGreaterThan(score(null, null));
    expect(score(null, null)).toBeGreaterThan(score(0.2, 0.3));
  });
});

describe("Taager's sale in the daily offers", () => {
  const target = { day: "2026-12-28", starts_at: "2026-12-27T21:00:00Z", ends_at: "2026-12-28T21:00:00Z" };
  const L = (slug: string, more: Partial<DailyListing> = {}): DailyListing => ({ listing_id: slug, slug, title: "منتج " + slug, category: "home", price_minor: 19900, cost_minor: 10000, floor_minor: 14000, price_since: "2026-11-01T00:00:00Z", ...more });
  const sale = { price_minor: 11000, cost_minor: 7000, lasts: true };
  it("earns at the full cost until the owner's switch is on, then passes on half of the saving", () => {
    expect(dayCost(L("a", { sale }), facts)).toEqual({ cost: 10000, floor: 14000 });
    expect(dayCost(L("a", { sale }), { ...facts, proven: true })).toEqual({ cost: 8500, floor: 11000 });
    expect(dayCost(L("a", { sale: { ...sale, lasts: false } }), { ...facts, proven: true })).toEqual({ cost: 10000, floor: 14000 });
    expect(cutRange(L("a", { sale }), sa, facts)!).toBeGreaterThanOrEqual(14000);
  });
  it("marks the offer, so that the database ends it with the sale", () => {
    const [o] = proposeDailyOffers({ today: "2026-12-27", target, facts: { ...facts, proven: true }, listings: [L("a", { sale })] }, sa);
    expect(o!.meta.taager_sale).toBe(true);
    // Without a Taager sale there is no cut (owner, 28 Dec 2026).
    expect(proposeDailyOffers({ today: "2026-12-27", target, facts: { ...facts, proven: true }, listings: [L("a")] }, sa)).toEqual([]);
  });
  it("takes only listed products once there is a list", () => {
    const listings = [L("in", { sale, deal_score: 40, title: "مصباح مكتب" }), L("out", { sale, title: "غلاية ماء", deal_score: null, category: "kitchen" })];
    expect(proposeDailyOffers({ today: "2026-12-27", target, facts: { ...facts, proven: true }, deals: true, listings }, sa).map((o) => o.listing_id)).toEqual(["in"]);
    expect(proposeDailyOffers({ today: "2026-12-27", target, facts: { ...facts, proven: true }, listings }, sa)).toHaveLength(2);
  });
});

describe("what the sync button brings", () => {
  it("keeps other lists and places, and nothing private", () => {
    expect(prepareSections({ sections: { sa: { "list:weekend-offers": { skus: ["SA1"] }, "list:Bad Name": { skus: ["SA2"] } } } })[0]!.sections).toEqual({ "list:weekend-offers": { skus: ["SA1"], read_at: null } });
    const place = (path: string, kind = "offers") => ({ path, kind, name: "x", products: 1 });
    const got = preparePlaces({ places: { sa: [place("/sa/عروض"), place("/sa/login"), place("/sa/a?token=1"), place("/sa/x/" + "a".repeat(40)), place("/sa/b", "odd")] } });
    expect(got).toEqual([{ market: "sa", places: [place("/sa/عروض")] }]);
    expect(preparePlaces({ countries: [] })).toEqual([]);
  });
  it("keeps how a fixed list was read, and the price of several pieces apart from the price of one", () => {
    const [got] = prepareSections({ sections: { eg: { "list:discount-on-quantities": { state: "read", pages: 3, complete: true, read_at: "2026-12-28T08:00:00Z", skus: ["E1", "E2"], prices: { E1: { one: 180, sale: null, second: null, tiers: [[2, 180], [1, 5], ["x", 1]] }, OTHER: { one: 1 }, E2: { one: -4 } } }, "list:offers": { state: "missing", skus: [] }, featured: { state: "read", skus: [] } } } });
    expect(got!.sections["list:discount-on-quantities"]).toEqual({ skus: ["E1", "E2"], read_at: "2026-12-28T08:00:00Z", state: "read", pages: 3, complete: true, prices: { E1: { one: 180, sale: null, second: null, tiers: [[2, 180]] }, E2: { one: null, sale: null, second: null, tiers: [] } } });
    expect(got!.sections["list:offers"]).toMatchObject({ skus: [], state: "missing" });
    expect(got!.sections.featured!.state).toBe("failed");
  });
  it("treats a repeated or older file as nothing to do", () => {
    expect(syncNotNeeded(Error("Import failed: already_imported"))).toBe("already_imported");
    expect(syncNotNeeded(Error("Import failed: older_than_last_sync"))).toBe("older_than_last_sync");
    expect(syncNotNeeded(Error("Access denied: sign in again."))).toBeNull();
  });
  it("reads the categories of a v11 file, and keeps \"not sure\" and the reason a list stopped", () => {
    const at = "2026-12-28T10:00:00Z", file = { source: "taager-merchant-sync", version: 11, created_at: at, mode: "quick",
      countries: [{ market: "sa", country: "SAU", mode: "quick", complete: true, finished_at: at, listing: [{ sku: "SAAA1", productId: 7, financials: { price: 1 } }], details: { 7: { productId: 7, variants: [{ sku: "SAAA1" }] } }, detail_at: { 7: "2026-12-27T22:00:00.000Z" }, summary: { ok: true }, diff: { main_listing: 1, unexplained: [] } }],
      sections: { sa: { best_seller: { state: "unsure", skus: [], seen: 1, last_time: 25, stop: { reason: "empty page", status: 200, page: 2 } } } }, fields: { sa: { detail: { "a.b": { n: 2 } } } },
      categories: { sa: { found: 3, complete: true, list: [{ id: 74, name: "Leisure bundles", parent: 13, state: "read", complete: true, pages: 1, skus: ["SAAA1", "SAAA1", "bad sku"], stop: { reason: "empty page", status: 200 } }, { id: 74, state: "read" }, { id: -1, state: "read" }, { id: 5, state: "odd" }] } } };
    const [c] = prepareCategories(file);
    expect(c!.read.list).toEqual([{ id: 74, name: "Leisure bundles", parent: 13, state: "read", complete: true, pages: 1, read_at: null, stop: { reason: "empty page", status: 200 }, skus: ["SAAA1"] }]);
    expect(c!.read.summary).toMatchObject({ ok: true, diff: { main_listing: 1 } }); expect(c!.read.fields).toEqual({ detail: { "a.b": { n: 2 } } });
    expect(prepareSections(file)[0]!.sections.best_seller).toMatchObject({ state: "unsure", skus: [], stop: { reason: "empty page", status: 200, page: 2 } });
    expect(parseTaagerFile(file)[0]!.rows[0]!.detail_at).toBe("2026-12-27T22:00:00.000Z");
    expect(prepareCategories({ source: "x", countries: [] })).toEqual([]);
    expect(() => parseTaagerFile({ ...file, mode: "test" })).toThrow(/test file/);
  });
  it("the ready-to-paste bookmark is the current source", () => {
    const built = execFileSync("node", ["tools/taager/build-bookmarklets.mjs"], { encoding: "utf8" }).split("\n");
    expect(readFileSync("tools/taager/sync.bookmarklet.txt", "utf8")).toBe(built[built.findIndex((l) => l.startsWith("--- sync.js")) + 1]);
    expect(readFileSync("tools/taager/add-all.bookmarklet.txt", "utf8")).toBe(built[built.findIndex((l) => l.startsWith("--- add-all.js")) + 1]);
  });
});

describe("the message after a sync", () => {
  it("says so when nothing changed, and asks nothing", () => {
    const t = syncMessage({ stores: [{ store: "sa", all: {}, ours: {}, hidden: {} }], deals: [] }).text;
    expect(t).toContain("Nothing changed at Taager.");
    expect(t).not.toContain("?");
  });
  it("tells in one line what differs from Taager's lists, and that a country has no such page", () => {
    const t = syncMessage({ stores: [{ store: "sa", lists: { state: { "list:offers": "read" }, diff: { "offers:no_sale_here": 3, "quantity:other_price": 1 } } }, { store: "om", lists: { state: { "list:offers": "missing" }, diff: { "offers:no_sale_here": 1 } } }], deals: [] }).text;
    expect(t).toContain("<b>Taager's lists</b>: 4 in its offers without a sale price here, 1 with another price than ours.");
    expect(t).toContain("No such page at Taager: offers in Oman.");
    expect(syncMessage({ stores: [{ store: "sa", lists: { state: { "list:offers": "read" }, diff: {} } }], deals: [] }).text).not.toContain("lists");
  });
  it("names a store whose work did not finish", () => {
    expect(syncMessage({ stores: [{ store: "eg", failed: true }], deals: [] }).text).toContain("did not finish in Egypt");
    // The five stores against Taager: said once, never claimed for a store nobody checked.
    const all = ["sa", "ae", "om", "eg", "iq"].map((store) => ({ store, at: "2026-12-28T10:00:00Z", ok: true, open: true, shown: 5, why: {} as Record<string, number>, resting: {} }));
    expect(syncMessage({ stores: [{ store: "eg" }], deals: [], in_sync: all }).text).toContain("<b>All in sync with Taager</b>");
    const one = syncMessage({ stores: [{ store: "eg" }], deals: [], in_sync: all.map((c) => (c.store === "iq" ? { ...c, ok: false, why: { old_price: 2 } } : c)) }).text;
    expect(one).toContain("<b>Not in sync with Taager</b>\nIraq: 2 products shown at an old price.\nTell Claude."); expect(one).not.toContain("All in sync");
    const part = syncMessage({ stores: [{ store: "sa" }], deals: [], in_sync: all.map((c) => (c.store === "sa" ? { ...c, ok: false, why: { not_stored: 1 }, parts: ["list:discount-on-quantities"] } : c)) }).text;
    expect(part.split("\n").filter((l) => /not stored/.test(l))).toEqual([expect.stringContaining("Saudi Arabia: 1 part of the last sync was not stored (quantity discounts).")]);
    expect(syncWords(all.slice(0, 4))).toMatchObject({ ok: false, head: "Not checked yet", lines: ["Not checked yet: Iraq."] });
    expect(syncWords(all.map((c) => ({ ...c, ok: false, why: { part: 1 } }))).claude).toBe(false);
    expect(syncWords(all.map((c) => ({ ...c, ok: false, why: { part: 1 } }))).lines).toEqual(["Each of the 5 stores: only part of the last sync arrived; run the sync again."]);
  });
  it("reminds in the morning after a day without a sync, and not before", () => {
    const todo = (hours_since: number | null): Todo => ({ held: 0, messages: 0, moves: 0, problems: [], add: [], sync: ["sa", "ae", "om", "eg", "iq"].map((store) => ({ store, hours_left: 40, hours_since })) });
    expect(todoLines(todo(25))).toEqual(["Run the Taager sync. None has arrived in the last 24 hours."]);
    expect(todoLines(todo(20))).toEqual([]);
    // While the owner's pause runs (docs/handoff/CATALOGUE-PAUSE.md) the database names no store here: one calm line stands instead.
    const day = { day: "2027-01-02", stores: [] } as unknown as Parameters<typeof dayMessage>[0], rest: Todo = { ...todo(null), sync: [] };
    const calm = dayMessage(day, {}, "Yesterday", { ...rest, catalogue_paused: true }).text;
    expect(calm.split("\n").filter((l) => l === "Catalogue work is paused.")).toHaveLength(1); expect(calm).not.toMatch(/sync/i);
    expect(dayMessage(day, {}, "Yesterday", rest).text).not.toContain("paused");
    expect(stockMessage([{ store: "sa", last_sync: "2026-12-01T00:00:00Z", max_hours: null, shown: 5, out: 0, gone: 0, old: 0 }], Date.parse("2027-01-02")).text).toContain("Catalogue work is paused.");
  });
});
