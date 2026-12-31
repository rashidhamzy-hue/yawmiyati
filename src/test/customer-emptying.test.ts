import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { clearedOrder, forgetOldCustomers } from "../../supabase/functions/_shared/learn/forget-customers.ts";
import { customerRecordsNight } from "../../supabase/functions/_shared/customer/night.ts";

/**
 * The proof the owner asked for (31 Dec 2026): emptying a customer's data can never send or change an order at Taager.
 * Taager gets an order only when the order site CREATES one (its plugin, and a hook on "order created"). So the clean-up must never
 * create an order, never write a status, an item or an amount, never talk to any host but the store's own order site, and must stop
 * when anything on that site listens to a CHANGED order. Invented people.
 */
const creds = { origin: "https://ops.example", key: "k", secret: "s" };
const order = (id: number) => ({ id, status: "completed", total: "100.00", line_items: [{ sku: "A", quantity: 2 }], customer_note: "ring twice",
  billing: { first_name: "Person", last_name: "Family", address_1: "Street 1", city: "Riyadh", state: "x", country: "SA", phone: "+966500000001", email: "" },
  shipping: { first_name: "Person", address_1: "Street 1", city: "Riyadh", country: "SA", phone: "" },
  meta_data: [{ id: 1, key: "ym_last_campaign", value: "c1" }, { id: 2, key: "ym_paid_click", value: "abc" }, { id: 3, key: "_taager_order_id", value: "T-1" }] });
function site(orders: Record<number, ReturnType<typeof order>>, hooks: unknown = [{ topic: "order.created", status: "active" }]) {
  const calls: { method: string; url: URL; body: Record<string, unknown> | null; redirect: unknown }[] = [];
  const f = (async (url: URL, init: RequestInit = {}) => {
    const method = init.method ?? "GET";
    calls.push({ method, url, body: init.body ? JSON.parse(String(init.body)) : null, redirect: init.redirect });
    const path = url.pathname.replace("/wp-json/wc/v3/", "");
    if (path.startsWith("webhooks")) return Response.json(hooks);
    const id = Number(path.split("/")[1]), now = orders[id]!;
    if (method === "PUT") { const b = JSON.parse(String(init.body));
      orders[id] = { ...now, billing: { ...now.billing, ...b.billing }, shipping: { ...now.shipping, ...b.shipping }, customer_note: b.customer_note, meta_data: now.meta_data.map((m) => b.meta_data?.find((x: { id: number }) => x.id === m.id) ?? m) }; }
    return Response.json(orders[id]);
  }) as unknown as typeof fetch;
  return { f, calls };
}
const db = (due: number[]) => { const sent: [string, Record<string, unknown>][] = []; return { sent, rpc: async <T>(fn: string, args: Record<string, unknown>) => { sent.push([fn, args]); return (fn === "customer_data_due" ? due : {}) as T; } }; };

describe("emptying can never send or change an order at Taager", () => {
  it("talks only to the store's own order site, only reads and changes existing orders, and never creates or deletes one", async () => {
    const orders = { 5: order(5), 6: order(6) }, s = site(orders), d = db([5, 6]);
    expect(await forgetOldCustomers(d, creds, "sa", s.f)).toMatchObject({ due: 2, cleared: 2, failed: 0 });
    expect(s.calls.length).toBeGreaterThan(0);
    for (const c of s.calls) {
      expect(c.url.origin).toBe("https://ops.example");
      expect(["GET", "PUT"]).toContain(c.method);                      // POST would create an order: the only thing Taager listens to
      expect(c.url.pathname).toMatch(/^\/wp-json\/wc\/v3\/(webhooks|orders\/[56])$/);
      expect(c.redirect).toBe("error");                                // the site cannot hand the request to another host
    }
  });
  it("writes only the person's fields: no status, item, amount, payment, note to the customer or Taager's own field", async () => {
    const orders = { 5: order(5) }, s = site(orders), d = db([5]);
    await forgetOldCustomers(d, creds, "sa", s.f);
    const puts = s.calls.filter((c) => c.method === "PUT");
    expect(puts).toHaveLength(1);
    expect(Object.keys(puts[0]!.body!).sort()).toEqual(["billing", "customer_note", "meta_data", "shipping"]);
    for (const never of ["status", "line_items", "total", "set_paid", "shipping_lines", "fee_lines", "coupon_lines", "payment_method", "transaction_id", "customer_id"]) expect(puts[0]!.body).not.toHaveProperty(never);
    expect((puts[0]!.body!["meta_data"] as { key: string }[]).map((m) => m.key)).toEqual(["ym_paid_click"]);
    const after = orders[5]!;
    expect(after.status).toBe("completed"); expect(after.line_items).toEqual([{ sku: "A", quantity: 2 }]); expect(after.total).toBe("100.00");
    expect(after.meta_data.find((m) => m.key === "_taager_order_id")!.value).toBe("T-1");
    expect(Object.keys(clearedOrder(order(1)))).not.toContain("status");
  });
  it("stops before the first change when anything on the order site listens to a changed, deleted or restored order", async () => {
    for (const topic of ["order.updated", "order.deleted", "order.restored"]) {
      const orders = { 5: order(5) }, s = site(orders, [{ topic: "order.created", status: "active" }, { topic, status: "active" }]), d = db([5]);
      const r = await forgetOldCustomers(d, creds, "sa", s.f);
      expect(r).toMatchObject({ due: 1, cleared: 0, failed: 1 }); expect(r.why).toMatch(/listens to changed orders/);
      expect(s.calls.every((c) => c.method === "GET")).toBe(true); expect(orders[5]!.billing.first_name).toBe("Person");
      expect(d.sent.at(-1)).toEqual(["customer_data_forget", { p_store: "sa", p_orders: [] }]);
    }
  });
  it("does not go on when the list of hooks cannot be read, and never over plain http", async () => {
    const s = site({ 5: order(5) }, { not: "a list" }), d = db([5]);
    await expect(forgetOldCustomers(d, creds, "sa", s.f)).rejects.toThrow(/hooks_unreadable/);
    expect(s.calls.every((c) => c.method === "GET")).toBe(true);
    await expect(forgetOldCustomers(db([5]), { ...creds, origin: "http://ops.example" }, "sa", s.f)).rejects.toThrow(/must_be_https/);
  });
  it("the record's own nightly step makes one database call and no request of any other kind", async () => {
    const sent: [string, Record<string, unknown>][] = [];
    const line = await customerRecordsNight({ rpc: async <T>(fn: string, args: Record<string, unknown>) => { sent.push([fn, args]); return { deletions: 1, marketing: 2, records: 3 } as T; } }, "sa");
    expect(sent).toEqual([["customer_records_night", { p_store: "sa" }]]);
    expect(line).toBe("deletions finished 1, customers whose ticks ended after 24 months 2, empty records removed 3");
    expect(await customerRecordsNight({ rpc: async <T>() => ({ deletions: 0, marketing: 0, records: 0 }) as T }, "sa")).toBe("nothing due");
    const source = readFileSync("supabase/functions/_shared/customer/night.ts", "utf8");
    expect(source).not.toMatch(/\bfetch\b|https?:\/\/|woo|import /i);
  });
  it("a database that does not have the function yet is not a failed night; any other error is", async () => {
    expect(await customerRecordsNight({ rpc: async () => { throw Error('db_POST_rpc/customer_records_night_404: {"code":"PGRST202"}'); } }, "sa")).toBe("waiting for its migration");
    await expect(customerRecordsNight({ rpc: async () => { throw Error("db_POST_rpc/customer_records_night_500: boom"); } }, "sa")).rejects.toThrow(/500/);
  });
  it("the database half sends nothing either: no function of the clean-up names a request, a queue, a schedule or Taager", () => {
    for (const file of ["20270119110000_customer_take_back.sql", "20270120090000_customer_emptying.sql"]) {
      const sql = readFileSync("supabase/migrations/" + file, "utf8").replace(/^\s*--.*$/gm, "");
      expect(sql).not.toMatch(/http|pg_net|dblink|cron\.|pg_notify|taager|vault|woo_credentials|insert into public\.(store_orders|order_tracking|order_copies)/i);
      expect(sql).not.toMatch(/update public\.(store_orders|order_tracking)[^;]*\bset\b[^;]*\b(status|items|total_minor|subtotal_minor|connector_order_id|sent_at)\s*=/i);
    }
  });
});
