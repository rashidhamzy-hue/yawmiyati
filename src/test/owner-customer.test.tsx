import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { OwnerCustomer, customerProblem, money } from "@/components/owner/OwnerCustomer";
import { OwnerPageError, type CustomerPage } from "@/lib/store/owner-pages-client";
import type { MarketCode } from "@/lib/store/markets";
import { ownerCustomer } from "../../supabase/functions/_shared/customer/owner-page";
import { sealCustomer } from "../../supabase/functions/_shared/customer/record";
import { sealingKey } from "../../supabase/functions/_shared/crypto/sealed";
import { phoneHash } from "../../supabase/functions/_shared/learn/woo-orders";

/** The owner's customer page (31 Dec 2026): one customer, by phone or order number; the database decides who is an owner. Invented people. */
const KEY = sealingKey(btoa(String.fromCharCode(...Array.from({ length: 32 }, (_, i) => i * 7 + 3))))!, HASH_KEY = "h".repeat(40);
const SARA = { name: "سارة أحمد", phone: "966512345678", region: "الرياض", city: "الرياض", address: "حي الورود، شارع 5" };
afterEach(cleanup);

describe("the function's part", () => {
  const db = (answer: (fn: string, args: Record<string, unknown>) => unknown) => { const asked: [string, Record<string, unknown>][] = []; return { asked, asOwner: async (fn: string, args: Record<string, unknown>) => { asked.push([fn, args]); return answer(fn, args); } }; };
  it("turns the phone into the code orders are stored with, asks the database as the owner, and opens her details for this one answer", async () => {
    const hash = await phoneHash("966512345678", HASH_KEY), box = await sealCustomer(SARA, "sa", hash, KEY);
    const d = db(() => ({ found: true, hash, record: { id: "11111111-2222-3333-4444-555555555555", box, note_box: null, first_order_at: "2027-01-20T09:00:00+00:00", last_order_at: "2027-02-01T09:00:00+00:00", delete_asked_at: null, emptied_at: null, marketing_phone: false },
      orders: [{ order: "SA-8100001" }], cases: [], ticks: [], refused_90d: 2, under_way: 0, let_order_again_at: null }));
    const page = await ownerCustomer({ asOwner: d.asOwner, hashKey: HASH_KEY, recordKey: KEY }, { action: "customer", store: "sa", phone: "٠٥١٢ ٣٤٥ ٦٧٨" });
    expect(d.asked).toEqual([["owner_customer", { p_store: "sa", p_phone_hash: hash }]]);
    expect(JSON.stringify(d.asked)).not.toContain("512345678");
    expect(page).toMatchObject({ found: true, details: SARA, details_why: null, refused_90d: 2, record: "11111111-2222-3333-4444-555555555555" });
    // The code and the boxes stay in the function.
    expect(JSON.stringify(page)).not.toContain(hash); expect(JSON.stringify(page)).not.toContain(box); expect(page).not.toHaveProperty("hash");
  });
  it("by order number: the number as the store writes it; an emptied record says so; a box that does not open is not shown as empty", async () => {
    const hash = "a".repeat(64);
    const d = db((_f, a) => ({ found: true, hash, record: { id: "11111111-2222-3333-4444-555555555555", box: a["p_order_number"] === "SA-8100002" ? "v1.00000000.AAAAAAAAAAAAAAAA." + "x".repeat(40) : null, note_box: null, emptied_at: "2027-08-01T00:00:00+00:00" }, orders: [], cases: [], ticks: [], refused_90d: 0, under_way: 0 }));
    const deps = { asOwner: d.asOwner, hashKey: HASH_KEY, recordKey: KEY };
    expect(await ownerCustomer(deps, { action: "customer", store: "sa", order: "sa 8100001" })).toMatchObject({ found: true, details: null, details_why: "emptied", emptied_at: "2027-08-01T00:00:00+00:00" });
    expect(d.asked[0]).toEqual(["owner_customer", { p_store: "sa", p_order_number: "SA-8100001" }]);
    expect(await ownerCustomer(deps, { action: "customer", store: "sa", order: "SA-8100002" })).toMatchObject({ found: true, details: null, details_why: "unreadable" });
  });
  it("refuses, without asking the database: no store, both or neither of phone and order, a phone of another country, no key", async () => {
    const d = db(() => ({ found: false })), deps = { asOwner: d.asOwner, hashKey: HASH_KEY, recordKey: KEY };
    expect(await ownerCustomer(deps, { action: "customer", store: "xx", phone: "0512345678" })).toEqual({ error: "bad_request" });
    expect(await ownerCustomer(deps, { action: "customer", store: "sa" })).toEqual({ error: "bad_request" });
    expect(await ownerCustomer(deps, { action: "customer", store: "sa", phone: "0512345678", order: "SA-8100001" })).toEqual({ error: "bad_request" });
    expect(await ownerCustomer(deps, { action: "customer", store: "sa", phone: "01012345678" })).toEqual({ error: "bad_phone" });
    expect(await ownerCustomer(deps, { action: "customer", store: "sa", order: "AE-8100001" })).toEqual({ error: "bad_order" });
    expect(await ownerCustomer({ ...deps, recordKey: null }, { action: "customer", store: "sa", phone: "0512345678" })).toEqual({ error: "no_key" });
    expect(await ownerCustomer(deps, { action: "everybody" })).toBeNull();
    expect(d.asked).toEqual([]);
    expect(await ownerCustomer(deps, { action: "customer", store: "sa", phone: "0512345678" })).toEqual({ found: false });
  });
  it("lets the database's refusal through: a stranger gets nothing", async () => {
    const deps = { asOwner: async () => { throw new Error("unauthorized"); }, hashKey: HASH_KEY, recordKey: KEY };
    await expect(ownerCustomer(deps, { action: "customer", store: "sa", phone: "0512345678" })).rejects.toThrow("unauthorized");
    await expect(ownerCustomer(deps, { action: "customer_note", store: "sa", record: "11111111-2222-3333-4444-555555555555", note: "x" })).rejects.toThrow("unauthorized");
  });
  it("seals the note before the database sees it, and reads it back; an empty note takes it away", async () => {
    const id = "11111111-2222-3333-4444-555555555555"; let kept: unknown = "none";
    const d = db((fn, a) => { if (fn === "owner_customer_note") { kept = a["p_note_box"]; return true; } return { found: true, hash: "a".repeat(64), record: { id, box: null, note_box: kept }, orders: [], cases: [], ticks: [] }; });
    const deps = { asOwner: d.asOwner, hashKey: HASH_KEY, recordKey: KEY };
    expect(await ownerCustomer(deps, { action: "customer_note", store: "sa", record: id, note: " call after five " })).toEqual({ saved: true });
    expect(String(kept)).toMatch(/^v1\.[0-9a-f]{8}\./); expect(String(kept)).not.toContain("five");
    expect(await ownerCustomer(deps, { action: "customer", store: "sa", order: "SA-8100001" })).toMatchObject({ note: "call after five" });
    await ownerCustomer(deps, { action: "customer_note", store: "sa", record: id, note: "  " }); expect(kept).toBeNull();
    expect(await ownerCustomer(deps, { action: "customer_note", store: "sa", record: id, note: "x".repeat(501) })).toEqual({ error: "bad_request" });
    expect(await ownerCustomer(deps, { action: "customer_note", store: "sa", record: "all", note: "x" })).toEqual({ error: "bad_request" });
  });
});

describe("the page", () => {
  const page = (over: Partial<Extract<CustomerPage, { found: true }>> = {}): CustomerPage => ({ found: true, record: "11111111-2222-3333-4444-555555555555", details: SARA, details_why: null, note: "call after five", first_order_at: "2027-01-20T09:00:00+00:00", last_order_at: "2027-02-01T09:00:00+00:00",
    delete_asked_at: null, emptied_at: null, marketing_phone: true, refused_90d: 2, under_way: 0, let_order_again_at: null,
    orders: [{ order: "SA-8100002", at: "2027-02-01T09:00:00+00:00", state: "refused", total_minor: 15800, finished_at: null, pieces: 2, gate: "allow" }, { order: "SA-8100001", at: "2027-01-20T09:00:00+00:00", state: "delivered", total_minor: 9900, finished_at: null, pieces: 1, gate: "allow" }],
    cases: [{ number: "SA-C000001", kind: "return", state: "open", reason: null, order: "SA-8100001", opened_at: "2027-02-02T09:00:00+00:00", due_at: "2027-02-03T09:00:00+00:00" }],
    ticks: [{ kind: "offers", version: 1, wording: "أوافق", given_at: "2027-01-20T09:00:00+00:00", ended_at: "2027-02-01T09:00:00+00:00", ended_why: "withdrawn" }], ...over });
  const pages = (answer: CustomerPage | Error) => { const asked: unknown[] = []; return { asked, customer: async (store: MarketCode, by: unknown) => { asked.push([store, by]); if (answer instanceof Error) throw answer; return answer; }, customerNote: async (...a: unknown[]) => { asked.push(a); return { saved: true }; } }; };
  const props = { origin: "https://x.supabase.co", publicKey: "pk", token: "t" };
  const find = (typed: string) => { fireEvent.change(document.querySelector("[data-customer-typed]")!, { target: { value: typed } }); fireEvent.click(screen.getByRole("button", { name: "Find" })); };
  it("shows one customer: details, orders, refused parcels, open cases, ticks and the note, and says that the look is written down", async () => {
    const p = pages(page()); const { container } = render(<OwnerCustomer {...props} pages={p} />);
    expect(container.textContent).toContain("Every look is written down"); expect(container.textContent).toContain("no list of customers and no download");
    find("0512345678");
    await waitFor(() => expect(container.querySelector("[data-customer-details=open]")).toBeTruthy());
    expect(p.asked).toEqual([["sa", { phone: "0512345678" }]]);
    expect(container.querySelector("[data-customer-details]")!.textContent).toContain("سارة أحمد");
    expect(container.querySelector("a[href='tel:+966512345678']")).toBeTruthy();
    expect(container.querySelector("[data-customer-refused='2']")!.textContent).toContain("Two in 90 days");
    expect(container.querySelectorAll("[data-customer-order]")).toHaveLength(2); expect(container.querySelector("[data-customer-order='SA-8100002']")!.textContent).toContain("158.00 SAR");
    expect(container.querySelector("[data-customer-case='SA-C000001']")).toBeTruthy();
    expect(container.querySelector("[data-customer-tick=offers]")!.textContent).toContain("taken back by the customer");
    expect((container.querySelector("[data-customer-note]") as HTMLTextAreaElement).value).toBe("call after five");
    // What was typed is gone from the field, and nothing is kept in the browser. No link, button or file offers more than this one customer.
    expect((container.querySelector("[data-customer-typed]") as HTMLInputElement).value).toBe("");
    expect(window.localStorage.length + window.sessionStorage.length).toBe(0);
    expect(container.querySelector("a[download],[data-export],[data-download]")).toBeNull(); expect(container.textContent).not.toMatch(/export|download all|csv/i);
    fireEvent.change(container.querySelector("[data-customer-note]")!, { target: { value: "new note" } }); fireEvent.click(container.querySelector("[data-customer-note-save]")!);
    await waitFor(() => expect(container.textContent).toContain("Saved."));
    expect(p.asked.at(-1)).toEqual(["sa", "11111111-2222-3333-4444-555555555555", "new note"]);
  });
  it("says so when her details are emptied, and offers no note then", async () => {
    const { container } = render(<OwnerCustomer {...props} pages={pages(page({ details: null, details_why: "emptied", emptied_at: "2027-08-01T00:00:00+00:00", delete_asked_at: "2027-08-01T00:00:00+00:00", note: null }))} />);
    find("0512345678");
    await waitFor(() => expect(container.querySelector("[data-customer-details=emptied]")).toBeTruthy());
    expect(container.querySelector("[data-customer-details]")!.textContent).toContain("emptied on 2027-08-01 (the customer asked for deletion)");
    expect(container.querySelector("[data-customer-note]")).toBeNull(); expect(container.querySelectorAll("[data-customer-order]")).toHaveLength(2);
  });
  it("finds by order number in the chosen store, and says plainly when there is nobody or when a look is refused", async () => {
    const p = pages({ found: false }); const { container } = render(<OwnerCustomer {...props} pages={p} />);
    fireEvent.change(container.querySelector("[data-customer-store]")!, { target: { value: "ae" } }); fireEvent.change(container.querySelector("[data-customer-by]")!, { target: { value: "order" } });
    find("AE-8100001");
    await waitFor(() => expect(container.querySelector("[data-customer-none]")!.textContent).toBe("No customer with this order number in UAE."));
    expect(p.asked).toEqual([["ae", { order: "AE-8100001" }]]);
    expect(customerProblem(new OwnerPageError("failed", "too_many_looks"))).toContain("60 looks"); expect(customerProblem(new OwnerPageError("failed", "bad_phone"))).toContain("not a mobile number");
    expect(customerProblem(new OwnerPageError("signed_out", "Your session ended. Sign in again."))).toBe("Your session ended. Sign in again.");
    expect(money("om", 24900)).toBe("24.900 OMR");
  });
});
