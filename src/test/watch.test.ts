// The watcher (docs/handoff/WATCH.md): the version of our file on the order sites, the words, what a broken page may say, and the promise that a dry order never sends one.
import { createHash } from "node:crypto";
import fs from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { look, ORDER_FILE, usage, type LookDeps } from "../../supabase/functions/_shared/watch/look";
import { LIMIT, problemText } from "../../supabase/functions/_shared/watch/problem-words";
import { requiredRegions } from "../../supabase/functions/_shared/order/price-order";
import { submitOrder } from "../../supabase/functions/_shared/order/submit";
import { countsAsBroken, noteBrokenPage, __resetTold } from "@/lib/monitoring/broken-page";
import { productNode } from "@/lib/seo/structured-data";
import { STORE_TITLE } from "../../supabase/functions/_shared/owner/analytics";

const deps = (f: typeof fetch, over: Partial<LookDeps> = {}): LookDeps => ({ shop: "https://s.example", orderUrl: "https://o.example", anonKey: "a", cronSecret: "c", woo: async () => ({ url: "https://w.example", key: "k", secret: "s" }), fetch: f, now: () => 1_800_000_000_000, posthog: null, cloudflareKey: null, ...over });
describe("the look", () => {
  it("knows the right version of the file on the order sites", () => {
    // Red after a change to the file: put the new value into look.ts AND upload the file to all five sites (workflow "Connector site files (Hostinger)").
    expect(ORDER_FILE).toBe(createHash("sha256").update(fs.readFileSync("tools/connector/yawmiyati-orders.php")).digest("hex").slice(0, 16));
  });
  it("an empty store is a failure, not a success", async () => {
    const r = await look(deps(vi.fn()), [{ kind: "dry_order", store: "sa", free_from: null, products: null }]); expect(r.results).toEqual([{ kind: "dry_order", store: "sa", ok: false, why: "empty" }]);
  });
  it("reads an order site again when something was missing, and hands what it holds to the database", async () => {
    const f = vi.fn(async (u: URL | string) => Response.json(String(u).includes("/products") ? [{ id: 1, sku: "A1", type: "simple" }] : [])) as unknown as typeof fetch, applySite = vi.fn(async () => {});
    const r = await look(deps(f, { applySite }), [{ kind: "site_products", store: "eg" }]);
    expect(applySite).toHaveBeenCalledWith("eg", expect.objectContaining({ skus: ["A1"] })); expect(r.results).toEqual([]);
    // A site that does not answer hides nothing and closes nothing.
    const bad = vi.fn(async () => new Response("", { status: 500 })) as unknown as typeof fetch, none = vi.fn(async () => {});
    await look(deps(bad, { applySite: none }), [{ kind: "site_products", store: "eg" }]); expect(none).not.toHaveBeenCalled();
  });
  it("without a key the requests of Cloudflare are an estimate, and nothing is invented without PostHog", async () => {
    expect(await usage(deps(vi.fn()))).toEqual([{ item: "site_requests", used: null, how: "none" }]);
    const f = vi.fn(async () => Response.json({ columns: ["month", "views"], results: [[1000, 40]] })) as unknown as typeof fetch;
    expect(await usage(deps(f, { posthog: { apiKey: "k", projectId: "1", host: "https://p.example" } }))).toMatchObject([{ item: "visitor_events", used: 1000, how: "read" }, { item: "site_requests", used: 1000, how: "estimate" }]);
  });
});
describe("a dry order", () => {
  it("reads the price from the shop's own product data, in every currency", async () => {
    for (const [store, currency, minor, other] of [["sa", "SAR", 19900, 19800], ["sa", "SAR", 4950, 49500], ["om", "OMR", 7900, 790], ["iq", "IQD", 16500000, 1650000], ["eg", "EGP", 124900, 12490]] as const) {
      const node = productNode(store, { listing_id: "1", slug: "a-product", title: "منتج", price_minor: String(minor), currency, category: "home" } as unknown as Parameters<typeof productNode>[1]); expect(node).not.toBeNull();
      const f = vi.fn(async (u: URL | string) => (String(u).startsWith("https://s.example") ? new Response(JSON.stringify(node)) : Response.json({ status: "dry_ok" }))) as unknown as typeof fetch;
      const go = async (price: number) => (await look(deps(f), [{ kind: "dry_order", store, free_from: null, products: [{ listing_id: "1", slug: "a-product", price_minor: price, sale_price_minor: null }] }])).results[0];
      expect(await go(minor)).toMatchObject({ ok: true }); expect(await go(other)).toMatchObject({ ok: false, why: "price" });
    }
  });
  const input = { market: "sa", event_id: "11111111-1111-4111-8111-111111111111", lines: [{ kind: "item", listing_id: "22222222-2222-4222-8222-222222222222", quantity: 1 }], form: { name: "سلمى الهاشمي", phone: "0532718496", city: "الرياض", address: "شارع الجامع بناية خمسة", notes: "" }, destination: requiredRegions("sa")[0], expected_total_minor: 1 };
  it("is told what a customer is told when the store is closed for a late sync", async () => {
    const r = await submitOrder(input, { rpc: async () => ({ checkout: false, why: "sync" }), connector: { createOrder: vi.fn(), findOrder: vi.fn() } as never, hashKey: "h".repeat(40), dry: true, caller: "c", address: "a" } as never);
    expect(r.body).toMatchObject({ status: "checkout_off" });
  });
  it("in the code, nothing is handed over after a dry begin", () => {
    const code = fs.readFileSync("supabase/functions/_shared/order/submit.ts", "utf8"), dry = code.indexOf("if (d.dry) {"), hand = code.indexOf("await handOver(");
    expect(dry).toBeGreaterThan(0); expect(code.slice(dry, dry + 900)).toContain('status: "dry_ok"'); if (hand > 0) expect(hand).toBeGreaterThan(dry);
    expect(fs.readFileSync("supabase/functions/yawmiyati-order/index.ts", "utf8")).toMatch(/cron !== null && \(known\.length < 24 \|\| !same\(known, cron\)\)\) return json\(\{ status: "invalid" \}, 401\)/);
  });
});
describe("the words", () => {
  const name = (s: string) => STORE_TITLE[s as "sa"] ?? s;
  const kinds = ["dry_order", "order_site", "site_updates", "site_certificate", "function_errors", "store_errors", "orders_unsent", "messages_stuck", "limit", "nightly", "store_down", "store_hidden", "ordering_down", "sync_late"];
  it("every kind says what happened, whom it touches and what to do", () => {
    for (const k of kinds) { const t = problemText(k, [{ store: "sa", why: k === "limit" ? "traffic" : k === "site_updates" ? ["WooCommerce"] : k === "site_certificate" ? [{ host: "x", ends: "2027-01-02" }] : "order", percent: 61, n: 3 }], name)!; expect(t, k).toBeTruthy(); const all = t.lines.join("\n"); expect(all, k).toMatch(/Customers: /); expect(all, k).toMatch(/To do: /); expect(all, k).not.toMatch(/undefined|null|[ء-ي]/); }
    for (const [k, l] of Object.entries(LIMIT)) expect(l.every((x) => x.length > 5), k).toBe(true);
  });
  it("the limits in the words and in the database are the same list", () => {
    const sql = fs.readFileSync("supabase/migrations/20270113100000_watch.sql", "utf8"), from = sql.indexOf("insert into public.watch_usage(item"), items = [...sql.slice(from, sql.indexOf(";", from)).matchAll(/\('([a-z_]+)', \d/g)].map((m) => m[1]);
    expect(items.sort()).toEqual(Object.keys(LIMIT).sort());
  });
});
describe("a broken page", () => {
  beforeEach(() => { __resetTold(); sessionStorage.clear(); window.history.pushState({}, "", "/sa/p/x?phone=0551234567"); });
  it("says the store and nothing else, once a page and three times a tab", () => {
    const send = vi.fn(async () => new Response(null)) as unknown as typeof fetch & { mock: { calls: [string, RequestInit][] } };
    expect(noteBrokenPage(new Error("x of 0551234567"), undefined, send)).toBe(true); expect(noteBrokenPage(new Error("y"), undefined, send)).toBe(false);
    expect(send.mock.calls[0]![1].body).toBe('{"p_store":"sa"}'); for (let i = 0; i < 5; i++) { __resetTold(); noteBrokenPage(new Error("z"), undefined, send); } expect(send.mock.calls.length).toBe(3);
  });
  it("does not count a lost connection, an add-on or something that is no error", () => {
    expect(countsAsBroken(new TypeError("Failed to fetch"))).toBe(false); expect(countsAsBroken(new TypeError("Load failed"))).toBe(false); expect(countsAsBroken("text")).toBe(false);
    expect(countsAsBroken(new Error("x"), "chrome-extension://abc/x.js")).toBe(false); expect(countsAsBroken(new Error("x"), "")).toBe(false); expect(countsAsBroken(new Error("x"), window.location.origin + "/assets/a.js")).toBe(true);
  });
});
