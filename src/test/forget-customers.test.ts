import { describe, expect, it } from "vitest";
import { clearedOrder, forgetOldCustomers, FORGET_PER_NIGHT, personalLeft } from "../../supabase/functions/_shared/learn/forget-customers.ts";

const creds = { origin: "https://ops.example", key: "k", secret: "s" };
const order = (id: number, over: Record<string, unknown> = {}) => ({ id, status: "completed", total: "100.00", line_items: [{ sku: "A" }], customer_note: "ring twice",
  billing: { first_name: "Person", last_name: "", address_1: "Street 1", city: "Riyadh", state: "x", country: "SA", phone: "+966500000001", email: "" },
  shipping: { first_name: "Person", address_1: "Street 1", city: "Riyadh", country: "SA", phone: "" },
  meta_data: [{ id: 1, key: "ym_last_campaign", value: "c1" }, { id: 2, key: "ym_paid_click", value: "fbclid" }, { id: 3, key: "_wc_order_attribution_user_agent", value: "phone" }], ...over });

/** An order site that merges a PUT the way WooCommerce does (address fields and extras by key), unless told to fail. */
function site(orders: Record<number, any>, o: { hooks?: unknown; fail?: number[]; deaf?: number[] } = {}) {
  const calls: { method: string; path: string }[] = [];
  const f = (async (url: URL, init: RequestInit = {}) => {
    const method = init.method ?? "GET", path = url.pathname.replace("/wp-json/wc/v3/", "") + url.search;
    calls.push({ method, path });
    if (path.startsWith("webhooks")) return Response.json(o.hooks ?? [{ topic: "order.created", status: "active" }]);
    const id = Number(path.split("/")[1]), now = orders[id];
    if (!now || o.fail?.includes(id)) return new Response("no", { status: 500 });
    if (method === "PUT" && !o.deaf?.includes(id)) {
      const b = JSON.parse(String(init.body));
      orders[id] = { ...now, billing: { ...now.billing, ...b.billing }, shipping: { ...now.shipping, ...b.shipping }, customer_note: b.customer_note,
        meta_data: now.meta_data.map((m: any) => b.meta_data?.find((x: any) => x.id === m.id) ?? m) };
    }
    return Response.json(orders[id]);
  }) as unknown as typeof fetch;
  return { f, calls };
}
const base = (due: unknown) => {
  const sent: any[] = [];
  return { sent, db: { rpc: async (fn: string, args: Record<string, unknown>) => { sent.push([fn, args]); return (fn === "customer_data_due" ? due : { orders: 0 }) as never; } } };
};

describe("personal data of old orders", () => {
  it("does not touch the order site while nothing is due (the switch is off)", async () => {
    const s = site({}), b = base([]);
    expect(await forgetOldCustomers(b.db, creds, "sa", s.f)).toEqual({ due: 0, cleared: 0, failed: 0, why: null });
    expect(s.calls).toEqual([]);
    expect(b.sent[0]).toEqual(["customer_data_due", { p_store: "sa", p_limit: FORGET_PER_NIGHT }]);
  });
  it("clears the person, keeps items, total, status, country and campaign, then our own row", async () => {
    const orders = { 5: order(5) }, s = site(orders), b = base([5]);
    expect(await forgetOldCustomers(b.db, creds, "sa", s.f)).toMatchObject({ due: 1, cleared: 1, failed: 0 });
    const after = orders[5] as any;
    expect(personalLeft(after)).toEqual([]);
    expect(JSON.stringify(after)).not.toMatch(/Person|Street|Riyadh|500000001|ring twice|fbclid/);
    expect(after).toMatchObject({ total: "100.00", status: "completed", line_items: [{ sku: "A" }] });
    expect(after.billing.country).toBe("SA");
    expect(after.meta_data[0]).toEqual({ id: 1, key: "ym_last_campaign", value: "c1" });
    expect(b.sent.at(-1)).toEqual(["customer_data_forget", { p_store: "sa", p_orders: [5] }]);
  });
  it("never sends the status, the items or an amount", () => {
    expect(Object.keys(clearedOrder(order(1))).sort()).toEqual(["billing", "customer_note", "meta_data", "shipping"]);
  });
  it("keeps our row due when the site fails, or says yes and changes nothing", async () => {
    const s = site({ 5: order(5), 6: order(6), 7: order(7) }, { fail: [5], deaf: [6] }), b = base([5, 6, 7]);
    expect(await forgetOldCustomers(b.db, creds, "sa", s.f)).toMatchObject({ due: 3, cleared: 1, failed: 2 });
    expect(b.sent.at(-1)[1].p_orders).toEqual([7]);
  });
  it("does not write twice to an order that is already clear", async () => {
    const orders = { 5: { ...order(5), ...clearedOrder(order(5)), meta_data: [] } }, s = site(orders), b = base([5]);
    expect(await forgetOldCustomers(b.db, creds, "sa", s.f)).toMatchObject({ cleared: 1 });
    expect(s.calls.some((c) => c.method === "PUT")).toBe(false);
  });
  it("stops when something listens to changed orders, so nothing is sent to Taager again", async () => {
    const s = site({ 5: order(5) }, { hooks: [{ topic: "order.updated", status: "active" }] }), b = base([5]);
    expect(await forgetOldCustomers(b.db, creds, "sa", s.f)).toMatchObject({ cleared: 0, failed: 1, why: expect.stringMatching(/changed orders/) });
    expect(s.calls.some((c) => c.method === "PUT")).toBe(false);
  });
  it("without the order site nothing is cleared here either", async () => {
    const b = base([5]);
    expect(await forgetOldCustomers(b.db, null, "sa")).toMatchObject({ cleared: 0, failed: 1 });
    expect(b.sent.at(-1)[1].p_orders).toEqual([]);
  });
});
