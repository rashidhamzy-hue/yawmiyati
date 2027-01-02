// Marketing and "learned and decided" (session M8) with made-up data.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { adReadiness } from "@/components/owner/OwnerMarketing";
import { OwnerLearned } from "@/components/owner/OwnerLearned";
import type { AnalyticsAnswer, OwnerPages } from "@/lib/store/owner-pages-client";
import { adSettings } from "./helpers/owner-ads-data";

afterEach(cleanup);
const ago = (days: number) => new Date(Date.now() - days * 864e5).toISOString(), row = { skill: "prices", store: "sa", why: "A reason", n: null, undo: "The old one comes back.", undone_at: null, outcome: null };

describe("what is ready and what is missing for ads", () => {
  it("before anything is set up: off, no money, and each missing thing once", () => {
    const r = adReadiness(adSettings(false), { videos: [], products: [] }, { ordering: false, verdicts: [] } as unknown as AnalyticsAnswer);
    expect(r.now).toBe("No ad runs, and nothing is spent."); expect(r.ready).toBe("Nothing yet.");
    for (const x of ["Ordering is off", "no product meets the ad rule", "no ad video is ready", "no platform is chosen", "no amount is filled in", '"Start ads" is off']) expect(r.missing).toContain(x);
  });
  it("what could not be read is not called missing", () => { expect(adReadiness(null, null, null).missing).not.toMatch(/video|amount|ordering/i); });
});
describe("what the Master learned and decided", () => {
  const decisions = [{ ...row, id: "master:12", at: ago(9), by_whom: "master", kind: "night_offer", what: "Showed a box first", outcome: { "7": "Opened more often." } }, { ...row, id: "night:3", at: ago(1), by_whom: "night", kind: "night_price", what: "Lowered a price" }, { ...row, id: "owner:4", at: ago(1), by_whom: "owner", kind: "release", what: "Sent an order" }];
  it("shows each result, says too early, promises none where nobody measures, and takes back only the Master's own", async () => {
    const masterTakeBack = vi.fn(async () => ({})), pages = { master: async (w: string) => (w === "decisions" ? decisions : []), masterTakeBack } as unknown as OwnerPages;
    render(<OwnerLearned pages={pages} store="all" />); await screen.findByText(/Showed a box first/);
    const at = (id: string) => document.querySelector(`[data-decision="${id}"]`)!;
    expect(at("master:12").textContent).toContain("After 7 days: Opened more often."); expect(at("night:3").textContent).toContain("Too early"); expect(at("owner:4").querySelector("[data-result]")).toBeNull();
    expect(screen.getAllByRole("button", { name: "Take it back" })).toHaveLength(1); fireEvent.click(screen.getByLabelText(/It was a mistake/)); fireEvent.click(screen.getByRole("button", { name: "Take it back" }));
    await waitFor(() => expect(masterTakeBack).toHaveBeenCalledWith(12, true, null));
  });
});
