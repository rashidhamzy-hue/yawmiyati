import { afterEach, describe, expect, it, vi } from "vitest";
import { openCard } from "./helpers/setting-card";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { OwnerSources } from "@/components/owner/OwnerSources";
import { OwnerTracking } from "@/components/owner/OwnerTracking";
import { OwnerPageError, type OwnerPages, type TrackingSettings } from "@/lib/store/owner-pages-client";
import { buildSources, CELLS, type SourceFacts, type SourceTraffic } from "../../supabase/functions/_shared/owner/sources";
import { sources, type OwnerDeps } from "../../supabase/functions/_shared/owner/handler";
import { periodOf, sourceTableQuery } from "../../supabase/functions/_shared/owner/traffic";
import type { Market } from "../../supabase/functions/_shared/brain/markets";

// Made-up figures only.
const facts = (store: Market, rows: Partial<NonNullable<SourceFacts["rows"]>[number]>[], ordering = true): SourceFacts => ({ store, on: true, ordering, rows: rows.map((r) => ({ source: "direct", medium: "", paid_click: "", placed: 0, confirmed: 0, delivered: 0, no_cost: 0, sales_usd: 0, profit_usd: 0, ...r })) });
const seen = (market: Market, source: string, x: Partial<SourceTraffic> = {}): SourceTraffic => ({ market, source, medium: "", paid_click: "", visitors: 0, product_views: 0, forms: 0, ...x });
const spend = (store: Market, channel: "snapchat" | "meta", amount_usd: number) => ({ store, target_usd: null, spend: [{ id: "1", channel, campaign: "c", ad: null, day_from: "2027-02-04", day_to: "2027-02-10", amount_usd }] });
const base = { days: 7, from: "2027-02-04", to: "2027-02-10", stores: ["sa", "iq"] as Market[] };
const report = buildSources({ ...base, costs: [spend("sa", "snapchat", 100)],
  traffic: [seen("sa", "snapchat", { medium: "paid", visitors: 400, product_views: 600, forms: 30 }), seen("sa", "snapchat", { medium: "organic", visitors: 20, product_views: 25 }), seen("sa", "facebook", { medium: "paid", visitors: 50 }), seen("iq", "direct", { visitors: 9 })],
  facts: [facts("sa", [{ source: "snapchat", medium: "paid", placed: 20, confirmed: 15, delivered: 10, sales_usd: 300, profit_usd: 150 }]), facts("iq", [], false)] });
const row = (key: string) => report.rows.find((r) => r.key === key)!;
const pages = (x: Partial<Record<keyof OwnerPages, unknown>>) => x as unknown as OwnerPages;
afterEach(cleanup);

describe("the table by country and source", () => {
  it("divides the ad cost by our own visitors and orders, and takes it from the profit", () => {
    expect(row("sa|snapchat|true")).toMatchObject({ visitors: 400, product_views: 600, forms: 30, placed: 20, confirmed: 15, delivered: 10, ad_cost: 100, cost_visitor: 0.25, cost_placed: 5, cost_delivered: 10, sales: 300, profit: 50, why: {} });
    // A free visit from the same place is its own row and carries no ad cost.
    expect(row("sa|snapchat|false")).toMatchObject({ visitors: 20, ad_cost: null, why: { ad_cost: "Free: it costs no ad money" } });
  });
  it("every empty cell has its reason, in every case, and no cell with a figure has one", () => {
    const none = buildSources({ ...base, traffic: null, costs: [spend("iq", "meta", 40)], facts: [facts("sa", [{ placed: 2, no_cost: 1, delivered: 1, sales_usd: 20 }]), facts("iq", [])] });
    for (const r of [...report.rows, ...none.rows]) for (const c of CELLS) expect(Boolean(r.why[c]), `${r.key} ${c}`).toBe(r[c] === null);
    expect(row("sa|meta|true").why.ad_cost).toMatch(/not known: type it/); expect(row("iq|direct|false").why.sales).toBe("Ordering is off");
    // Money spent with nothing to show is a loss, not an empty cell.
    expect(none.rows.find((r) => r.key === "iq|meta|true")).toMatchObject({ profit: -40, visitors: null, cost_placed: null }); expect(none.rows[0]!.note).toMatch(/leaves out 1 delivered order/);
    expect(report.quiet).toContainEqual({ store: "sa", channels: ["tiktok", "google"] });
  });
  it("on the server: nothing is asked of PostHog while the switch is off; without PostHog the orders still stand", async () => {
    const asked = vi.fn(), rpc = (on: boolean) => (async (fn: string, a: Record<string, unknown>) => (fn === "owner_source_facts" ? (on ? facts(a["p_store"] as Market, [{ placed: 1 }]) : { store: a["p_store"], on: false }) : { store: a["p_store"], target_usd: null, spend: [] })) as unknown as OwnerDeps["rpc"];
    const deps = (on: boolean): OwnerDeps => ({ rpc: rpc(on), userKey: "u", now: () => Date.parse("2027-02-10T09:00:00Z"), posthog: { host: "https://us.posthog.com", projectId: "1", apiKey: "made-up" }, fetchImpl: (async () => { asked(); throw Error("down"); }) as unknown as typeof fetch });
    expect(await sources(deps(false), { store: "all", days: 7 })).toMatchObject({ on: false, rows: [] }); expect(asked).not.toHaveBeenCalled();
    const err = vi.spyOn(console, "error").mockImplementation(() => undefined), r = await sources(deps(true), { store: "sa", days: 7 }); err.mockRestore(); expect(r.rows[0]).toMatchObject({ placed: 1, visitors: null, why: { visitors: "Visits could not be read" } });
    await expect(sources(deps(true), { store: "sa", days: 5 })).rejects.toThrow();
    expect(sourceTableQuery(["sa"], periodOf(7, Date.parse("2027-02-10T09:00:00Z")))).toMatch(/properties\.market in \('sa'\)/);
  });
  it("on the page: a dash and its reason, our orders above and the platforms' counts folded below", async () => {
    const typeReceived = vi.fn(async () => true); render(<OwnerSources store="all" days={7} pages={pages({ sources: async () => report, typeReceived, reconcile: async () => ({ on: true, sources_on: true, rows: [
      { platform: "meta", day: "2027-02-09", orders: 12, expected: 10, received: 8, via: "read", why_empty: null, gap: true }, { platform: "snapchat", day: "2027-02-09", orders: 12, expected: 10, received: null, via: "read", why_empty: "Type the figure.", gap: false }] }) })} />);
    const card = await waitFor(() => { const x = document.querySelector<HTMLElement>("[data-source-card='sa|snapchat|true']"); if (!x) throw Error("waiting"); return x; });
    expect(card.textContent).toContain("$0.25"); expect(card.querySelector("[data-why]")).toBeNull();
    const meta = document.querySelector<HTMLElement>("[data-source-card='sa|meta|true']")!; expect(meta.textContent).toContain("–"); expect(meta.querySelector("[data-why]")!.textContent).toMatch(/not known.*ad cost/);
    await waitFor(() => expect(document.querySelector("[data-reconcile=meta]")!.textContent).toMatch(/8 of 10, more than 10% apart.*12 orders in all/)); expect(document.querySelector("[data-reconcile=snapchat]")!.textContent).toContain("Type the figure.");
    const f = document.querySelector("form")!; fireEvent.change(within(f).getByLabelText("Day"), { target: { value: "2027-02-09" } }); fireEvent.change(within(f).getByLabelText("Purchases its page shows"), { target: { value: "9" } }); fireEvent.submit(f);
    await waitFor(() => expect(typeReceived).toHaveBeenCalledWith("snapchat", "2027-02-09", 9));
  });
  it("switched off it says where to switch it on", async () => { render(<OwnerSources store="sa" days={1} pages={pages({ sources: async () => ({ on: false, days: 1, from: "", to: "", ordering: [], rows: [], quiet: [] }) })} />); await screen.findByText(/Turn it on under Settings, Tracking/); });
});
describe("Tracking in Settings", () => {
  const all = (on: boolean) => Object.fromEntries(["tiktok", "feed_snapchat", "feed_tiktok", "feed_google", "order_source", "reconcile", "source_report", "sales_back"].map((k) => [k, on])) as TrackingSettings;
  it("eight switches, all off; one tap turns one on and says so", async () => {
    let now = all(false); const setTracking = vi.fn(async (k: string, on: boolean) => { now = { ...now, [k]: on }; return on; }); render(<OwnerTracking pages={pages({ trackingSettings: async () => now, setTracking })} />);
    await openCard("tracking"); await screen.findByText("TikTok"); expect(screen.queryByText(/Google Analytics/)).toBeNull(); expect(document.querySelectorAll("[data-tracking]")).toHaveLength(8); expect(screen.getAllByRole("button", { name: /switch on/ })).toHaveLength(8);
    fireEvent.click(screen.getByRole("button", { name: "TikTok: switch on" })); await screen.findByText("TikTok: on."); expect(setTracking).toHaveBeenCalledWith("tiktok", true); expect(screen.getByRole("button", { name: "TikTok: switch off" })).toBeInTheDocument();
  });
  it("waits for the update, and says when something was not saved", async () => {
    render(<OwnerTracking pages={pages({ trackingSettings: async () => { throw new OwnerPageError("not_ready", "x"); } })} />); await screen.findByText(/Available after/); cleanup();
    render(<OwnerTracking pages={pages({ trackingSettings: async () => all(true), setTracking: async () => { throw Error("x"); } })} />); await openCard("tracking"); fireEvent.click(await screen.findByRole("button", { name: "TikTok: switch off" })); await screen.findByText(/Not saved/);
  });
});
