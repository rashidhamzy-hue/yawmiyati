// The launch gate's words, the look at the customers' pages, and the owner's row for one store (docs/handoff/LAUNCH-GATE.md).
import fs from "node:fs";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { gateWhere, gateWho, LaunchRow, launchLocks } from "@/components/owner/OwnerLaunch";
import { heldWhy } from "@/lib/store/held-reasons";
import { OwnerStop } from "@/components/owner/OwnerStop";
import type { OwnerPages } from "@/lib/store/owner-pages-client";
import { CUSTOMER_PAGES, customerPages, type LookDeps } from "../../supabase/functions/_shared/watch/look";
import { gateName, gateRefusal, gateTodo, type Gate, type GateLine } from "../../supabase/functions/_shared/watch/gate-words";
import { reason, render as say } from "../../supabase/functions/_shared/channel/messages";
import { problemText } from "../../supabase/functions/_shared/watch/problem-words";

afterEach(cleanup);
const SQL = fs.readFileSync("supabase/migrations/20270114090000_launch_gate.sql", "utf8");
const LINES = [...SQL.matchAll(/^ {2}\('([a-z_]+)', (\d+), '(closes|pauses_ads|warns)', (true|false), '/gm)].map((m) => ({ line: m[1]!, when_red: m[3] as GateLine["when_red"], own: m[4] === "true" }));
const gate = (red: Record<string, string>, over: Partial<Gate> = {}): Gate => ({ store: "ae", ready: !Object.keys(red).length, red: Object.keys(red).length, open: false, window_ends: null, cap: 10, today: 0,
  lines: LINES.map((l) => ({ line: l.line, ok: !(l.line in red), why: red[l.line] ?? null, when_red: l.when_red, because: "Because." })), ...over });

describe("the words", () => {
  it("every line of the database has a name and something to do", () => {
    expect(LINES).toHaveLength(16);
    for (const l of LINES) { expect(gateName(l.line)).not.toBe(l.line.replace(/_/g, " ")); expect(gateTodo({ line: l.line, ok: false, why: "anything", when_red: "warns", because: "" }).length).toBeGreaterThan(5); }
  });
  it("a red line that nothing else tells has its own message while the store is open", () => {
    for (const l of LINES.filter((x) => !x.own && x.line !== "test_order")) expect(problemText("launch", [{ store: "ae", why: l.line }], () => "UAE")!.lines.join(" "), l.line).not.toContain("Something does not work");
  });
  it("a refusal of the database is said in words, and a held order says why in both places", () => {
    expect(gateRefusal("launch_gate: backup, daily_cap")).toBe("Not opened. Still red: The database copy is fresh; Orders a day are limited."); expect(gateRefusal("stock_control_off")).toBeNull();
    expect(reason("day_cap")).toContain("for today"); expect(heldWhy(["day_cap"])).toContain("for today");
  });
  it("the three new messages say what to do", () => {
    const m = (kind: string, payload: Record<string, unknown>) => say({ kind, store: "ae", payload } as never).text;
    expect(m("day_cap", { store: "ae", orders: 8, cap: 10 })).toMatch(/8 of the 10[\s\S]*waits for your yes[\s\S]*To do/); expect(m("window_closed", { store: "ae", orders: 1 })).toMatch(/ordering is off again\. 1 order came in/); expect(m("launch_test", {})).toContain("Test message");
  });
});
describe("the pages a customer may ask for", () => {
  const words = "كلمة ".repeat(80), deps = (f: (u: string) => Response) => ({ shop: "https://s.example", fetch: (async (u: string) => f(String(u))) as unknown as typeof fetch }) as unknown as LookDeps;
  const page = (u: string, text = words) => new Response(`<link href="${u}"><script>${words}</script><main><p>${text}</p><script>${words}</script></main>`);
  it("are looked at one by one; gone, empty and broken are found", async () => {
    expect(await customerPages(deps((u) => page(u)), "om")).toEqual({ kind: "pages", store: "om", ok: true });
    expect(await customerPages(deps((u) => (u.endsWith("/privacy") ? new Response("", { status: 404 }) : page(u))), "om")).toMatchObject({ ok: false, why: "privacy" });
    expect(await customerPages(deps((u) => (u.endsWith("/terms") ? page(u, "") : page(u))), "om")).toMatchObject({ ok: false, why: "terms" });
    expect(await customerPages(deps(() => { throw new Error("down"); }), "om")).toMatchObject({ ok: false, why: "shipping-returns" });
  });
  it("exist in every store", () => { const topics = fs.readFileSync("src/lib/seo/site.ts", "utf8"); for (const p of CUSTOMER_PAGES) expect(topics).toContain(`"${p}"`); });
});
describe("the big stop", () => {
  const show = (state: Record<string, boolean | null>) => { const stopOrdering = vi.fn(async (m: string | null) => (m ? [m] : ["sa", "ae"])), after = vi.fn(async () => {}); render(<OwnerStop pages={{ stopOrdering } as unknown as OwnerPages} state={state as never} after={after} />); return { stopOrdering, after }; };
  it("is gone while every store is known to be off, and there when one is open or could not be read", () => {
    show({ sa: false, ae: false, om: false, eg: false, iq: false }); expect(document.querySelector("[data-big-stop]")).toBeNull(); cleanup();
    show({ sa: false, ae: false, om: null, eg: false, iq: false }); fireEvent.click(screen.getByText("Stop ordering")); expect([...document.querySelectorAll("[data-stop]")].map((b) => b.getAttribute("data-stop"))).toEqual(["all", "om"]);
  });
  it("asks once, then stops one store or all", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false), { stopOrdering, after } = show({ sa: true, ae: true, om: false, eg: false, iq: false }); fireEvent.click(screen.getByText("Stop ordering"));
    fireEvent.click(document.querySelector("[data-stop=all]")!); expect(stopOrdering).not.toHaveBeenCalled(); expect(confirm.mock.calls[0]![0]).toMatch(/ALL stores now\?[\s\S]*already open stop too/);
    confirm.mockReturnValue(true); fireEvent.click(document.querySelector("[data-stop=all]")!); await screen.findByText("Ordering is stopped in Saudi Arabia, UAE."); expect(stopOrdering).toHaveBeenCalledWith(null); expect(after).toHaveBeenCalled(); confirm.mockRestore();
  });
});
describe("what one store still needs (Orders page)", () => {
  const row = (g: Gate) => { const pages = { setDayCap: vi.fn(async () => 12), testWindow: vi.fn(async () => ({ ends_at: "" })), launchCheck: vi.fn(async () => ({})) }, asked: (string | null)[] = [];
    render(<LaunchRow gate={g} busy="" pages={pages as unknown as OwnerPages} act={(async (_k: string, q: string | null, work: () => Promise<unknown>) => { asked.push(q); await work(); }) as never} />); return { pages, asked }; };
  it("shows the red lines with what to do, and no test window while one is red", () => {
    row(gate({ backup: "old", test_order: "none" })); expect(screen.getByText("2 of 16 points still to do")).toBeTruthy(); expect(document.querySelectorAll('[data-ok="false"]')).toHaveLength(2);
    expect(document.querySelector("[data-gate-line=backup]")!.textContent).toContain("Claude does it. Tell Claude: start “Database backup”"); expect(document.querySelector<HTMLButtonElement>("[data-test-window]")!.disabled).toBe(true);
    expect(launchLocks(gate({ backup: "old" }))).toEqual(["the database copy is fresh"]); expect(launchLocks(undefined)).toBeUndefined();
  });
  it("only the delivered test order missing: the window can be opened, and it asks first", async () => {
    const { pages, asked } = row(gate({ test_order: "none" })); fireEvent.click(document.querySelector("[data-test-window]")!); await waitFor(() => expect(pages.testWindow).toHaveBeenCalledWith("ae", 120)); expect(asked[0]).toMatch(/TEST window in UAE[\s\S]*real orders for 2 hours/);
  });
  it("a red point says who does it and leads there, in the words of the new pages", () => {
    const who = (line: string, why: string | null) => gateWho({ line, ok: false, why, when_red: "closes", because: "" }), where = (line: string, why: string | null) => gateWhere({ line, ok: false, why, when_red: "closes", because: "" })?.href;
    expect([who("backup", "old"), who("prices_offers", "old"), who("stock_control", "off"), who("taager_file", "late")]).toEqual(["Claude", "By itself", "You", "You"]);
    expect([where("taager_file", "late"), where("taager_file", "not_accepted"), where("night", "paused"), where("telegram", "not_connected"), where("telegram", "no_test")]).toEqual(["/admin/settings#sync", "/admin", "/admin#pause", "/admin/settings#telegram", undefined]);
    row(gate({ night: "paused" })); expect(document.querySelector("[data-gate-line=night]")!.textContent).toContain("End the pause on Today"); expect(document.querySelector("[data-gate-line=night]")!.textContent).not.toContain("Home");
  });
  it("the cap is saved as a whole number", async () => {
    const { pages } = row(gate({})); fireEvent.change(document.querySelector("input[name=cap]")!, { target: { value: "12" } }); fireEvent.submit(document.querySelector("form")!); await waitFor(() => expect(pages.setDayCap).toHaveBeenCalledWith("ae", 12));
  });
  it("while the store is open a red line says what it does", () => { row(gate({ order_site: "not_answering" }, { open: true })); expect(document.querySelector("[data-gate-line=order_site]")!.textContent).toContain("pauses ads"); expect(document.querySelector("[data-test-window]")).toBeNull(); });
});
