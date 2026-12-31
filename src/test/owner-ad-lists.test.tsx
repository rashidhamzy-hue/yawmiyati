import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { OwnerAdLists } from "@/components/owner/OwnerAdLists";
import type { AdLists } from "@/lib/store/owner-pages-client";

afterEach(cleanup);
const open = (c: HTMLElement) => { const d = c.querySelector("details")!; d.open = true; fireEvent(d, new Event("toggle")); };
const lists = (over: Partial<AdLists> = {}): AdLists => ({ enabled: false, leave_out_recent: true, leave_out_days: 14, stores: [{ store: "sa", ticked: 0, at_platforms: 0, waiting_removal: 0 }, { store: "ae", ticked: 0, at_platforms: 0, waiting_removal: 0 }], ...over });

it("says the lists are off and that nothing is given to a platform, with figures only and no switch", async () => {
  const { container } = render(<OwnerAdLists pages={{ adLists: async () => lists() }} />);
  open(container);
  await waitFor(() => expect(container.querySelector("[data-ad-lists-state=off]")).toBeTruthy());
  expect(container.textContent).toContain("Off: no list is made and nothing is given to any platform."); expect(container.textContent).toContain("Buyers of the last 14 days would be left out");
  expect(container.querySelector("[data-ad-lists-none]")).toBeTruthy(); expect(container.querySelector("button,input,select")).toBeNull();
});
it("shows per store how many agreed and how many wait to be taken off", async () => {
  const { container } = render(<OwnerAdLists pages={{ adLists: async () => lists({ stores: [{ store: "sa", ticked: 12, at_platforms: 0, waiting_removal: 2 }, { store: "ae", ticked: 0, at_platforms: 0, waiting_removal: 0 }] }) }} />);
  open(container);
  await waitFor(() => expect(container.querySelector("[data-ad-list-store=sa]")).toBeTruthy());
  expect(container.querySelector("[data-ad-list-store=sa]")!.textContent).toBe("Saudi Arabia: 12 agreed, 0 at a platform, 2 waiting to be taken off"); expect(container.querySelector("[data-ad-list-store=ae]")).toBeNull();
});
