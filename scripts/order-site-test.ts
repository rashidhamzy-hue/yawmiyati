// The order site's own part of "never lost, never doubled" (docs/handoff/ORDER-NEVER-LOST.md, section 4), on a practice WooCommerce with the real client
// (wooConnector) and the real file tools/connector/yawmiyati-orders.php. Never a real site: only 127.0.0.1.
//   scripts/local-woo/up.sh /tmp/woo hpos && bun scripts/order-site-test.ts      (and again with: posts)
import { connectorOrder, NotMade, wooConnector } from "../supabase/functions/_shared/order/woo-order.ts";
import { checkOrderFinder } from "../supabase/functions/_shared/learn/woo-site.ts";

import { orderSite } from "../supabase/functions/_shared/watch/look.ts";

const BASE = "http://127.0.0.1:8099", creds = (c: string) => ({ url: BASE, key: "ck_" + c.repeat(40), secret: "cs_" + c.repeat(40) }), N = Number(process.env["ORDERS"] ?? 1000);
// The client speaks https only, as the real sites do; the practice site is reached over http.
const seen: string[] = []; let hideFile = false;
const f = ((u: URL | string, i?: RequestInit) => { const url = new URL(String(u)); url.protocol = "http:"; if (hideFile && url.pathname.includes("/wc-ym/")) url.pathname = "/wp-json/wc-ym/v0/none"; seen.push(url.pathname + url.search); return fetch(url, i); }) as typeof fetch;
const site = (c = "a") => wooConnector(() => ({ ...creds(c), url: "https://127.0.0.1:8099" }), f), a = site();
let bad = 0, checks = 0; const ok = (yes: boolean, what: string, got?: unknown) => { checks++; if (!yes) { bad++; console.log("FAILED: " + what, got ?? ""); } };
const quote = { items: [{ slug: "t", sku: "T1", quantity: 2, unit_minor: 1000, total_minor: 2000, set: null }], subtotal_minor: 2000, saving_minor: 0, delivery_minor: 500, total_minor: 2500, free_delivery: "", lines: 1, pieces: 2, slugs: ["t"] } as never;
const customer = { name: "عميل تجريبي", phone: "966500000000", city: "x", address: "y", notes: "", destination: null }, source = { source: null, medium: null, campaign: null, paid_click: null, first_source: null };
const run = String(Math.floor(1000 + Math.random() * 8999)), number = (n: number) => `SA-${run}${String(n).padStart(3, "0")}`.slice(0, 10), make = () => { const event = crypto.randomUUID(); return { event, order: (no: string) => connectorOrder("sa", no, event, quote, customer, source, "allow") }; };
const headers = { authorization: "Basic " + btoa(creds("a").key + ":" + creds("a").secret), "content-type": "application/json" }, api = (path: string, init: RequestInit = {}) => fetch(BASE + "/wp-json/wc/v3/" + path, { ...init, headers });
const total = async () => Number((await api("orders?per_page=1&status=any")).headers.get("x-wp-total")), t0 = Date.now();

const before = await total(), all = Array.from({ length: N }, (_, i) => ({ no: number(i), ...make() })), ids: number[] = [];
{ let next = 0; await Promise.all(Array.from({ length: 10 }, async () => { while (next < N) { const i = next++; ids[i] = (await a.createOrder("sa", all[i]!.no, all[i]!.order(all[i]!.no))).id; } })); }
ok(await total() - before === N, N + " orders are made", await total() - before);
const fifth = all[4]!, t1 = Date.now(); seen.length = 0;
ok((await a.findOrder("sa", fifth.no, fifth.event, new Date().toISOString()))?.id === ids[4], "the 5th order is found by its number"); const took = Date.now() - t1;
ok(seen.length === 1 && !/after|page/.test(seen[0]!), "with one question that names no time and no page", seen);
ok(await a.findOrder("sa", "SA-9999999".replace(/9{4}$/, "0000"), fifth.event, new Date().toISOString()) === null, "a number that is not there: surely not there");
ok(await a.findOrder("sa", fifth.no, crypto.randomUUID(), new Date().toISOString()).then(() => false, (e) => /other_order/.test(String(e))), "our number on another order is never taken for ours");
ok((await a.createOrder("sa", fifth.no, fifth.order(fifth.no))).id === ids[4], "sent a second time: the same order comes back");
ok(await a.createOrder("sa", fifth.no, make().order(fifth.no)).then(() => false, (e) => e instanceof NotMade && /409/.test(String(e))), "the number with another attempt is refused");
const twin = make(), no = number(N % 1000 === 0 ? 0 : N).replace(/^SA/, "AE"), both = await Promise.allSettled(Array.from({ length: 8 }, () => a.createOrder("sa", no, twin.order(no))));
const got = both.flatMap((r) => (r.status === "fulfilled" ? [r.value.id] : [])); ok(got.length > 0 && new Set(got).size === 1 && await total() - before === N + 1, "eight at the same moment: one order", both.map((r) => r.status === "fulfilled" ? r.value.id : String(r.reason)));
await api("orders/" + ids[6], { method: "DELETE" }); ok((await a.findOrder("sa", all[6]!.no, all[6]!.event, ""))?.id === ids[6], "an order in the bin is not made again");
ok((await a.createOrder("sa", all[6]!.no, all[6]!.order(all[6]!.no))).id === ids[6], "nor when it is sent");
await api("orders/" + ids[7], { method: "PUT", body: JSON.stringify({ status: "cancelled" }) }); ok((await a.findOrder("sa", all[7]!.no, all[7]!.event, ""))?.id === ids[7], "a cancelled order is found too");
const plain = await api("orders", { method: "POST", body: JSON.stringify({ payment_method: "cod", line_items: [{ sku: "T2", quantity: 1 }] }) }); ok(plain.status === 201, "an order that is not ours is left alone", plain.status);
ok(await checkOrderFinder({ origin: "https://127.0.0.1:8099", key: creds("a").key, secret: creds("a").secret } as never, f), "the nightly check sees the file");
const open = await fetch(BASE + "/wp-json/wc-ym/v1/order?number=" + fifth.no); ok(open.status === 401, "a stranger gets nothing", open.status);
ok(!/عميل|9665/.test(await (await fetch(BASE + "/wp-json/wc-ym/v1/order?number=" + fifth.no, { headers })).text()), "the answer holds nothing about a person");
// The watcher's look (docs/handoff/WATCH.md): the real client against the real file.
{ const L = { shop: "", orderUrl: "", anonKey: "", cronSecret: "", posthog: null, cloudflareKey: null, now: () => Date.now(), fetch: f }, look = (key: string, daily = false) => orderSite({ ...L, woo: async () => ({ url: "https://127.0.0.1:8099", key: "ck_" + key.repeat(40), secret: "cs_" + key.repeat(40) }) }, "sa", daily);
  const n0 = await total(), one = await look("a"), day = await look("a", true); ok(one.look.ok && one.day === null, "the look finds the site, the key, the right file and the search in order", one);
  ok(day.day?.ok === true && Array.isArray(day.day.detail!["updates"]) && (day.day.detail!["certificates"] as unknown[]).length === 1, "once a day it names updates and certificates; one it cannot read is told", day); console.log("daily look:", JSON.stringify(day.day!.detail));
  ok((await look("z")).look.why === "key_refused", "a refused key is said", (await look("z")).look.why); hideFile = true; ok((await look("a")).look.why === "file_missing", "a file that is gone is said", (await look("a")).look.why); hideFile = false;
  ok((await orderSite({ ...L, fetch: (async () => { throw Error("down"); }) as unknown as typeof fetch, woo: async () => ({ url: "https://x.example", key: "k", secret: "s" }) }, "sa", false)).look.why === "not_answering", "a site that is down is said");
  ok((await api("orders", { method: "GET" })).ok && await total() === n0, "looking makes no order"); ok((await fetch(BASE + "/wp-json/wc-ym/v1/look", { method: "POST" })).status === 401, "a stranger learns nothing"); }
hideFile = true; const t2 = Date.now(), since = new Date(t0).toISOString(); ok((await a.findOrder("sa", fifth.no, fifth.event, since))?.id === ids[4], "without the file the 5th is still found, page by page");
ok((await a.findOrder("sa", all[N - 1]!.no, all[N - 1]!.event, since))?.id === ids[N - 1], "and so is the last one, on page " + Math.ceil(N / 100)); const paged = Date.now() - t2; hideFile = false;
ok(!await checkOrderFinder({ origin: "https://127.0.0.1:8099", key: "ck_x", secret: "cs_x" } as never, f).catch(() => false), "a wrong key is not a working file");
console.log(`${N} orders there; the 5th found in ${took} ms (page by page: ${paged} ms for two)`); console.log(bad ? `${bad} of ${checks} checks FAILED` : `${checks} checks, all passed, in ${((Date.now() - t0) / 1000).toFixed(1)} s`); process.exit(bad ? 1 : 0);
