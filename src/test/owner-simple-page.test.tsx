import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import { cardState, openCard } from "./helpers/setting-card";

// The owner's short page with made-up owner data: every database call is answered here.
const STORES = ["sa", "ae", "om", "eg", "iq"] as const;
const COUNTRY: Record<string, string> = { sa: "SAU", ae: "ARE", om: "OMN", eg: "EGY", iq: "IRQ" };
const NAME: Record<string, string> = { sa: "Saudi Arabia", ae: "UAE", om: "Oman", eg: "Egypt", iq: "Iraq" };
type Call = { fn: string; body: Record<string, any> };
const home = (m: string, x: Record<string, unknown> = {}) => ({ store: m, visible: true, checkout: false, sync: { last_sync_at: new Date(Date.now() - 12 * 3600e3).toISOString(), max_age_hours: 72, hours_left: 60, products: 4000 },
  on_store: { products: 300, visible: 290 }, builds: [], budget: {}, health: null, order_site: { checked_at: "", ok: true, missing: [], hidden: 0, refused: false, detail: null, hooks: { ok: true, active: 1 } }, ...x });
const deskStore = (store: string, x: Record<string, unknown> = {}) => ({ store, ordering: false, orders_today: 0, on_way_orders: 0, on_way_usd: 0, earned_usd: 0, received_usd: 0, received_30_usd: 0, expected_usd: 0, last_payout: null, no_cost: 0, refunds_open: 0, refunds_open_usd: 0, last_sync: null, ...x });
const desk = (x: Record<string, unknown> = {}) => ({ stores: STORES.map((m) => deskStore(m)), cases_open: 0, cases_late: 0, cases: [], ...x });
function stub(homes: (m: string) => unknown | null, extra: Record<string, (b: Record<string, any>) => unknown> = {}) {
  const calls: Call[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: URL | string, init?: RequestInit) => {
    const path = new URL(String(url)).pathname, fn = path.split("/").pop()!;
    const body = JSON.parse(String(init?.body ?? "{}"));
    if (path.startsWith("/auth/v1/token")) return Response.json({ access_token: "tok", refresh_token: null, expires_in: 3600 });
    calls.push({ fn, body });
    if (fn === "owner_home") { const h = homes(body.p_store); return h ? Response.json(h) : Response.json({ message: "statement timeout" }, { status: 500 }); }
    if (fn === "owner_desk" && !(fn in extra)) return Response.json(desk());
    if (fn in extra) return Response.json(extra[fn]!(body));
    if (fn === "taager_import_begin") return Response.json("b-" + body.p_store);
    if (fn === "taager_import_rows") return Response.json(body.p_rows.length);
    if (fn === "taager_import_finish") return Response.json({ skus: 2, with_detail: 0, bundles: 0, price_changed_7d: 0, missing_from_last_full_sync: null, last_sync: null });
    return Response.json(null);
  }));
  return calls;
}
const PAGES = { home: () => import("../routes/admin"), orders: () => import("../routes/admin_.orders"), money: () => import("../routes/admin_.money"), settings: () => import("../routes/admin_.settings"), customers: () => import("../routes/admin_.customers") };
async function open(page: keyof typeof PAGES = "home") {
  const { Route } = await PAGES[page]();
  const Page = Route.options.component as () => JSX.Element;
  render(<Page />);
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "owner@example.com" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "pw" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  if (page !== "home") await screen.findByRole("heading", { level: 1, name: page[0]!.toUpperCase() + page.slice(1) });
  else await screen.findByRole("heading", { name: "Your day" });
  if (page === "money" || page === "settings") return;
  await waitFor(() => expect(screen.getByRole("button", { name: "Refresh" })).toBeEnabled(), { timeout: 4000 });
}
const syncFile = (id: string) => ({ source: "taager-merchant-sync", version: 6, created_at: id, countries: STORES.map((m, i) => ({ market: m, country: COUNTRY[m], complete: true,
  listing: [1, 2].map((n) => ({ productId: 100 * (i + 1) + n, variantId: 1000 * (i + 1) + n, sku: "QA" + m.toUpperCase() + n, name: "منتج " + n, type: "product", financials: {} })), details: {}, errors: [] })) });

afterEach(() => { cleanup(); window.location.hash = ""; vi.unstubAllGlobals(); window.sessionStorage.clear(); });

describe("the owner's short page (/admin)", () => {
  it("shows its three parts and nothing from the old page when nothing is wrong", async () => {
    const calls = stub((m) => home(m));
    await open();
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent!.replace(/ ·.*/, ""))).toEqual(["Ask the Master", "Your day", "Your stores"]);
    expect(screen.getByText("Nothing needs you today. Enjoy your day.")).toBeInTheDocument();
    expect(document.querySelector("[data-figure=orders]")!.textContent).toContain("Ordering is off");
    // The kept page could not be read here: a number says so, it never stays on "Reading…".
    await waitFor(() => expect(document.querySelector("[data-numbers]")!.textContent).not.toContain("Reading")); expect(document.querySelector("[data-figure=delivered]")!.textContent).toContain("Could not be read");
    expect(screen.queryByText(/Claude has something to fix/)).toBeNull();
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("row")).toHaveLength(6);
    expect(within(table).getAllByText("290")).toHaveLength(5);
    // Before launch only the store's status is read: one call per store, one store after another. The orders not sent yet are one read for all five.
    await waitFor(() => expect(calls.filter((c) => c.fn !== "owner_master" && c.fn !== "owner_orders_waiting").map((c) => c.fn + (c.body.p_store ? ":" + c.body.p_store : ""))).toEqual(["owner_problems", "owner_held_files", "owner_rates", "owner_desk", ...STORES.map((m) => "owner_home:" + m), "owner_sync_state", "owner_stock_block"])); expect(calls.filter((c) => c.fn === "owner_orders_waiting")).toHaveLength(1);
    // The Master's two kept answers do not wait for the stores: both are asked before the second store is read.
    expect(calls.filter((c) => c.fn === "owner_master").map((c) => c.body.p_what).sort()).toEqual(["state", "today"]); expect(calls.findLastIndex((c) => c.fn === "owner_master")).toBeLessThan(calls.findIndex((c) => c.body.p_store === "ae"));
    // Before the first comparison (or before the database update) the page claims nothing.
    expect(document.querySelector("[data-in-sync]")).toBeNull();
    // One line per store: its state, its products, and no number of orders where nobody can order.
    expect([...document.querySelectorAll("[data-store-row=sa] td")].map((c) => c.textContent)).toEqual(["Ordering off", "290", "–"]);
    expect(document.querySelector<HTMLElement>("#taager-link")!.hidden).toBe(true);
    expect(document.body.textContent).not.toMatch(/Approve|Reject|budget|Retire|Store check|brain/i);
    expect([...document.querySelectorAll("details")].some((d) => d.open)).toBe(false);
    expect(document.querySelector('a[href*="/admin/details"]')).toBeNull();
  });

  it("while the catalogue work is paused: one calm line, no late sync, no missed night, and one button that ends it (31 Dec 2026)", async () => {
    let paused: string | null = "2026-12-31T10:00:00Z"; const asked = vi.fn((_: string) => true); vi.stubGlobal("confirm", asked);
    const calls = stub((m) => home(m, { catalogue_paused_since: paused, sync: { last_sync_at: "2026-12-20T00:00:00Z", max_age_hours: 72, hours_left: null, products: 1 }, health: { checked_at: "2026-12-20T03:30:00Z", trigger: "schedule", ok: false, results: [{ name: "nightly store_check", ok: false, detail: "failed: old" }] } }),
      { owner_catalogue_resume: () => { paused = null; return { ended: true }; } });
    await open();
    const line = document.querySelector<HTMLElement>("[data-catalogue-pause]")!;
    expect(line.textContent).toContain("Catalogue work is paused."); expect(line.textContent).toContain("run a Taager sync first");
    expect(screen.getByText("Nothing needs you today. Enjoy your day.")).toBeInTheDocument();
    expect(screen.queryByText(/Claude has something to fix/)).toBeNull(); expect(document.querySelector("[data-task]")).toBeNull();
    fireEvent.click(within(line).getByRole("button", { name: "End the pause" }));
    await waitFor(() => expect(screen.getByText(/The pause is over/)).toBeInTheDocument());
    expect(asked.mock.calls[0]![0]).toContain("Run a Taager sync first."); expect(calls.filter((c) => c.fn === "owner_catalogue_resume")).toHaveLength(1);
    await waitFor(() => expect(screen.queryByRole("button", { name: "End the pause" })).toBeNull());
    cleanup(); window.sessionStorage.clear(); stub((m) => home(m)); await open(); expect(document.querySelector("[data-catalogue-pause]")).toBeNull();
  });

  it("one menu of eight pages, the open one marked, and every switch only under Settings (30 Dec 2026)", async () => {
    stub((m) => home(m));
    await open();
    const menu = within(screen.getByRole("navigation", { name: "Owner pages" })).getAllByRole("link");
    expect(menu.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([["Today", "/admin"], ["Orders", "/admin/orders"], ["Customers", "/admin/customers"], ["Products", "/admin/products"], ["Money", "/admin/money"], ["Marketing", "/admin/marketing"], ["Insights", "/admin/insights"], ["Settings", "/admin/settings"]]);
    expect(menu.filter((a) => a.getAttribute("aria-current") === "page").map((a) => a.textContent)).toEqual(["Today"]);
    expect(document.querySelector("[data-ordering],[data-show-hide],[data-telegram],[data-ads-settings]")).toBeNull();
    cleanup(); window.sessionStorage.clear();
    await open("settings"); await openCard("stores");
    await waitFor(() => expect(document.querySelectorAll("[data-ordering]")).toHaveLength(5));
    expect(within(screen.getByRole("navigation", { name: "Owner pages" })).getByRole("link", { current: "page" })).toHaveTextContent("Settings");
  });

  it("the lock on ordering: the page says what stands in the way, asks, and only the database opens a store (30 Dec 2026)", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true), hooks = { ok: false, active: 0, detail: "no ACTIVE Taager order hook" }, stock = (store: string, on: boolean) => ({ store, on, note: false, taken: "shipped", proven: false, read_at: null, closed: 0, low: 0, products: [], unfilled: [] });
    const calls = stub((m) => home(m, m === "sa" ? { visible: false } : m === "ae" ? { order_site: { checked_at: "", ok: false, missing: [], hidden: 0, refused: false, detail: null, hooks } } : m === "iq" ? { checkout: true } : {}), { owner_stock_block: () => STORES.map((m) => stock(m, m === "eg" || m === "iq")) });
    const inner = globalThis.fetch, refuse: Record<string, string> = { sa: "store_hidden", ae: "taager_not_listening", om: "stock_control_off", eg: "taager_offers_not_confirmed: sale" };
    vi.stubGlobal("fetch", vi.fn(async (u: URL | string, i?: RequestInit) => { const b = JSON.parse(String(i?.body ?? "{}")); if (String(u).endsWith("/brain_set_checkout")) { calls.push({ fn: "brain_set_checkout", body: b }); return refuse[b.p_store] && b.p_enabled ? Response.json({ message: refuse[b.p_store] }, { status: 400 }) : Response.json(true); } return inner(u as string, i); }));
    await open("settings"); await openCard("stores");
    const zone = await waitFor(() => { const z = document.querySelector("[data-danger=ordering]")!; expect(z.querySelectorAll("[data-ordering]")).toHaveLength(5); return z; });
    // Apart from the harmless buttons, with what will happen in words, and every button there asks.
    expect(zone.querySelector("[data-show-hide]")).toBeNull(); expect(zone.textContent).toContain("real customers can order");
    const lock = (m: string) => document.querySelector(`[data-locks=${m}]`)?.textContent ?? null;
    await waitFor(() => expect(STORES.map(lock)).toEqual(["Locked. First: show the store; switch on stock control.", "Locked. First: link the store in Taager again; switch on stock control.", "Locked. First: switch on stock control.", null, null]));
    for (const [m, said] of [["sa", /the store is hidden/], ["ae", /Taager is not linked to this store's order site/], ["om", /stock control is off in this store/], ["eg", /not confirmed by a test order yet/]] as const) {
      const b = document.querySelector<HTMLButtonElement>(`[data-ordering=${m}]`)!; await waitFor(() => expect(b).toBeEnabled()); fireEvent.click(b); await screen.findByText(said);
      expect(b.textContent).toBe("Start ordering"); // still off
    }
    expect(confirm).toHaveBeenCalledTimes(4); for (const [q] of confirm.mock.calls) expect(q).toMatch(/^START ordering in .*\?[\s\S]*Real customers/);
    confirm.mockReturnValue(false); const stop = document.querySelector<HTMLButtonElement>("[data-ordering=iq]")!; await waitFor(() => expect(stop).toBeEnabled()); fireEvent.click(stop);
    expect(confirm.mock.calls.at(-1)![0]).toMatch(/^STOP ordering in Iraq/); expect(calls.filter((c) => c.fn === "brain_set_checkout").map((c) => c.body.p_store)).toEqual(["sa", "ae", "om", "eg"]);
    confirm.mockRestore();
  });

  it("Settings, prices: the comparison file is counted first and saved on the second tap; a refused file says which row (1 Jan 2027)", async () => {
    const mock = (await import("../../scripts/owner-settings-mock.cjs")).default as (fn: string, on?: boolean) => Record<string, unknown>, confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    const calls = stub((m) => home(m), { owner_price_rules: () => mock("owner_price_rules"), owner_comparisons_import: (b) => ({ ...mock("owner_comparisons_import"), saved: b.p_save }), owner_smart_pricing_set: () => true, owner_price_alignment_set: () => true }); await open("settings");
    await waitFor(() => expect(cardState("prices")).toBe("Off")); const box = document.querySelector<HTMLElement>("[data-setting=prices]")!; fireEvent.click([...box.querySelectorAll("button")].at(-1)!);
    expect(box.querySelector("[data-alignment=sa]")!.textContent).toContain("in the first night after you end the catalogue pause");
    const input = box.querySelector<HTMLInputElement>("input[type=file]")!, file = new File(['{"real":[]}'], "c.json"); if (!file.text) Object.defineProperty(file, "text", { value: async () => '{"real":[]}' });
    fireEvent.change(input, { target: { files: [file] } });
    await screen.findByText("3 from real shops and 5 from similar stores. Left out: 2 not surely the same product, 1 without a stated delivery fee.");
    expect(calls.filter((c) => c.fn === "owner_comparisons_import").map((c) => c.body.p_save)).toEqual([false]);
    fireEvent.click(screen.getByText("Save these prices")); await screen.findByText(/^Saved: 3 from real shops/);
    expect(calls.filter((c) => c.fn === "owner_comparisons_import").map((c) => c.body.p_save)).toEqual([false, true]);
    const bad = new File(["no"], "c.json"); if (!bad.text) Object.defineProperty(bad, "text", { value: async () => "no" }); fireEvent.change(input, { target: { files: [bad] } }); await screen.findByText("This file cannot be used. Nothing was saved.");
    fireEvent.click(box.querySelector("[data-smart=sa]")!); await screen.findByText("Smart pricing is on in Saudi Arabia."); expect(calls.find((c) => c.fn === "owner_smart_pricing_set")!.body).toEqual({ p_store: "sa", p_on: true });
    confirm.mockRestore();
  });

  it("Settings: ten cards, each with one status, one sentence and one main button; nothing else until it is opened (30 Dec 2026)", async () => {
    const mock = (await import("../../scripts/owner-settings-mock.cjs")).default as (fn: string, on?: boolean) => unknown, answers = (on: boolean) => Object.fromEntries(["owner_order_safety", "owner_tracking_settings", "owner_channel_status", "owner_alert_status", "owner_ads_settings", "owner_rates", "owner_calendar", "owner_price_rules", "owner_stock_block", "yawmiyati-mail"].map((fn) => [fn, () => mock(fn, on)]));
    const ids = ["stores", "prices", "stock", "protection", "telegram", "mail", "tracking", "rates", "dates", "sync"], states = () => Object.fromEntries(ids.map((id) => [id, cardState(id)]));
    stub((m) => home(m), answers(false)); await open("settings");
    await waitFor(() => expect(states()).toEqual({ stores: "Off", prices: "Off", stock: "Off", protection: "On", telegram: "Off", mail: "Off", tracking: "Off", rates: "On", dates: "On", sync: "On" }));
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Stores and ordering", "Order protection", "Stock control", "Dates", "Taager sync", "Prices and comparisons", "Dollar rates", "Telegram and messages", "E-mails to the store", "Tracking", "Every limit, and where it is set"]);
    for (const id of ids) {
      const box = document.querySelector(`[data-setting=${id}]`)!, seen = [...box.querySelectorAll("button, a, input, select")].filter((e) => !e.closest("[hidden]"));
      expect(seen.length, id).toBeLessThanOrEqual(2); expect(box.querySelectorAll(".btn-primary, .btn-outline").length - box.querySelectorAll("[hidden] :is(.btn-primary, .btn-outline)").length, id).toBe(1);
      expect(box.querySelectorAll("[data-state]:not(li)"), id).toHaveLength(1);
    }
    expect(document.querySelector("[data-ordering],[data-ads-switch],[data-stock-switch]")).toBeNull();
    cleanup(); vi.unstubAllGlobals(); window.sessionStorage.clear();
    stub((m) => home(m, m === "sa" ? { checkout: true } : m === "iq" ? { sync: { last_sync_at: null, max_age_hours: 72, hours_left: null, products: 0 } } : {}), answers(true)); await open("settings");
    await waitFor(() => expect(states()).toEqual({ stores: "On", prices: "On", stock: "On", protection: "On", telegram: "On", mail: "On", tracking: "On", rates: "On", dates: "On", sync: "Needs you" }));
    expect(document.querySelector("[data-setting=stores] [data-says]")!.textContent).toBe("Customers can order in Saudi Arabia.");
    cleanup(); vi.unstubAllGlobals(); window.sessionStorage.clear();
    stub(() => null); await open("settings");
    await waitFor(() => { expect(cardState("stores")).toBe("Not available"); expect(cardState("sync")).toBe("Not available"); });
  });

  it("the Orders page: nothing waiting is one line, stores are read one after another, and what could not be read is never a zero", async () => {
    const calls = stub((m) => home(m), { brain_order_status_report: (b) => ({ days: 7, products: [], status_names: [], conflicts: [], last_error: null, totals: { placed: 0 }, store: b.p_store }), brain_order_quality: () => ({ queue: [], blacklist: [], rule: {} }) });
    await open("orders");
    expect(await screen.findByText("No order is waiting for you.")).toBeInTheDocument();
    await waitFor(() => expect(calls.filter((c) => c.fn === "brain_order_status_report").map((c) => [c.body.p_store, c.body.p_days])).toEqual([...STORES.map((m) => [m, 7]), ...STORES.map((m) => [m, 90])]));
    expect([...document.querySelectorAll("[data-orders-line]")].map((l) => l.textContent)).toEqual(STORES.map((m) => NAME[m] + "Ordering is off"));
    cleanup(); vi.unstubAllGlobals(); window.sessionStorage.clear();
    stub((m) => home(m));
    await open("orders");
    expect(document.querySelector("[data-nothing-waiting]")).toBeNull();
    expect(document.querySelector("[data-held-unread]")!.textContent).toContain("not available for Saudi Arabia, UAE, Oman, Egypt, Iraq");
    expect(document.querySelector("[data-orders-line=sa]")!.textContent).toBe("Saudi Arabianot available");
  });

  it("today, money and an open case: one task, the same buttons as Telegram, a question before money, and Taager's payment (28 Dec 2026)", async () => {
    const kase = { case: "SA-C123456", store: "sa", kind: "refund", title: "Refund", todo: "Ask Taager.", source: "customer", state: "refund", opened_at: "2026-12-27T08:00:00Z", due_at: "2026-12-28T08:00:00Z", late: true, told: 1, order: "SA-1234567", order_known: true, phone_matches: true, order_state: "delivered", usd: 40,
      buttons: [{ key: "paid_all", label: "Paid back all, delivery too", ask: "Does the customer have the money in hand?" }, { key: "later", label: "Remind me tomorrow" }], messages: [{ text: "وين فلوسي؟", contact: "0500000000", at: "2026-12-27T08:00:00Z" }], log: [] };
    const calls = stub((m) => home(m), { owner_desk: () => desk({ stores: STORES.map((m) => deskStore(m, m === "sa" ? { ordering: true, orders_today: 7, on_way_orders: 3, on_way_usd: 21, earned_usd: 175.5, received_usd: 120, expected_usd: 55.5, received_30_usd: 120, last_payout: "2026-12-20" } : {})), cases_open: 1, cases_late: 1, cases: [kase] }),
      owner_case_step: (b) => (b.p_step === "later" ? { done: true, why: null } : { done: false, why: "not_paid" }), owner_payout_write: () => true, owner_desk_more: () => ({ returns: [{ store: "sa", title: "خلاط", reason: "damaged", cases: 2, open: 1, refunded_usd: 40 }], nearly_out: [{ store: "eg", title: "مروحة", taager_id: 5, pieces: 3 }] }),
      owner_refusals: (b) => ({ store: b.p_store, days: 60, judge_orders: 20, refused_limit: 30, false_limit: 20, rows: b.p_store === "sa" ? [{ kind: "city", key: "x", title: "جدة", placed: 9, confirmed: 8, delivered: 5, refused: 3 }] : [] }) });
    await open();
    const figure = (k: string) => document.querySelector(`[data-figure=${k}]`)!.textContent;
    expect(figure("orders")).toBe("Orders today73 on the way to customers"); expect([...document.querySelectorAll("[data-store-row=sa] td")].at(-1)!.textContent).toBe("7");
    expect(screen.getByText(/1 open case, 1 late: a customer or an order is waiting for you/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Show it" })).toHaveAttribute("href", "/admin/customers#cases");
    cleanup(); window.sessionStorage.clear(); await open("customers"); await waitFor(() => expect(document.querySelector("[data-case]")).not.toBeNull());
    const box = document.querySelector("[data-case='SA-C123456']")!; expect(box.textContent).toContain("Money must go back"); expect(box.textContent).toContain("وين فلوسي؟");
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    fireEvent.click(box.querySelector("[data-step=paid_all]")!); expect(confirm).toHaveBeenCalledWith("Does the customer have the money in hand?"); expect(calls.some((c) => c.fn === "owner_case_step")).toBe(false);
    confirm.mockReturnValue(true); fireEvent.click(box.querySelector("[data-step=paid_all]")!); await screen.findByText(/This order was not paid/);
    fireEvent.click(document.querySelector("[data-step=later]")!); await screen.findByText(/I write again tomorrow/);
    expect(calls.filter((c) => c.fn === "owner_case_step").map((c) => c.body)).toEqual([{ p_case: "SA-C123456", p_step: "paid_all", p_amount: null }, { p_case: "SA-C123456", p_step: "later", p_amount: null }]);
    cleanup(); window.sessionStorage.clear(); await open("orders"); await waitFor(() => expect(document.querySelector("[data-cases-elsewhere]")!.textContent).toContain("1 customer case is open"));
    const lists = document.querySelector<HTMLDetailsElement>("[data-more-lists]")!; expect(calls.some((c) => c.fn === "owner_desk_more")).toBe(false);
    lists.open = true; fireEvent(lists, new Event("toggle"));
    await waitFor(() => { for (const line of ["2 × خلاط, Saudi Arabia: broken or faulty, 1 open, $40.00 paid back", "جدة, Saudi Arabia: 3 refused, 5 delivered", "مروحة, Egypt: 3 pieces left"]) expect(lists.textContent).toContain(line); });
    confirm.mockRestore(); cleanup(); window.sessionStorage.clear(); await open("money"); vi.spyOn(window, "confirm").mockReturnValue(true);
    await waitFor(() => expect(figure("owed")).toContain("$55.50")); expect(figure("received")).toContain("$120");
    fireEvent.change(await screen.findByLabelText("Dollars"), { target: { value: "120" } }); fireEvent.submit(document.querySelector("[data-payout]")!);
    await screen.findByText("$120 written down for Saudi Arabia."); expect(calls.find((c) => c.fn === "owner_payout_write")!.body).toMatchObject({ p_store: "sa", p_usd: 120 });
    vi.restoreAllMocks();
  });

  it("Money: counts and dollars per store and together, words where nothing happened yet, no total with a store missing (30 Dec 2026)", async () => {
    const totals = (placed: number, confirmed: number, delivered: number, refused: number) => ({ totals: { placed, confirmed, delivered, refused, open: 0 } });
    const orders: Record<string, unknown> = { sa: totals(41, 33, 18, 4), ae: totals(0, 0, 0, 0), om: totals(0, 0, 0, 0), eg: totals(12, 10, 5, 0), iq: totals(0, 0, 0, 0) };
    const row = (id: string) => [...document.querySelectorAll(`[data-money-row=${id}] td`)].map((c) => c.textContent), figure = (k: string) => document.querySelector(`[data-figure=${k}]`)!.textContent;
    const money = desk({ stores: STORES.map((m) => deskStore(m, m === "sa" ? { ordering: true, earned_usd: 175.5, received_usd: 120, received_30_usd: 0, expected_usd: 55.5, last_payout: "2026-12-20", on_way_usd: 21, no_cost: 2 } : m === "eg" ? { ordering: true, earned_usd: 58.4, expected_usd: 58.4 } : {})) });
    const calls = stub((m) => home(m), { owner_desk: () => money, brain_order_status_report: (b) => orders[b.p_store] });
    await open("money"); await waitFor(() => expect(row("orders-all")).toEqual(["53", "43", "23", "4"]));
    expect(calls.filter((c) => c.fn === "brain_order_status_report").map((c) => [c.body.p_store, c.body.p_days])).toEqual(STORES.map((m) => [m, 365]));
    expect(figure("expected")).toContain("$234"); expect(figure("received")).toContain("$120"); expect(figure("received")).toContain("20 Dec 2026"); expect(figure("owed")).toContain("$114");
    expect(row("sa")).toEqual(["$176", "$120", "$55.50"]); expect(row("eg")).toEqual(["$58.40", "–", "$58.40"]); expect(row("ae")).toEqual(["Nothing yet"]);
    expect(row("orders-sa")).toEqual(["41", "33", "18", "4"]); expect(row("orders-ae")).toEqual(["Ordering is off"]);
    expect(document.querySelector("[data-on-way]")!.textContent).toContain("$21.00"); expect(document.querySelector("[data-no-cost]")!.textContent).toBe("2 orders are not counted: the profit is not known yet.");
    // Before the first order: words, and not one zero.
    cleanup(); vi.unstubAllGlobals(); window.sessionStorage.clear(); stub((m) => home(m), { brain_order_status_report: () => totals(0, 0, 0, 0) });
    await open("money"); await waitFor(() => expect(document.querySelector("[data-no-orders]")!.textContent).toBe("No orders yet. Ordering is off in every store."));
    expect(figure("expected")).toContain("No delivered orders yet"); expect(figure("received")).toContain("Nothing written down yet"); expect(figure("owed")).toContain("Nothing yet");
    expect(document.querySelector("[data-owner-money]")!.textContent).not.toMatch(/\$0|\b0\b/);
    // One store could not be read: it says so, and there is no total.
    cleanup(); vi.unstubAllGlobals(); window.sessionStorage.clear(); stub((m) => home(m), { owner_desk: () => money, brain_order_status_report: (b) => (b.p_store === "om" ? null : orders[b.p_store]) });
    await open("money"); await waitFor(() => expect(row("orders-all")).toEqual(["not available"])); expect(row("orders-om")).toEqual(["not available"]); expect(row("orders-sa")[0]).toBe("41");
  });

  it("Home never says that nothing needs the owner while an order has not reached the order site (30 Dec 2026)", async () => {
    stub((m) => home(m), { owner_orders_waiting: () => [{ store: "sa", order: "SA-1000007", at: new Date(Date.now() - 3 * 3600e3).toISOString(), ends_at: new Date(Date.now() + 100 * 3600e3).toISOString(), next_at: null, tries: 3, why: "connector_503", usd: 20, items: [], stopping: false }] });
    await open(); expect(await screen.findByText(/1 order is not at the order site yet/)).toBeInTheDocument(); expect(document.querySelector("[data-nothing-to-do]")).toBeNull();
    expect(screen.getByRole("link", { name: "Show it" })).toHaveAttribute("href", "/admin/orders#not-sent");
    cleanup(); window.sessionStorage.clear(); await open("orders"); expect(await screen.findByText(/Saudi Arabia, SA-1000007/)).toBeInTheDocument(); expect(document.querySelector("[data-nothing-waiting]")).toBeNull();
  });

  it("Orders, the tools: settle Taager's words, correct an order, unblock a customer, orders by product; Cancel writes nothing (30 Dec 2026)", async () => {
    const totals = { placed: 3, confirmed: 3, shipped: 2, delivered: 1, refused: 1, cancelled: 0, no_answer: 0, returned: 0, open: 1, delivered_profit_usd: 9.5, delivered_without_cost: 0 }, key = "a".repeat(64);
    const report = (b: Record<string, any>) => ({ store: b.p_store, days: b.p_days, min_orders: 5, totals, conflicts: [], last_read: null, last_error: null, products: b.p_store === "ae" && b.p_days === 30 ? [{ ...totals, sku: "QA1", title: "منتج تجريبي", enough: false }] : [],
      status_names: b.p_days === 90 && b.p_store !== "iq" ? [{ raw_status: "taager-odd", orders: 2, status: null, guess: "shipped", basis: null, note: null }, { raw_status: "completed", orders: 1, status: "delivered", guess: null, basis: null, note: null }] : [] });
    const calls = stub((m) => home(m), { brain_order_status_report: report, brain_order_quality: (b) => ({ queue: [], blacklist: b.p_store === "eg" ? [{ customer: "c41f", key, undelivered_90d: 2, last_at: "", delivered_all_time: 1 }] : [], rule: {} }),
      brain_order_status_map_set: () => ({}), brain_order_status_correct: () => ({}), brain_customer_unblock: () => true });
    const wrote = () => calls.filter((c) => /map_set|status_correct|unblock/.test(c.fn)), confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    await open("orders");
    // One word from four stores is one question, with our guess chosen; a word that is settled is not asked again.
    const name = await waitFor(() => { const n = document.querySelectorAll("[data-status-name]"); expect(n).toHaveLength(1); return n[0] as HTMLElement; });
    expect(name.textContent).toContain("taager-odd · 8 orders, our guess: On the way"); expect(document.querySelector("[data-nothing-waiting]")).toBeNull();
    fireEvent.click(within(name).getByRole("button", { name: "Save" })); expect(String(confirm.mock.calls[0]![0])).toMatch(/in all five stores/); expect(wrote()).toEqual([]);
    confirm.mockReturnValue(true); fireEvent.change(within(name).getByRole("combobox"), { target: { value: "delivered" } }); fireEvent.click(within(name).getByRole("button", { name: "Save" }));
    await screen.findByText(/"taager-odd" now means: Delivered and paid/); expect(wrote().at(-1)!.body).toEqual({ p_raw_status: "taager-odd", p_status: "delivered", p_note: null });
    const tool = (id: string) => document.querySelector<HTMLDetailsElement>(`[data-tool=${id}]`)!;
    await waitFor(() => expect(screen.getByRole("button", { name: "Refresh" })).toBeEnabled());
    const form = tool("correct").querySelector("form")!, set = (n: string, value: string) => fireEvent.change(form.querySelector(`[name=${n}]`)!, { target: { value } });
    set("store", "ae"); set("order", "AE-1000001"); set("status", "refused"); set("reason", "test order"); fireEvent.submit(form);
    await waitFor(() => expect(wrote().at(-1)!.body).toEqual({ p_store: "ae", p_order: "AE-1000001", p_status: "refused", p_reason: "test order" }));
    tool("products").open = true; fireEvent(tool("products"), new Event("toggle"));
    fireEvent.change(await waitFor(() => { const s = tool("products").querySelector("select"); if (!s) throw Error("closed"); return s; }), { target: { value: "ae" } });
    await waitFor(() => expect(document.querySelector("[data-by-product=QA1]")!.textContent).toBe("منتج تجريبي3 placed · 1 delivered · 1 refused · $9.50 profit"));
    cleanup(); window.sessionStorage.clear(); await open("customers"); await waitFor(() => expect(document.querySelector("[data-blocked]")).not.toBeNull());
    expect(tool("blocked").textContent).toContain("Egypt, customer c41f: 2 not received in 90 days, 1 received"); fireEvent.click(within(tool("blocked")).getByRole("button", { name: "Unblock", hidden: true }));
    await waitFor(() => expect(wrote().at(-1)).toMatchObject({ fn: "brain_customer_unblock", body: { p_store: "eg", p_phone_hash: key } })); confirm.mockRestore();
  });

  it("Settings, the tools per store: the order link, Taager discounts proven, Taager's rules; each asks first (30 Dec 2026)", async () => {
    let proven = false; const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const calls = stub((m) => home(m), { woo_connection_status: (b) => ({ connected: b.p_store === "ae", site_url: `https://ops-${b.p_store}.example.test` }), brain_offers_list: (b) => (b.p_store === "iq" ? [] : [{ id: "o", taager_discounts_proven: proven }]), brain_set_discounts_proven: (b) => (proven = b.p_proven) });
    await open("settings"); await openCard("stores"); await openCard("sync");
    const tool = (id: string) => within(document.querySelector<HTMLElement>(`[data-tool=${id}]`)!), choose = (id: string, m: string) => fireEvent.change(tool(id).getAllByRole("combobox", { hidden: true })[0]!, { target: { value: m } });
    expect(calls.some((c) => /woo_|offers_list/.test(c.fn))).toBe(false); // read only when a store is chosen
    choose("order-link", "ae"); await waitFor(() => expect(document.querySelector("[data-order-link=ae]")!.textContent).toBe("Linked to ops-ae.example.test."));
    choose("order-link", "sa"); await waitFor(() => expect(document.querySelector("[data-order-link=sa]")!.textContent).toBe("Not linked to ops-sa.example.test."));
    fireEvent.click(document.querySelector("[data-connect-woo]")!); expect(String(confirm.mock.calls[0]![0])).toMatch(/Saudi Arabia/); expect(calls.some((c) => c.fn === "woo_connect_start")).toBe(false);
    // A store without an offer does not say whether it is proven: the page does not guess.
    choose("proven", "iq"); await waitFor(() => expect(document.querySelector("[data-proven=iq]")!.textContent).toBe("Now: not available."));
    choose("proven", "ae"); await waitFor(() => expect(document.querySelector("[data-proven=ae]")!.textContent).toBe("Now: not proven."));
    const yes = () => tool("proven").getByRole("button", { name: "Yes, proven", hidden: true }); fireEvent.click(yes()); expect(String(confirm.mock.calls.at(-1)![0])).toMatch(/can lose money/); expect(calls.some((c) => c.fn === "brain_set_discounts_proven")).toBe(false);
    confirm.mockReturnValue(true); fireEvent.click(yes()); await waitFor(() => expect(document.querySelector("[data-proven=ae]")!.textContent).toBe("Now: proven.")); expect(calls.find((c) => c.fn === "brain_set_discounts_proven")!.body).toEqual({ p_store: "ae", p_proven: true });
    choose("rules", "om"); expect(await screen.findByText("Taager's rules for this market")).toBeInTheDocument(); confirm.mockRestore();
  });

  it("Home: an order Taager cannot fill and what sells too fast are tasks that lead to Orders; a half sync is run again (30 Dec 2026)", async () => {
    const stock = (store: string, x: Record<string, unknown> = {}) => ({ store, on: true, note: true, taken: "shipped", proven: true, read_at: null, closed: 0, low: 0, products: [], unfilled: [], ...x });
    stub((m) => home(m, { checkout: true }), { brain_order_quality: () => ({ queue: [], blacklist: [] }), owner_stock_block: () => STORES.map((m) => stock(m, m === "sa" ? { unfilled: [{ store: "sa", order: "SA-1", at: "", close: true, products: ["x"], similar: null }], products: [{ slug: "a", title: "x", step: "low", today: 84, fast: true, pieces_left: 5, locked: null }] } : {})),
      owner_sync_state: () => STORES.map((m) => ({ store: m, at: new Date().toISOString(), ok: m !== "iq", open: true, shown: 290, why: m === "iq" ? { old_sync: 80 } : {}, resting: {} })) });
    await open();
    await waitFor(() => expect([...document.querySelectorAll("[data-task]")].map((t) => t.querySelector("p")!.textContent)).toEqual([
      "Now. Taager cannot fill 1 order (Saudi Arabia): tell the customer. The message is ready.", expect.stringMatching(/^Now\. Run the Taager sync again\. Iraq: /), "Now. 1 product sells fast (Saudi Arabia): ask Taager to lock pieces for you."]));
    expect([...document.querySelectorAll("[data-task] a.btn-primary")].map((a) => a.getAttribute("href"))).toEqual(["/admin/orders#stock", "https://taager.com/iq", "/admin/orders#stock"]);
    expect(document.querySelector("[data-for-claude]")).toBeNull();
  });

  it("before the database update the new parts say when they come, and the rest works", async () => {
    stub((m) => home(m)); const inner = globalThis.fetch;
    vi.stubGlobal("fetch", vi.fn(async (u: URL | string, i?: RequestInit) => (String(u).endsWith("/owner_desk") ? Response.json({ code: "PGRST202", message: "x" }, { status: 404 }) : inner(u as string, i))));
    await open();
    expect(document.querySelector("[data-figure=cash]")!.textContent).toContain("Available after"); expect(screen.getByText("Nothing needs you today. Enjoy your day.")).toBeInTheDocument(); expect(document.querySelector("[data-cases]")).toBeNull();
  });

  it("says whether the five stores show what Taager has, and why not (28 Dec 2026)", async () => {
    const check = (store: string, why: Record<string, number> = {}) => ({ store, at: new Date(Date.now() - 2 * 3600e3).toISOString(), ok: !Object.keys(why).length, open: true, shown: 290, why, resting: { out_of_stock: 4 } });
    stub((m) => home(m), { owner_sync_state: () => STORES.map((m) => check(m)) });
    await open(); expect(document.querySelector("[data-for-claude]")).toBeNull();
    cleanup(); window.sessionStorage.clear(); await open("settings"); await openCard("sync"); await waitFor(() => expect(document.querySelector('[data-in-sync="yes"]')).not.toBeNull());
    expect(document.querySelector('[data-in-sync="yes"]')!.textContent).toBe("All in sync with Taager · checked 2 hours ago");
    cleanup(); vi.unstubAllGlobals(); window.sessionStorage.clear();
    stub((m) => home(m), { owner_sync_state: () => STORES.map((m) => check(m, m === "eg" ? { out_shown: 1, old_sync: 72 } : {})) });
    await open(); expect(document.querySelector("[data-for-claude]")).not.toBeNull();
    cleanup(); window.sessionStorage.clear(); await open("settings"); await openCard("sync"); await waitFor(() => expect(cardState("sync")).toBe("Needs you"));
    expect(document.querySelector('[data-in-sync="no"]')!.textContent).toBe("Not in sync with Taager · checked 2 hours agoEgypt: 1 product still shown that Taager has out of stock; the last full sync is 3 days old; run the sync.Tell Claude.");
  });

  it("a missing product is a task only while Taager's latest full sync still has it, and only those ids are copied", async () => {
    const site = { checked_at: "", ok: false, missing: ["A", "B", "C"], hidden: 3, refused: false, detail: null, hooks: { ok: true, active: 1 } };
    const written: string[] = []; vi.stubGlobal("navigator", Object.assign(Object.create(window.navigator), { clipboard: { writeText: async (t: string) => { written.push(t); } } }));
    const calls = stub((m) => home(m, m === "sa" || m === "eg" ? { order_site: site } : {}), { owner_missing_products: (b) => ({ store: b.p_store, to_add: b.p_store === "sa" ? 1 : 0, gone: 2, gone_ids: [102, 103] }), "yawmiyati-brain": () => ({ ids: [101, 102, 103], total: 9, missing: 3, site_read: true }) });
    await open();
    expect(calls.filter((c) => c.fn === "owner_missing_products").map((c) => c.body.p_store)).toEqual(["sa", "eg"]);
    expect(document.querySelectorAll("[data-task=missing]")).toHaveLength(1);
    expect(screen.getByText(/Saudi Arabia: 1 product is missing/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Copy block" }));
    await waitFor(() => expect(written).toEqual(["ym:sa:101"]));
  });

  it("ordering: asks first, says why it was refused, and before the update says when it comes; the alert is off", async () => {
    const confirm = vi.fn((_q?: string) => false); vi.stubGlobal("confirm", confirm);
    let answer: () => Response = () => Response.json({ code: "PGRST202", message: "Could not find the function" }, { status: 404 });
    const calls = stub((m) => home(m)), inner = globalThis.fetch;
    vi.stubGlobal("fetch", vi.fn(async (u: URL | string, i?: RequestInit) => { const fn = String(u).split("/").pop()!; if (/^(brain_set_checkout|owner_alert_status|yawmiyati-owner)$/.test(fn)) { calls.push({ fn, body: JSON.parse(String(i?.body)) }); return answer(); } return inner(u as string, i); }));
    await open("settings"); await openCard("telegram"); await openCard("stores");
    await waitFor(() => expect(document.querySelector("[data-order-alert]")!.textContent).toContain("Available after the next update"));
    await waitFor(() => expect(document.querySelector("[data-ordering=eg]")).not.toBeNull());
    const start = document.querySelector<HTMLButtonElement>("[data-ordering=eg]")!; expect(start.textContent).toBe("Start ordering");
    fireEvent.click(start); expect(confirm.mock.calls[0]![0]).toMatch(/START ordering in Egypt\?[\s\S]*Real customers/); expect(calls.some((c) => c.fn === "brain_set_checkout")).toBe(false);
    confirm.mockReturnValue(true); fireEvent.click(start);
    await screen.findByText(/Nothing was changed\. Available after the next update\./);
    answer = () => Response.json({ message: "taager_not_listening" }, { status: 400 });
    await waitFor(() => expect(start).toBeEnabled()); fireEvent.click(start);
    await screen.findByText(/Taager is not linked to this store's order site/);
    // Stock control is off in this store: the database refuses, and the page says what to do first.
    answer = () => Response.json({ message: "stock_control_off" }, { status: 400 });
    await waitFor(() => expect(start).toBeEnabled()); fireEvent.click(start);
    await screen.findByText("Ordering was not started: stock control is off in this store. Switch it on under Stock control first, then start ordering.");
    answer = () => Response.json({ message: "taager_offers_not_confirmed: quantity, sale" }, { status: 400 });
    await waitFor(() => expect(start).toBeEnabled()); fireEvent.click(start);
    await screen.findByText(/Taager's offers in this store are not confirmed by a test order yet/);
    expect(calls.filter((c) => c.fn === "brain_set_checkout").map((c) => c.body)).toEqual(Array(4).fill({ p_store: "eg", p_enabled: true }));
  });

  it("the Live link is on from the start and imports a mocked Taager tab's sync for all five countries, with the acknowledgement", async () => {
    const calls = stub((m) => home(m));
    window.location.hash = "#taager-link"; // as the bookmark opens the page
    await open();
    const box = screen.getByRole("checkbox", { name: "Live link with the Taager tab" }) as HTMLInputElement;
    expect(box.checked).toBe(true);
    const list = screen.getByRole("list", { name: "Received per country" });
    expect(within(list).getAllByText("Waiting")).toHaveLength(5);
    // Another website is ignored: nothing is imported and it gets no answer.
    const stranger = { postMessage: vi.fn() };
    window.dispatchEvent(new MessageEvent("message", { origin: "https://taager.com.evil.example", data: { type: "ym-taager-sync", file: syncFile("x") }, source: stranger as unknown as Window }));
    for (const [n, origin] of [["run-1", "https://taager.com"], ["run-2", "https://www.taager.com"]] as const) {
      const tab = { postMessage: vi.fn() };
      const before = calls.length;
      window.dispatchEvent(new MessageEvent("message", { origin, data: { type: "ym-taager-sync", file: syncFile(n) }, source: tab as unknown as Window }));
      await waitFor(() => expect(tab.postMessage).toHaveBeenCalled(), { timeout: 4000 });
      const [ack, target] = tab.postMessage.mock.calls[0]!;
      expect(target).toBe(origin);
      expect(ack).toMatchObject({ type: "ym-taager-ack", ok: true });
      for (const m of STORES) expect(String(ack.message)).toContain(`${NAME[m]}: 2 products`);
      const mine = calls.slice(before);
      expect(mine.filter((c) => c.fn === "taager_import_begin").map((c) => [c.body.p_store, c.body.p_meta.is_full])).toEqual(STORES.map((m) => [m, true]));
      expect(mine.filter((c) => c.fn === "taager_import_finish").map((c) => c.body.p_store)).toEqual([...STORES]);
    }
    expect(stranger.postMessage).not.toHaveBeenCalled();
    await waitFor(() => expect(within(list).getAllByText(/^Received \d\d:\d\d/)).toHaveLength(5));
    // The same run sent twice is answered without importing again.
    const again = { postMessage: vi.fn() }, n = calls.length;
    window.dispatchEvent(new MessageEvent("message", { origin: "https://taager.com", data: { type: "ym-taager-sync", file: syncFile("run-2") }, source: again as unknown as Window }));
    await waitFor(() => expect(again.postMessage).toHaveBeenCalledWith({ type: "ym-taager-ack", ok: true, message: "already imported" }, "https://taager.com"));
    expect(calls.slice(n).some((c) => c.fn.startsWith("taager_import"))).toBe(false);
    // Unticked, nothing is received.
    fireEvent.click(box);
    const off = { postMessage: vi.fn() }, k = calls.length;
    window.dispatchEvent(new MessageEvent("message", { origin: "https://taager.com", data: { type: "ym-taager-sync", file: syncFile("run-3") }, source: off as unknown as Window }));
    await new Promise((r) => setTimeout(r, 50));
    expect(off.postMessage).not.toHaveBeenCalled(); expect(calls.slice(k).some((c) => c.fn.startsWith("taager_import"))).toBe(false);
    expect(screen.getByText(/^Off: nothing the Taager tab sends is received/)).toBeInTheDocument();
  });

  const withLists = (id: string) => ({ ...syncFile(id), sections: { sa: { best_seller: { state: "read", complete: true, read_at: "2026-12-29T14:00:00Z", skus: ["QASA1"] }, "list:discount-on-quantities": { state: "read", complete: true, read_at: "2026-12-29T14:10:00Z", skus: Array.from({ length: 2930 }, (_, i) => "Q" + i) } } } });
  const tell = (file: unknown) => { const tab = { postMessage: vi.fn() }; window.dispatchEvent(new MessageEvent("message", { origin: "https://taager.com", data: { type: "ym-taager-sync", file }, source: tab as unknown as Window })); return tab; };

  it("one list that is not stored: the tab is told no and which, the database hears it, and the next sending gets another chance", async () => {
    let broken = true;
    const calls = stub((m) => home(m), { taager_sections_import: () => ({ best_seller: 1, "list:discount-on-quantities": broken ? "failed: too long" : 2930 }) });
    await open();
    const tab = tell(withLists("lists-1"));
    await waitFor(() => expect(tab.postMessage).toHaveBeenCalled(), { timeout: 4000 });
    const ack = tab.postMessage.mock.calls[0]![0];
    expect(ack).toMatchObject({ type: "ym-taager-ack", ok: false });
    expect(ack.error).toContain("Saudi Arabia: quantity discounts (too long)"); expect(ack.error).not.toContain("best sellers");
    expect(await screen.findByText(/Not everything was stored: .*quantity discounts/)).toBeInTheDocument();
    expect(calls.find((c) => c.fn === "taager_sync_parts")!.body).toEqual({ p_store: "sa", p_parts: { best_seller: true, "list:discount-on-quantities": false } });
    broken = false;
    const again = tell(withLists("lists-1"));
    await waitFor(() => expect(again.postMessage).toHaveBeenCalled(), { timeout: 4000 });
    expect(again.postMessage.mock.calls[0]![0]).toMatchObject({ ok: true });
    expect(calls.filter((c) => c.fn === "taager_sync_parts").at(-1)!.body.p_parts).toEqual({ best_seller: true, "list:discount-on-quantities": true });
    await waitFor(() => expect(screen.queryByText(/Not everything was stored/)).toBeNull());
  });

  it("a downloaded file that was imported before still brings its lists, and no product", async () => {
    let why = "already_imported";
    const calls = stub((m) => home(m), { taager_sections_import: () => ({ best_seller: 1, "list:discount-on-quantities": 2930 }) });
    const inner = globalThis.fetch;
    vi.stubGlobal("fetch", vi.fn(async (url: URL | string, init?: RequestInit) => String(url).includes("taager_import_begin") ? Response.json({ message: why }, { status: 400 }) : inner(url as URL, init)));
    await open();
    const choose = (id: string) => fireEvent.change(screen.getByLabelText("Upload a file instead"), { target: { files: [new File([JSON.stringify(withLists(id))], "taager-sync-all.json", { type: "application/json" })] } });
    choose("f1");
    expect(await screen.findByText(/Saudi Arabia: nothing changed \(this file was imported before\).*quantity discounts 2930/)).toBeInTheDocument();
    expect(calls.some((c) => c.fn === "taager_import_rows")).toBe(false);
    expect(calls.find((c) => c.fn === "taager_sections_import")!.body.p_sections["list:discount-on-quantities"].skus).toHaveLength(2930);
    expect(calls.filter((c) => c.fn === "taager_sync_parts")).toHaveLength(1);
    // Older than the last sync: its dated lists are offered (the database keeps the newer ones), and it says nothing about that sync.
    why = "older_than_last_sync"; choose("f2");
    expect(await screen.findByText(/Saudi Arabia: nothing changed \(a newer sync is already in\)/)).toBeInTheDocument();
    expect(calls.filter((c) => c.fn === "taager_sections_import")).toHaveLength(2);
    expect(calls.filter((c) => c.fn === "taager_sync_parts")).toHaveLength(1);
  });

  it("says the Taager tab why a sync was not stored", async () => {
    stub((m) => home(m), { taager_import_begin: () => { throw Error("boom"); } });
    await open();
    const tab = { postMessage: vi.fn() };
    window.dispatchEvent(new MessageEvent("message", { origin: "https://taager.com", data: { type: "ym-taager-sync", file: syncFile("bad") }, source: tab as unknown as Window }));
    await waitFor(() => expect(tab.postMessage).toHaveBeenCalled(), { timeout: 4000 });
    expect(tab.postMessage.mock.calls[0]![0]).toMatchObject({ type: "ym-taager-ack", ok: false });
    expect(await screen.findByText(/The sync was not stored/)).toBeInTheDocument();
  });

  it("copies missing products as blocks of at most 50, and keeps technical trouble to one line for Claude", async () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    const calls = stub((m) => (m === "om" ? null : home(m, m === "eg" ? { order_site: { checked_at: "", ok: false, missing: Array.from({ length: 70 }, (_, i) => "S" + i), hidden: 70, refused: false, detail: null, hooks: { ok: true, active: 1 } } } : {})),
      { "yawmiyati-brain": (b) => (b.action === "pick_list" ? { ids: Array.from({ length: 70 }, (_, i) => 500 + i), total: 290, missing: 70, site_read: true } : {}) });
    await open();
    expect(screen.getByText(/Egypt: 70 products are missing from the order site/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "taager.com/eg" })).toHaveAttribute("href", "https://taager.com/eg");
    fireEvent.click(screen.getByRole("button", { name: "Copy block" }));
    await screen.findByText(/Egypt: block 1 of 2 copied/);
    expect(String(writeText.mock.calls[0]![0])).toMatch(/^ym:eg:500(,\d+){49}$/);
    fireEvent.click(screen.getByRole("button", { name: "Copy block 2 of 2" }));
    await screen.findByText(/Egypt: block 2 of 2 copied.*That was the last block/);
    expect(String(writeText.mock.calls[1]![0]).split(",")).toHaveLength(20);
    expect(calls.filter((c) => c.fn === "yawmiyati-brain")).toHaveLength(1);
    // Oman could not be read: "not available", one line for Claude, no technical text on the page.
    expect([...document.querySelectorAll("[data-store-row=om] td")].map((c) => c.textContent)).toEqual(["not available", "", ""]);
    expect(document.body.textContent).not.toMatch(/statement timeout/);
    fireEvent.click(screen.getByRole("button", { name: "Copy for Claude" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(3));
    expect(String(writeText.mock.calls[2]![0])).toMatch(/Oman: the store's status could not be read/);
  });

  it("the night of 26 December: three stores with missing products are three tasks and no line for Claude", async () => {
    const missing: Partial<Record<string, string[]>> = { sa: ["QA-1", "QA-2"], om: ["QA-3"], eg: ["QA-4"] };
    stub((m) => { const list = missing[m]; if (!list) return home(m);
      const detail = `${list.length} product(s) not on the order site, hidden until they are (${list.join(", ")}): run Taager add all`;
      return home(m, { order_site: { checked_at: "", ok: false, missing: list, hidden: list.length, refused: false, detail, hooks: { ok: true, active: 1, detail: "1 active Taager order hook" } },
        health: { checked_at: "", trigger: "schedule", ok: false, results: [{ name: "nightly order_site", ok: false, detail: `failed: ${detail}; 1 active Taager order hook`, cost_microusd: 0, ms: 0 }] } }); });
    await open();
    expect(document.querySelectorAll("[data-task=missing]")).toHaveLength(3);
    expect(screen.getAllByText(/Hidden from shoppers until added\./)).toHaveLength(3);
    expect(document.querySelector("[data-task=missing]")!.textContent).toMatch(/on taager\.com\/sa\. Hidden from shoppers until added\./);
    expect(document.querySelector("[data-for-claude]")).toBeNull();
  });

  it("after launch shows the open store, the week's orders and a held order; Settings asks before it changes anything", async () => {
    const report = { store: "eg", days: 7, min_orders: 5, refused_parcel_cost_usd: null, products: [], status_names: [], conflicts: [], last_read: null, last_error: null,
      totals: { placed: 41, confirmed: 33, shipped: 27, delivered: 18, refused: 4, cancelled: 0, no_answer: 0, returned: 1, open: 18, delivered_profit_usd: 58.4, delivered_without_cost: 0 } };
    const calls = stub((m) => home(m, { checkout: m === "eg" }), { brain_order_status_report: () => report,
      brain_order_quality: () => ({ queue: [{ id: "q1", order_ref: "EG-1", reasons: ["duplicate_order"], summary: {}, created_at: "", customer: "c1", undelivered_90d: 0 }], blacklist: [], rule: { window_days: 90, confirm_at: 1, refuse_at: 2 } }), brain_set_release: () => true });
    await open();
    expect(screen.getByText(/Egypt: 1 order is held and needs your decision/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Show it" })).toHaveAttribute("href", "/admin/orders");
    expect([...document.querySelectorAll("[data-store-row=eg] td")].map((c) => c.textContent)).toEqual(["Open", "290", "0"]); // the profit per store is on the Money page now, tested there
    expect(calls.find((c) => c.fn === "brain_order_status_report")!.body).toMatchObject({ p_store: "eg", p_days: 7 });
    expect(calls.filter((c) => c.fn === "brain_order_status_report")).toHaveLength(1);
    cleanup(); window.sessionStorage.clear(); await open("orders");
    await waitFor(() => expect([...document.querySelector("[data-orders-line=eg]")!.children].map((c) => c.textContent)).toEqual(["Egypt", "41", "18", "18", "4"]));
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    fireEvent.click(screen.getAllByRole("button", { name: "Send to Taager" })[0]!);
    cleanup(); window.sessionStorage.clear(); await open("settings"); await openCard("stores");
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Hide store" })).toHaveLength(5));
    fireEvent.click(screen.getAllByRole("button", { name: "Hide store" })[0]!);
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(String(confirm.mock.calls[1]![0])).toMatch(/^Hide the Saudi Arabia store\?/);
    expect(calls.some((c) => /set_release|queue_decide/.test(c.fn))).toBe(false);
    confirm.mockReturnValue(true);
    fireEvent.click(screen.getAllByRole("button", { name: "Hide store" })[0]!);
    await waitFor(() => expect(calls.find((c) => c.fn === "brain_set_release")?.body).toEqual({ p_store: "sa", p_enabled: false }));
    confirm.mockRestore();
  });
});
