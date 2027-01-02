// What the stores cost (Money, session M8): credit and own money apart, nothing guessed; and what is left for us on the Products page. Made-up figures.
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { adMoney, OwnerCosts } from "@/components/owner/OwnerCosts";
import { leftForUs } from "@/components/owner/OwnerProducts";
import type { AdsSettings, OwnerPages, StockStore } from "@/lib/store/owner-pages-client";

afterEach(cleanup);
const settings = { live: true, platforms: [{ channel: "snapchat", money: "credit", credit_left: 300, credit_ends: "2027-02-01", credit_over: false }, { channel: "meta", money: "own" }, { channel: "tiktok", money: "own" }],
  used: { snapchat: { day: 5, month: 40 }, meta: { day: 3, month: 12.5 }, total: { day: 8, month: 52.5 } } } as unknown as AdsSettings;
const show = (pages: object, home: () => Promise<unknown>) => render(<OwnerCosts brain={{ home } as never} pages={{ adsSettings: async () => settings, problems: async () => ({ open: [], problems: [], usage: [] }), ...pages } as unknown as OwnerPages} />);

describe("what the stores cost", () => {
  it("keeps the free credit and the owner's money apart", () => { expect(adMoney(settings)).toEqual({ credit: 40, own: 12.5, left: 300, ends: "2027-02-01", over: false }); });
  it("shows both, the AI of the month and the fullest free limit first", async () => {
    show({ problems: async () => ({ open: [], problems: [], usage: [{ item: "database", used: 30, free_limit: 100, how: "read" }, { item: "traffic", used: 85, free_limit: 100, how: "estimate" }, { item: "emails", used: null, free_limit: 1, how: "none" }] }) }, async () => ({ budget: { spent_microusd: 2_500_000, assistant_microusd: 500_000, limit_microusd: 9_000_000, reached: false } }));
    await waitFor(() => expect(document.querySelector("[data-cost=credit]")!.textContent).toContain("About $300 left, until 1 Feb 2027"));
    expect(document.querySelector("[data-cost=own]")!.textContent).toContain("$12.50"); await waitFor(() => expect(document.querySelector("[data-cost=ai]")!.textContent).toContain("$2.50"));
    const rows = [...document.querySelectorAll("[data-free-limits] li")].map((x) => x.textContent); expect(rows[0]).toMatch(/Supabase traffic85% \(estimate\)Nearly full/); expect(rows[2]).toContain("No figure");
  });
  it("what cannot be read is said, never a zero", async () => {
    show({ adsSettings: async () => { throw new Error("x"); }, problems: async () => { throw new Error("x"); } }, async () => { throw new Error("x"); });
    await waitFor(() => expect(screen.getAllByText("not available")).toHaveLength(3)); expect(document.body.textContent).not.toContain("$0");
  });
});
describe("what is left for us", () => {
  const stock = [{ store: "sa", on: true, products: [{ slug: "خلاط-صغير", pieces_left: 16, step: "low" }] }, { store: "eg", on: false, products: [] }] as unknown as StockStore[], at = (store: string, slug: string) => leftForUs(stock, { store: store as never, our_url: `https://x.example/${store}/product/${encodeURIComponent(slug)}` });
  it("counts where our orders touch it, and says in words why there is no number elsewhere", () => {
    expect([at("sa", "خلاط-صغير"), at("sa", "other"), at("eg", "other"), at("om", "other")]).toEqual(["16 pieces, running low", "all that Taager has: no open order of ours takes any", "not counted: stock control is off here", "not available"]);
  });
});
