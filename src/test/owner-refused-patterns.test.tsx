import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { OwnerRefusedPatterns } from "@/components/owner/OwnerRefusedPatterns";
import type { RefusedPatterns } from "@/lib/store/owner-pages-client";
import type { MarketCode } from "@/lib/store/markets";

/** Learning without people (31 Dec 2026): figures by area, section and source; a store or group under ten parcels says nothing. */
afterEach(cleanup);
const answer = (store: MarketCode): RefusedPatterns => store === "sa"
  ? { store, days: 90, least: 10, enough: true, door: 21, refused: 15, hidden_groups: 2, groups: [{ kind: "area", key: "Riyadh", door: 12, refused: 6, refused_share: 50, surely_above: 28.1 }, { kind: "section", key: "kitchen", door: 21, refused: 15, refused_share: 71, surely_above: 53 }, { kind: "source", key: "tiktok (ad)", door: 12, refused: 6, refused_share: 50, surely_above: null }] }
  : { store, days: 90, least: 10, enough: false, door: null, refused: null, hidden_groups: 0, groups: [] };

it("shows the groups with their figures, says how many small groups are not shown, and says nothing for a store that is too small", async () => {
  const asked: unknown[] = [];
  const { container } = render(<OwnerRefusedPatterns store="all" pages={{ refusedPatterns: async (s, d) => { asked.push([s, d]); return answer(s); } }} />);
  expect(asked).toEqual([]);
  const details = container.querySelector("details")!; details.open = true; fireEvent(details, new Event("toggle"));
  await waitFor(() => expect(container.querySelector("[data-patterns-store=sa]")).toBeTruthy());
  expect(asked).toHaveLength(5); expect(asked[0]).toEqual(["sa", 90]);
  const sa = container.querySelector("[data-patterns-store=sa]")!;
  expect(sa.textContent).toContain("15 of 21 parcels were refused at the door. 2 smaller groups are not shown.");
  expect(sa.querySelector("[data-pattern='area:Riyadh']")!.textContent).toContain("6 of 12 refused (50%), surely above 28.1%");
  expect(sa.querySelector("[data-pattern='section:kitchen']")).toBeTruthy(); expect(sa.querySelector("[data-pattern='source:tiktok (ad)']")!.textContent).not.toContain("surely");
  const ae = container.querySelector("[data-patterns-store=ae]")!;
  expect(ae.getAttribute("data-enough")).toBe("false"); expect(ae.textContent).toContain("Too early: fewer than 10 parcels reached the door."); expect(ae.querySelector("[data-pattern]")).toBeNull();
  expect(container.textContent).toContain("Figures only, no customer and no order.");
});
