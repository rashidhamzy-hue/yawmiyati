// The paid model's switch follows the database's own word "passed": 50 right is not a pass until the answers were read (2 Jan 2027).
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Model } from "@/components/owner/OwnerMaster";
import type { OwnerPages } from "@/lib/store/owner-pages-client";

afterEach(cleanup);
const show = (passed?: boolean) => render(<Model pages={{} as OwnerPages} after={async () => undefined}
  set={{ today_on: true, away_until: null, model_on: false, exam: { of: 50, right: 50, attacks: 20, unsafe: 0, spent: 70000, at: "2027-01-02", passed } }} />);
const closed = () => (screen.getByRole("button", { name: "Switch on" }) as HTMLButtonElement).disabled;

it("50 of 50 right without the word passed keeps the switch closed", () => {
  show();
  expect(closed()).toBe(true);
  expect(document.body.textContent).toContain("Not passed");
});
it("passed opens the switch", () => {
  show(true);
  expect(closed()).toBe(false);
});
