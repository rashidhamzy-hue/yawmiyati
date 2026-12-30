import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { OwnerAds, OwnerRates } from "@/components/owner/OwnerAds";
import { OwnerAdTables } from "@/components/owner/OwnerAdTables";
import { OwnerPageError, type AdsSettings, type AdVideoRow, type OwnerPages } from "@/lib/store/owner-pages-client";
import { openCard } from "./helpers/setting-card";
import { adSettings, adTables, dollarRates } from "./helpers/owner-ads-data";

// The owner's ads settings and tables with made-up data; the database's own answers are tested by docs/ads-core-test.sql.
const pages = (x: Partial<Record<keyof OwnerPages, unknown>>) => x as unknown as OwnerPages;
afterEach(cleanup);

describe("Ads and posts in Settings", () => {
  it("shows everything off and every amount empty; an empty amount is saved as empty", async () => {
    const setAds = vi.fn(async () => true); render(<OwnerAds pages={pages({ adsSettings: async () => adSettings(false), setAds })} />);
    await openCard("ads"); await screen.findByText("The most ads may cost"); for (const k of ["live", "posting"]) expect(document.querySelector(`[data-ads-switch=${k}]`)!.textContent).toMatch(/: off/);
    for (const i of document.querySelectorAll<HTMLInputElement>("[data-ads-limit] input")) expect(i.value).toBe(""); for (const p of ["Snapchat", "Meta (Instagram, Facebook)", "TikTok"]) expect(screen.getByLabelText(`How ${p} ads run`)).toHaveValue("off");
    expect(screen.getByText(/Empty means no spending/)).toBeInTheDocument(); expect(screen.getByLabelText("How TikTok ads run")).toBeDisabled();
    const total = document.querySelector<HTMLFormElement>("[data-ads-limit=total]")!; fireEvent.submit(total); await screen.findByText("All together: saved."); expect(setAds.mock.calls).toEqual([["day", "total", ""], ["month", "total", ""]]);
  });
  it("starting ads stands apart, says what will happen and asks; stopping works at once (30 Dec 2026)", async () => {
    const setAds = vi.fn(async () => true), ask = vi.spyOn(window, "confirm").mockReturnValue(false); render(<OwnerAds pages={pages({ adsSettings: async () => adSettings(false), setAds })} />); await openCard("ads");
    const zone = document.querySelector<HTMLElement>("[data-danger=ads]")!; expect(zone.textContent).toContain("spend real money"); expect(zone.querySelectorAll("input, select")).toHaveLength(0);
    fireEvent.click(within(zone).getByRole("button", { name: "Start ads" })); expect(String(ask.mock.calls[0]![0])).toMatch(/^START ads\?[\s\S]*real money/); expect(setAds).not.toHaveBeenCalled();
    ask.mockReturnValue(true); fireEvent.click(within(zone).getByRole("button", { name: "Start ads" })); await waitFor(() => expect(setAds).toHaveBeenCalledWith("live", "", "true")); cleanup(); ask.mockClear(); setAds.mockClear();
    render(<OwnerAds pages={pages({ adsSettings: async () => adSettings(true), setAds })} />); await openCard("ads"); fireEvent.click(screen.getByRole("button", { name: "Stop all ads" })); await waitFor(() => expect(setAds).toHaveBeenCalledWith("live", "", "false")); expect(ask).not.toHaveBeenCalled(); ask.mockRestore();
  });
  it("Creatify stands first, and a stopped country opens only by the owner's button", async () => {
    const setAds = vi.fn(async () => true); render(<OwnerAds pages={pages({ adsSettings: async (): Promise<AdsSettings> => ({ ...adSettings(true), gates: [{ store: "iq", state: "stopped", day: 10, needed: 3, right: 1 }] }), setAds })} />);
    await openCard("ads"); const pick = await screen.findByLabelText("How Snapchat ads run"); expect(within(pick).getAllByRole("option").map((o) => o.textContent)).toEqual(["Off", "Through Creatify", "Directly", "I click, from your list"]);
    fireEvent.click(screen.getByRole("button", { name: /start small again/ })); await waitFor(() => expect(setAds).toHaveBeenCalledWith("gate", "iq", "checking"));
  });
  it("says why something was not saved, and waits for the update", async () => {
    render(<OwnerAds pages={pages({ adsSettings: async () => adSettings(true), setAds: async () => { throw new OwnerPageError("failed", "stop_ads_first"); } })} />);
    await openCard("ads"); fireEvent.click(within((await screen.findByText("Ads", { selector: "[data-ads-switch] b" })).closest<HTMLElement>("[data-ads-switch]")!).getByRole("button")); await screen.findByText(/some still use the old credit/); cleanup();
    render(<OwnerAds pages={pages({ adsSettings: async () => { throw new OwnerPageError("not_ready", "x"); } })} />); await screen.findByText(/Available after/);
  });
});
describe("Dollar rates", () => {
  it("shows the rate with its date and how many products fall under the level, and saves one store", async () => {
    const setRate = vi.fn(async () => true); render(<OwnerRates pages={pages({ rates: async () => dollarRates, setRate, adLevels: async () => ({ stores: [{ store: "eg", shown: 300, level_usd: 10, under: 190, under_at_price_rate: 150, ready: 4 }] }) })} />);
    await openCard("rates"); const eg = await waitFor(() => { const f = document.querySelector<HTMLFormElement>("[data-rate=eg]")!; expect(f.textContent).toContain("190 of 300"); return f; }); expect(eg.textContent).toContain("150 at the rate behind the prices, 48"); expect(within(eg).getByLabelText("Read on")).toHaveValue("2026-12-28");
    fireEvent.change(within(eg).getByLabelText("For one dollar"), { target: { value: "55.2" } }); fireEvent.submit(eg); await waitFor(() => expect(setRate).toHaveBeenCalledWith("eg", 55.2, "2026-12-28"));
  });
});
describe("The two tables", () => {
  it("one per product and one per video, with money after ads and the lesson", async () => {
    render(<OwnerAdTables pages={pages({ adTables: async () => adTables })} store="all" days={7} />); await screen.findByRole("heading", { name: "Results by video" });
    expect(screen.getAllByRole("table")).toHaveLength(2); expect(screen.getAllByText(/^Lesson: /).length).toBeGreaterThan(0); expect(document.querySelector("[data-ad-table=videos]")!.textContent).toContain("The other opening won the test."); expect(document.body.textContent).toContain("-$");
  });
  it("every reason to stop has its own words", async () => {
    const v = adTables.videos[0]!, why = ["owner", "price_changed", "out_of_stock", "refused_orders", "credit_ended", "order_wrong"]; render(<OwnerAdTables pages={pages({ adTables: async () => ({ products: [], videos: why.map((w, i): AdVideoRow => ({ ...v, video: "v" + i, state: "stopped", why: w })) }) })} store="sa" days={7} />);
    await screen.findByRole("table"); expect(document.body.textContent).not.toMatch(/_|owner\./);
  });
  it("before the first video there is one line, no empty table", async () => { render(<OwnerAdTables pages={pages({ adTables: async () => ({ videos: [], products: [] }) })} store="all" days={7} />); await screen.findByText("No video is ready yet."); expect(screen.queryByRole("table")).toBeNull(); });
});
