// Every alarm of the watcher (docs/handoff/WATCH.md), proved: each thing is broken on a throw-away practice copy as large as the real stores, and the message
// must come once, in time, and close. The real look (_shared/watch), the real order code and the real database functions; pretend shop pages, order sites and
// Telegram. No network, no real order, made-up people. Time is moved by hand.      bun scripts/alarms-sim.ts [day|orders|sites|errors] [--words]
import { openSim, STORES, DIGITS, type Row } from "./local-db/sim-db.ts";
import { look, ORDER_FILE, type Job, type LookDeps } from "../supabase/functions/_shared/watch/look.ts";
import { render } from "../supabase/functions/_shared/channel/messages.ts";
import { submitOrder } from "../supabase/functions/_shared/order/submit.ts";
import { minorToDecimal } from "../supabase/functions/_shared/brain/markets.ts";
import { wooConnector } from "../supabase/functions/_shared/order/woo-order.ts";
import { sealingKey } from "../supabase/functions/_shared/crypto/sealed.ts";
import type { Market } from "../supabase/functions/_shared/brain/markets.ts";

/** The parts do not need each other: they can run at the same moment. Without a word: all of them. */
const PART = process.argv.slice(2).find((x) => !x.startsWith("-")) ?? "", part = (p: string) => !PART || PART === p;
const DB = "alarms_sim" + (PART && "_" + PART), base = `postgres://postgres@127.0.0.1:${process.env.YAW_PGPORT ?? "54329"}/`, KEY = sealingKey(btoa(String.fromCharCode(...Array.from({ length: 32 }, (_, i) => (i * 37 + 5) % 256))))!;
const bad: string[] = []; let checks = 0; const ok = (yes: unknown, what: string, seen?: unknown) => { checks++; if (!yes) bad.push(what + (seen === undefined ? "" : "  →  " + JSON.stringify(seen).slice(0, 400))); };
const t0 = performance.now(), sim = await openSim(DB, 6), { sql } = sim;
await Bun.$`psql -q -v ON_ERROR_STOP=1 -d ${base + DB} -f scripts/local-db/load-real-size.sql`.quiet();
await sql("update public.stock_rules set enabled = true where true"); await sql("update public.taager_offer_trust set state = 'confirmed' where true");
for (const s of STORES) await sql("select public.stock_counts_refresh($1)", [s]);
await sql("update public.stock_counts set pieces = 5000, likely = 5000, stop_at = null where true"); for (const s of STORES) await sql("select public.stock_steps_refresh($1)", [s]);
await sql("update public.stores set catalog_release_enabled = true where true"); await sql("update public.stores set checkout_enabled = true where code in ('sa', 'ae')");
await sql("update public.owner_channel set tg_user = 1, tg_chat = 1 where true").catch(() => null);
// The pretend clock stands a day ahead of the database's own: a sale of today would be over on one and not on the other, and the product drawn by chance would look wrongly priced.
await sql("delete from public.store_daily_offers where true");
for (const s of STORES) await sql("select public.public_snapshot_refresh($1)", [s]).catch(() => null);

// ---- the pretend world
let now = Date.parse(new Date(Date.now() + 86_400_000).toISOString().slice(0, 10) + "T09:00:00Z"), calls = { page: 0, order: 0, site: 0 };
const broken = new Set<string>(), is = (what: string, s: string) => broken.has(what) || broken.has(what + ":" + s), iso = () => new Date(now).toISOString(), KEYS = { hash: "h".repeat(40) };
const updates: Record<string, string[]> = {}, certs: Record<string, string> = {};
const price: Record<string, Row> = {};
for (const s of STORES) for (const r of (await sql("select e->>'slug' as slug, (e->>'price_minor')::bigint as p, (e->>'sale_price_minor')::bigint as o from public.public_snapshot, jsonb_array_elements(catalog) e where store_code = $1", [s]))) price[s + "/" + decodeURIComponent(r["slug"])] = r;
const siteAnswer = (s: string, url: URL, init?: RequestInit): Response => {
  calls.site++; if (is("site_down", s)) throw Error("network"); if (is("site_500", s)) return new Response("<h1>error</h1>", { status: 500 });
  if (is("key", s)) return Response.json({ code: "woocommerce_rest_cannot_view" }, { status: 401 }); if (is("file_gone", s)) return Response.json({ code: "rest_no_route" }, { status: 404 });
  if (url.pathname.endsWith("/look")) { const daily = JSON.parse(String(init?.body ?? "{}")).daily; return Response.json({ file: is("file_old", s) ? "0".repeat(16) : ORDER_FILE, search: !is("search", s), ...(daily ? { updates: (updates[s] ?? []).map((what) => ({ what, to: "9" })), certificates: [{ host: `ops-${s}.example`, ends: certs[s] ?? new Date(now + 60 * 86_400_000).toISOString() }] } : {}) }); }
  if (url.pathname.endsWith("/order")) return Response.json({ id: null, event: null, count: 0 });
  throw Error("the dry order asked the site for something else: " + init?.method + " " + url.pathname);
};
const storeOf = (host: string) => /ops-(..)/.exec(host)![1]!;
const net = (async (u: URL | string, init?: RequestInit) => {
  const url = new URL(String(u));
  if (url.hostname === "shop.example") {
    if (url.pathname.includes("/info/")) return is("info", url.pathname.split("/")[1]!) ? new Response("no", { status: 404 }) : new Response(`<link href="${url.pathname}"><main>${"كلمة ".repeat(90)}</main>`);
    calls.page++; const [, s, , slug] = url.pathname.split("/"), p = price[s + "/" + decodeURIComponent(slug!)];
    if (is("page", s!)) return new Response("no", { status: 500 }); if (!p) return new Response("gone", { status: 404 });
    const shown = p["o"] !== null && Number(p["o"]) > 0 && Number(p["o"]) < Number(p["p"]) ? Number(p["o"]) : Number(p["p"]); return new Response(`<script type="application/ld+json">{"offers":{"price":"${minorToDecimal(String(shown * (is("wrong_price", s!) ? 2 : 1)), DIGITS[s as "sa"])}"}}</script>`);
  }
  if (url.hostname === "order.example") {
    calls.order++; const body = JSON.parse(String(init!.body)), s = body.market as Market; if (is("function", s)) return Response.json({ message: "boot error" }, { status: 500 });
    ok((init!.headers as Row)["x-cron-secret"] === "secret", "the dry order proves itself");
    const r = await submitOrder(body, { rpc: (fn, a) => { if (is("database", s)) throw Error("rpc_" + fn + "_500"); return sim.call(fn, a); }, connector: wooConnector(() => ({ url: `https://ops-${s}.example`, key: "k", secret: "s" }), net), hashKey: KEYS.hash, copyKey: KEY, dry: true, caller: "watcher", address: "10.0.0.1", later: (w: Promise<unknown>) => { void w; ok(false, "a dry order leaves work behind"); } });
    return Response.json(r.body, { status: r.http });
  }
  return siteAnswer(storeOf(url.hostname), url, init);
}) as typeof fetch;
const deps: LookDeps = { shop: "https://shop.example", orderUrl: "https://order.example/x", anonKey: "anon", cronSecret: "secret", woo: async (m) => ({ url: `https://ops-${m}.example`, key: "k", secret: "s" }), fetch: net, now: () => now, posthog: null, cloudflareKey: null };

type Msg = { at: number; text: string; urgent: boolean; what: string }; const inbox: Msg[] = [], SHOW = process.argv.includes("--words");
/** Five minutes of the clock, exactly as the database's own (watch_tick) and the function do it. */
async function step() {
  now += 5 * 60_000;
  if (new Date(now).getUTCMinutes() % 10 === 0) await sim.call("watch_errors", { p_now: iso() });
  const jobs = await sim.call<Job[]>("watch_take", { p_now: iso() });
  if (jobs.length) { const r = await look(deps, jobs); if (r.results.length) await sim.call("watch_put", { p_results: r.results, p_now: iso() }); if (r.usage.length) await sim.call("watch_usage_put", { p_rows: r.usage, p_now: iso() }); }
  for (const m of await sql("update public.owner_channel_outbox set sent_at = $1 where sent_at is null and kind = 'problem' returning id, kind, store_code, payload, urgent", [iso()])) inbox.push({ at: now, text: render({ id: Number(m["id"]), via: "telegram", kind: "problem", store: m["store_code"], payload: m["payload"], chat: 1 }).text, urgent: m["urgent"], what: m["payload"].what });
}
const run = async (minutes: number) => { for (let i = 0; i < minutes / 5; i++) await step(); };
const open = async (key: string) => (await sql("select 1 from public.owner_channel_problems where key = $1 and opened_at is not null and closed_at is null", [key])).length === 1;
const trace = async () => JSON.stringify(await sql(`select (select count(*) from public.store_orders) o, (select count(*) from public.order_copies) c, (select count(*) from public.order_attempts) a, (select count(*) from public.order_quality_queue) q, (select sum(pieces) from public.stock_counts) p,
  (select count(*) from public.owner_channel_outbox where kind <> 'problem') m, (select md5(coalesce(string_agg(t::text, '' order by t::text), '')) from public.stock_counts t) s`));
const table: string[] = [];
/** Break, wait, see one message in time, see no second one, repair, see it close. */
async function alarm(name: string, what: string, says: RegExp, key: string, breakIt: string | (() => unknown), mend: string | (() => unknown), limit: number, closes: number, urgent: boolean | null = null) {
  await run(20); const n0 = inbox.length, t = now; typeof breakIt === "string" ? broken.add(breakIt) : await breakIt();
  while (inbox.length === n0 && now - t < (limit + 60) * 60_000) await step();
  const m = inbox[n0], took = m ? (m.at - t) / 60_000 : NaN; ok(m && m.what === what && says.test(m.text), name + ": the message says it", m?.text ?? "no message"); ok(took <= limit, name + `: in time (at most ${limit} minutes)`, took); if (urgent !== null) ok(m?.urgent === urgent, name + ": urgent " + urgent, m?.urgent);
  ok(await open(key), name + ": it stands in the list"); await run(limit <= 60 ? 180 : 60); ok(inbox.length === n0 + 1, name + ": one message, not more", inbox.slice(n0).map((x) => x.what));
  const t2 = now; typeof mend === "string" ? broken.delete(mend) : await mend(); while (await open(key) && now - t2 < (closes + 60) * 60_000) await step();
  const shut = (now - t2) / 60_000; ok(!await open(key) && shut <= closes, name + `: it closes by itself (at most ${closes} minutes)`, shut); ok(inbox.length === n0 + 1, name + ": closing sends nothing", inbox.slice(n0).map((x) => x.what));
  table.push(`${name.padEnd(46)} message after ${String(took).padStart(4)} min, closed ${String(shut).padStart(4)} min after the repair`); if (SHOW && m) console.log("\n" + m.text + "\n"); now += 13 * 3_600_000 - (now % 3_600_000); // the next one starts fresh
  if (new Date(now).getUTCHours() >= 1 && new Date(now).getUTCHours() < 6) now += 6 * 3_600_000; await run(30);
}

// ---- nothing is wrong: a whole day, no word, no trace
if (part("day")) {
const before = await trace(); await run(24 * 60);
ok(inbox.length === 0, "a good day: no message at all", inbox.map((x) => x.text)); ok(await trace() === before, "a day of dry orders leaves no order, no copy, no attempt, no message and no piece taken", [before, await trace()]);
const dry = await sql("select store_code, ok, why, detail from public.watch_state where kind = 'dry_order' order by 1"); ok(dry.length === 5 && dry.every((d) => d["ok"]), "the dry order goes through in all five stores, open or closed", dry);
const perDay = { ...calls }; ok(calls.order <= 2 * 96 + 3 * 5 + 10, "dry orders a day", calls); console.log(`One good day, two stores open: ${perDay.page} product pages, ${perDay.order} dry orders, ${perDay.site} questions to the order sites.`);
}

if (part("orders")) {
// ---- the dry order
for (const [b, w] of [["page", /page does not open/], ["wrong_price", /price on the page/], ["function", /does not answer/], ["database", /database did not answer/]] as [string, RegExp][]) await alarm("dry order, open store: " + b, "dry_order", w, "dry_order:sa", b + ":sa", b + ":sa", 35, 20, true);
await alarm("dry order, open store: nothing in stock", "dry_order", /Three products/, "dry_order:ae", () => sql("update public.stock_counts set pieces = 0, likely = 0 where store_code = 'ae'"), () => sql("update public.stock_counts set pieces = 5000, likely = 5000 where store_code = 'ae'"), 35, 20, true);
await alarm("dry order, closed store", "dry_order", /not affected/, "dry_order:om", "function:om", "function:om", 380, 365, false);
await alarm("all stores at once: one message", "dry_order", /Saudi Arabia.*UAE/s, "dry_order:sa", "function", "function", 35, 20, true);
{ const n = inbox.length; await run(20); broken.add("function:sa"); await run(15); broken.delete("function:sa"); await run(60); ok(inbox.length === n, "one failure alone is not told", inbox.slice(n)); }
}
if (part("sites")) {
await alarm("a page about returns is gone", "pages", /delivery and returns/, "pages:sa", "info:sa", "info:sa", 380, 365, false);
// ---- the order sites (the dry order feels a dead site too, so these are tried where it looks rarely: a closed store)
for (const [b, w] of [["site_500", /does not answer/], ["key", /refuses our key/], ["file_gone", /is gone/], ["file_old", /not the right version/], ["search", /cannot look/]] as [string, RegExp][]) await alarm("order site: " + b, "order_site", w, "order_site:iq", b + ":iq", b + ":iq", 50, 35, false);
await alarm("order site: updates wait", "site_updates", /WooCommerce/, "site_updates:eg", () => { updates["eg"] = ["WooCommerce"]; }, () => { updates["eg"] = []; }, 1445, 1445, false);
await alarm("order site: certificate ends in 9 days", "site_certificate", /ends on/, "site_certificate:sa", () => { certs["sa"] = new Date(now + 9 * 86_400_000).toISOString(); }, () => { delete certs["sa"]; }, 1445, 1445, false);
}
if (part("errors")) {
// ---- errors
const slot = (place: string, s: string, n: number) => sql("insert into public.error_counts values (date_bin('10 minutes', $1::timestamptz, timestamptz '2027-01-01'), $2, $3, $4) on conflict (slot, place, store_code) do update set n = excluded.n", [iso(), place, s, n]);
await alarm("the order function fails for customers", "function_errors", /taking orders/, "function_errors:order", () => slot("order", "", 4), () => null, 15, 75, true);
await alarm("pages break in a store", "store_errors", /broken page/, "store_errors:sa", () => slot("page", "sa", 40), () => null, 15, 75, false);
{ const n = inbox.length; await slot("page", "sa", 6); await slot("order", "", 2); await run(120); ok(inbox.length === n, "a few errors are not told"); }
// ---- the free limits
const use = (used: number) => sim.call("watch_usage_put", { p_rows: [{ item: "database", used }], p_now: iso() });
{ const n = inbox.length; await use(290); await run(10); ok(inbox.length === n, "58%: nothing"); await use(305); await run(5); ok(inbox.length === n + 1 && /61% used/.test(inbox[n]!.text) && /At 100%/.test(inbox[n]!.text), "61%: one message", inbox.slice(n)); await use(330); await run(60); ok(inbox.length === n + 1, "66%: silence");
  await use(405); await run(5); ok(inbox.length === n + 2 && /81% used/.test(inbox[n + 1]!.text) && inbox[n + 1]!.urgent, "81%: the second", inbox.slice(n)); await use(420); await run(60); ok(inbox.length === n + 2, "84%: silence"); await use(200); ok(!await open("limit_60:database") && !await open("limit_80:database"), "40%: both closed");
  if (SHOW) console.log("\n" + inbox[n + 1]!.text + "\n"); table.push("free limits".padEnd(46) + " one message at 60%, one at 80%, closed when it falls"); }
{ const day = (n: number) => new Date(now + n * 86_400_000).toISOString().slice(0, 10), n = inbox.length, d = Number(day(0).slice(8)) >= 29 ? 0 : 0; await sim.call("watch_usage_put", { p_rows: [{ item: "traffic", day: day(d), used: 1500 }], p_now: iso() }); await sim.call("watch_usage_put", { p_rows: [{ item: "traffic", day: day(d), used: 1400 }], p_now: iso() });
  ok(Number((await sql("select used from public.watch_usage where item = 'traffic'"))[0]!["used"]) === 1500, "a day read twice counts once"); await sim.call("watch_usage_put", { p_rows: [{ item: "traffic", day: day(-65), used: 5000 }], p_now: iso() }); ok(inbox.length === n && Number((await sql("select used from public.watch_usage where item = 'traffic'"))[0]!["used"]) === 1500, "last month's days are not in it"); }
// ---- in the list, without a second message
{ const n = inbox.length; await sql("insert into public.store_orders(store_code, event_id, order_number, status, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, gate_action, created_at) values ('sa', gen_random_uuid(), 'SA-1234567', 'failed', 1, 0, 1, '[]', repeat('a', 64), repeat('b', 64), 'allow', $1::timestamptz - interval '3 hours')", [iso()]).catch((e) => ok(false, "a waiting order could not be made up", String(e)));
  await run(10); ok(await open("orders_unsent:sa") && inbox.length === n, "an order that waits two hours stands in the list; its own message exists already"); await sql("update public.store_orders set status = 'sent' where order_number = 'SA-1234567'"); await run(10); ok(!await open("orders_unsent:sa"), "and leaves it when it arrived"); }
}
ok(inbox.every((m) => /<b>/.test(m.text) && /(To do|Customers):/.test(m.text) && !/[ء-ي]/.test(m.text)), "every message says what, whom and what to do, in English", inbox.find((m) => !/(To do|Customers):/.test(m.text))?.text);
// ---- strangers
const anon = (fn: string, args: Row) => sim.call(fn, args, { role: "anon" }).then(() => "let in", (e) => String(e));
for (const [fn, a] of [["watch_take", {}], ["watch_put", { p_results: [] }], ["error_note", { p_place: "order" }], ["owner_problems", {}], ["order_dry", { p_copy: "", p_store: "sa", p_event_id: crypto.randomUUID(), p_phone_hash: "", p_browser_hash: "", p_basket_hash: "", p_name_problem: null, p_quote: {} }]] as [string, Row][]) ok(/permission denied/.test(await anon(fn, a)), "a stranger may not call " + fn, await anon(fn, a));
ok(await anon("public_error_note", { p_store: "sa" }) === "let in" && await anon("public_error_note", { p_store: "x'; drop" }) === "let in", "a visitor's browser may say that a page broke"); ok((await sql("select count(*)::int as n from public.error_counts where place = 'page' and store_code not in ('sa','ae','om','eg','iq')"))[0]!["n"] === 0, "and nothing else");
const own = await sim.call<Row>("owner_problems", {}, await sim.owner("sa")); ok(Array.isArray(own["problems"]) && own["usage"].length >= 9, "the owner's page reads the list", own);

console.log("\n" + table.join("\n") + "\n"); await sim.close();
if (bad.length) { for (const b of bad) console.log("FAILED: " + b); process.exitCode = 1; } console.log(`${checks} checks, ${bad.length} failed, ${inbox.length} messages, ${((performance.now() - t0) / 1000).toFixed(0)} s`); process.exit(process.exitCode ?? 0);
