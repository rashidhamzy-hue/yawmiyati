// No order is lost, doubled, or cancelled in silence (docs/handoff/ORDER-NEVER-LOST.md): the real order code, the real resender and the real database
// functions on a throw-away practice copy as large as the real stores, with pretend order sites that fail in every way a site can. No network, no real
// order, made-up people. Time is moved by hand: two hours of retries take seconds.      bun scripts/order-never-lost-sim.ts
import { SQL } from "bun";
import { openSim, STORES, type Row } from "./local-db/sim-db.ts";
import { submitOrder, type SubmitDeps } from "../supabase/functions/_shared/order/submit.ts";
import { ownerNotSent, sendDue } from "../supabase/functions/_shared/order/send-due.ts";
import { callLimit } from "../supabase/functions/_shared/order/caller.ts";
import { wooConnector } from "../supabase/functions/_shared/order/woo-order.ts";
import { requiredRegions } from "../supabase/functions/_shared/order/price-order.ts";
import { sealingKey } from "../supabase/functions/_shared/crypto/sealed.ts";
import type { Market } from "../supabase/functions/_shared/brain/markets.ts";

const base = `postgres://postgres@127.0.0.1:${process.env.YAW_PGPORT ?? "54329"}/`, DB = "order_never_lost_sim", KEY = sealingKey(btoa(String.fromCharCode(...Array.from({ length: 32 }, (_, i) => (i * 37 + 5) % 256))))!;
const problems: string[] = []; let checks = 0;
const ok = (yes: unknown, what: string, seen?: unknown) => { checks++; if (!yes) problems.push(what + (seen === undefined ? "" : "  →  " + JSON.stringify(seen).slice(0, 500))); };
const t0 = performance.now(), sim = await openSim(DB, 12), { sql } = sim, secs = (from: number) => ((performance.now() - from) / 1000).toFixed(1) + " s", say = (s: string) => console.log(s);
await sql(`alter database ${DB} set work_mem = '2184kB'`); await sql(`alter database ${DB} set random_page_cost = 1.1`);
await Bun.$`psql -q -v ON_ERROR_STOP=1 -d ${base + DB} -f scripts/local-db/load-real-size.sql`.quiet();
await sql("update public.stock_rules set enabled = true where true"); await sql("update public.taager_offer_trust set state = 'confirmed' where true").catch(() => null);
await Promise.all(STORES.map(async (s) => { await sql("select public.stock_counts_refresh($1)", [s]); await sql("select public.stock_steps_refresh($1)", [s]); }));
// Plenty of everything: this test is about orders that travel, stock-control-sim.ts is about the last pieces.
await sql("update public.stock_counts set pieces = 5000, likely = 5000, stop_at = null where true"); await Promise.all(STORES.map((s) => sql("select public.stock_steps_refresh($1)", [s])));
await sql("update public.stores set catalog_release_enabled = true, checkout_enabled = true where true"); await sql("analyze");

// ---- five pretend order sites
type Mode = "up" | "down" | "lose_answer" | "slow_down" | "refuses" | "shaky";
type Woo = { id: number; status: string; billing: Row; meta_data: { key: string; value: string }[]; at: number };
const site: Record<string, Woo[]> = {}, asked = { made: 0, looked: 0 }; let mode: Mode = "up", searchDown = false, wait = 0, nextId = 1000, seed = 7, clock = 0;
const chance = () => (seed = (seed * 48271) % 2147483647) / 2147483647, siteNow = () => Date.now() + clock;
const mark = (o: { meta_data: Woo["meta_data"] }, k: string) => o.meta_data.find((x) => x.key === k)?.value ?? null;
/** Three sites answer as tools/connector/yawmiyati-orders.php does (scripts/order-site-test.ts proves the file itself on a real WooCommerce); two do not have it. */
const hasFile = (market: string) => market !== "eg" && market !== "iq";
const woo = (market: string) => (async (u: URL, i?: RequestInit) => {
  const url = new URL(u), rows = (site[market] ??= []);
  if (wait) await Bun.sleep(wait);
  if (i?.method === "POST") {
    asked.made++;
    const dice = chance(), m = mode === "shaky" ? (dice < 0.12 ? "down" : dice < 0.24 ? "lose_answer" : dice < 0.3 ? "slow_down" : "up") : mode;
    if (m === "down") throw Error("network"); if (m === "refuses") return Response.json({}, { status: 400 }); if (m === "slow_down") return new Response("", { status: 503 });
    const no = mark(JSON.parse(String(i.body)), "ym_order_number"), old = hasFile(market) ? rows.find((o) => mark(o, "ym_order_number") === no) : undefined;
    if (old) return Response.json({ code: "ym_order_exists", data: { status: 409, id: old.id, event: mark(old, "ym_event_id"), count: 1 } }, { status: 409 });
    const o: Woo = { ...JSON.parse(String(i.body)), id: nextId++, at: siteNow() }; rows.push(o);
    if (m === "lose_answer") throw Error("timeout");
    return Response.json({ id: o.id });
  }
  asked.looked++;
  if (searchDown || mode === "down") throw Error("network");
  if (mode === "shaky" && chance() < 0.1) return new Response("", { status: 502 });
  if (url.pathname.endsWith("/wc-ym/v1/order")) {
    if (!hasFile(market)) return Response.json({ code: "rest_no_route" }, { status: 404 });
    const o = rows.find((x) => mark(x, "ym_order_number") === url.searchParams.get("number")); return Response.json({ id: o?.id ?? null, event: o ? mark(o, "ym_event_id") : null, count: o ? 1 : 0 });
  }
  const p = url.searchParams, n = Number(p.get("per_page") ?? 10), page = Number(p.get("page") ?? 1), after = Date.parse(p.get("after") ?? "1970-01-01");
  return Response.json(rows.filter((o) => o.at > after).slice((page - 1) * n, page * n));
}) as typeof fetch;
const connector = { createOrder: (m, n, o) => wooConnector(() => ({ url: "https://ops.example", key: "k", secret: "s" }), woo(m)).createOrder(m, n, o), findOrder: (m, n, e, p) => wooConnector(() => ({ url: "https://ops.example", key: "k", secret: "s" }), woo(m)).findOrder(m, n, e, p) } as SubmitDeps["connector"];

// ---- shoppers
const rpc = (fn: string, args: Record<string, unknown>) => sim.call<any>(fn, args);
const behind: Promise<unknown>[] = [];
const deps = (address: string, model: string, over: Partial<SubmitDeps> = {}): SubmitDeps => ({ rpc, connector, hashKey: "h".repeat(40), copyKey: KEY, later: (w) => { behind.push(w); }, caller: address + "|" + model, address, ...over });
const settle = async () => { while (behind.length) await Promise.all(behind.splice(0)); };
const PHONE: Record<Market, (n: number) => string> = { sa: (n) => "05" + n, ae: (n) => "05" + n, om: (n) => "9" + String(n).slice(1), eg: (n) => "010" + n, iq: (n) => "0770" + String(n).slice(1) };
const NAMES = ["سارة أحمد", "محمد العلي", "نورة سالم", "خالد يوسف", "ليلى حسن", "عمر فارس", "هدى منصور", "ماجد راشد"], STREETS = ["حي النخيل شارع", "حي الورود شارع", "شارع الجامعة مبنى", "طريق المطار عمارة"];
let person = 0; const goods: Record<string, string[]> = {};
for (const s of STORES) goods[s] = (await sql("select b.listing_id::text as id from public.brain_listings b join public.stock_counts c on (c.store_code, c.sku) = (b.store_code, b.sku) where b.store_code = $1 order by md5(b.sku) limit 60", [s])).map((r) => r["id"]);
type Who = { market: Market; id: string; phone: string; name: string; address: string; notes: string; lines: Row[]; total: number; at: string; model: string };
async function shopper(market: Market, over: Partial<Who> = {}): Promise<Who> {
  const n = ++person, w: Who = { market, id: crypto.randomUUID(), phone: PHONE[market](20000000 + ((n * 7919 + 1345678) % 79999999)), name: NAMES[n % 8]!, address: `${STREETS[n % 4]} ${n}`, notes: `ملاحظة ${n}`, lines: [], total: 0, at: `10.${(n >> 8) % 250}.${n % 250}.7`, model: "iPhone " + (n % 30), ...over };
  // A product that can be ordered now, at the total the store itself says.
  for (let k = 0; !w.total && k < 20; k++) { w.lines = [{ kind: "item", listing_id: goods[market]![(n * 13 + k) % goods[market]!.length], quantity: 1 }]; const r = (await press({ ...w, total: -1 }, { later: undefined })).body as Row; if (r["status"] === "price_changed") w.total = r["quote"].total_minor; }
  return w;
}
const press = (w: Who, over: Partial<SubmitDeps> = {}) => submitOrder({ market: w.market, event_id: w.id, lines: w.lines, form: { name: w.name, phone: w.phone, city: "المدينة", address: w.address, notes: w.notes }, destination: requiredRegions(w.market)[0], expected_total_minor: w.total }, deps(w.at, w.model, over));
/** Everything in the database that knows a time moves back: the minutes have passed. */
async function pass(minutes: number) {
  clock += minutes * 60_000; const m = `interval '${minutes} minutes'`;
  await sql(`update public.store_orders set created_at = created_at - ${m}, sending_until = sending_until - ${m}, sent_at = sent_at - ${m} where true`); await sql(`update public.order_copies set created_at = created_at - ${m}, delete_after = delete_after - ${m}, next_at = next_at - ${m} where true`);
  await sql(`update public.order_attempts set created_at = created_at - ${m} where true`); await sql(`update public.stock_holds set placed_at = placed_at - ${m} where true`); await sql(`update public.order_quality_queue set created_at = created_at - ${m} where true`);

}

/** What the scheduler does every minute, including its own "is anything due?". */
const tick = async () => { const due = (await rpc("order_send_due", {})) as unknown[]; return due.length ? sendDue({ rpc, connector, keys: [KEY] }) : { due: 0, sent: 0, failed: 0, stopped: 0, skipped: 0 }; };
const minutes = async (n: number) => { const sum = { due: 0, sent: 0, failed: 0, stopped: 0, skipped: 0 } as Row; for (let i = 0; i < n; i++) { await pass(1); const r = (await tick()) as Row; for (const k in r) sum[k] += r[k]; } return sum; };
const fresh = async () => { await settle(); for (const k in site) site[k] = []; mode = "up"; searchDown = false; wait = 0; clock = 0; asked.made = asked.looked = 0; await sql("truncate public.support_cases, public.owner_channel_orders, public.order_attempts, public.store_orders, public.order_quality_queue, public.stock_holds cascade"); await Promise.all(STORES.map((s) => sql("select public.stock_steps_refresh($1)", [s]))); };
const all = () => Object.values(site).flat(), number = (o: Woo) => o.meta_data.find((x) => x.key === "ym_order_number")!.value;
/** Each of these people has exactly one parcel at the right site, with exactly what that person typed; nothing else is there, and no copy is left. */
async function onceEach(who: Who[], what: string) {
  const rows = all(), copies = (await sql("select count(*)::int as n from public.order_copies"))[0]!["n"], open = await sql("select status, failure, send_tries, now() - created_at as age from public.store_orders where status not in ('sent', 'refused')");
  const wrong = who.filter((w) => { const mine = (site[w.market] ?? []).filter((o) => o.meta_data.some((x) => x.key === "ym_event_id" && x.value === w.id)); return mine.length !== 1 || mine[0]!.billing["first_name"] !== w.name || mine[0]!.billing["address_1"] !== w.address || (mine[0] as Row)["customer_note"] !== w.notes; });
  ok(!wrong.length, `${what}: every order arrived once, with the right name and address`, { wrong: wrong.length, of: who.length }); ok(rows.length === who.length, `${what}: no parcel too many`, { parcels: rows.length, orders: who.length });
  ok(new Set(rows.map(number)).size === rows.length, `${what}: every order number once`); ok(!open.length, `${what}: nothing is still open`, open.slice(0, 3)); ok(copies === 0, `${what}: every safe copy is deleted`, copies);
}
say(`practice copy as large as the real stores ready after ${secs(t0)}`);

// ================================================================ 1. the order site is off for two hours, 50 orders
let t = performance.now(); await fresh(); mode = "down";
{ const who = await Promise.all(Array.from({ length: 50 }, (_, i) => shopper(STORES[i % 5]!))), answers = await Promise.all(who.map((w) => press(w))); await settle();
  ok(answers.every((a) => a.body["status"] === "ok" && a.body["order_number"]), "site off: every shopper has her order number at once", answers.map((a) => a.body["status"]));
  ok(all().length === 0, "site off: nothing arrived yet"); const kept = await sql("select count(*)::int as n, count(*) filter (where box ~ '^v1')::int as boxes from public.order_copies"); ok(kept[0]!["n"] === 50 && kept[0]!["boxes"] === 50, "site off: 50 encrypted copies are kept", kept[0]);
  const shown = await Promise.all(who.slice(0, 10).map((w, i) => rpc("public_order_status", { p_store: w.market, p_order_number: answers[i]!.body["order_number"], p_event_id: w.id }))); ok(shown.every((x) => x?.status === "placed"), "site off: her order page shows her order", shown[0]);
  const before = asked.made + asked.looked, r = await minutes(120); ok(r["sent"] === 0 && all().length === 0, "two hours off: nothing sent", r); say(`   two hours off: ${asked.made + asked.looked - before} questions to five dead sites`);
  const again = await press(who[0]!); await settle(); ok(again.body["order_number"] === answers[0]!.body["order_number"], "pressed again meanwhile: the same order number", again.body);
  const holds = (await sql("select count(*)::int as n from public.stock_holds where released_at is null"))[0]!["n"]; await Promise.all(STORES.map((s) => sql("select public.stock_follow($1)", [s]))); ok((await sql("select count(*)::int as n from public.stock_holds where released_at is null"))[0]!["n"] === holds, "their pieces stay kept while they wait");
  mode = "up"; let m = 0; for (; m < 70 && all().length < 50; m++) await minutes(1); await minutes(2); await onceEach(who, "site off for two hours"); ok(m <= 61, "all 50 arrive within the hour after it is back", m); say(`1. site off for 2 hours, 50 orders: ${all().length} parcels, the last ${m} minute(s) after it came back (${secs(t)})`); }

// ================================================================ 2. the site takes the order, its answer is lost
t = performance.now(); await fresh(); mode = "lose_answer"; searchDown = true;
{ const w = await shopper("ae"), a = await press(w); await settle(); ok(a.body["status"] === "ok" && all().length === 1, "answer lost: she has her number, the site has the parcel", a.body);
  mode = "up"; await minutes(1); ok(all().length === 1, "answer lost: nobody sends again before the lease ends"); await minutes(4); ok(all().length === 1, "answer lost and the search still down: nothing is sent blindly"); searchDown = false; await minutes(70); await onceEach([w], "answer lost"); say(`2. the answer is lost: 1 parcel (${secs(t)})`); }

// ================================================================ 3. pressed again and again while the first is under way (a reload keeps the attempt number)
t = performance.now(); await fresh(); wait = 120;
{ const w = await shopper("sa"), first = press(w); await Bun.sleep(40); const more = await Promise.all([press(w), press(w), first]); const later = await press(w); await settle();
  ok(new Set([...more, later].map((a) => a.body["order_number"])).size === 1 && later.body["status"] === "ok", "reloaded in the middle: one order number", more.map((a) => a.body)); await minutes(20); await onceEach([w], "reloaded in the middle"); say(`3. reload in the middle: 1 parcel (${secs(t)})`); }
// The same, at the worst moment and every time: her second press is under way while the first is being written down as sent. Her details, just deleted, do not come back.
await fresh(); mode = "down";
{ const w = await shopper("sa"), a = await press(w); await settle(); mode = "up"; const no = a.body["order_number"], hand = new SQL(base + DB, { max: 1 });
  let again: Promise<{ body: Row }> | undefined;
  await hand.begin(async (tx) => { await tx.unsafe("update public.store_orders set status = 'sent', connector_order_id = 1, sent_at = now() where order_number = $1", [no]); again = press(w) as Promise<{ body: Row }>; await Bun.sleep(700); });
  const b = await again!; await settle(); await hand.end(); const left = (await sql("select count(*)::int as n from public.order_copies"))[0]!["n"];
  ok(b.body["status"] === "ok" && b.body["order_number"] === no && !all().length, "pressed again while it is being confirmed: the same order, nothing sent again", { answer: b.body, parcels: all().length }); ok(left === 0, "pressed again while it is being confirmed: no safe copy comes back", left); }
// The page is read again after a lost answer, and the price went up meanwhile: the basket and the phone are the same, so it is still the order she has.
await fresh(); wait = 0;
for (const taken of [true, false]) for (const s of STORES) {
  const dearer = (async (fn: string, a: Record<string, unknown>) => { const r = await rpc(fn, a); if (fn === "order_basket") r.catalog = r.catalog.map((c: Row) => ({ ...c, list_price_minor: Number(c["list_price_minor"]) + 1000, sale_price_minor: null, quantity_offers: [] })); return r; }) as typeof rpc;
  const w = await shopper(s), before = all().length; if (!taken) mode = "down"; const a = (await press(w)).body as Row; await settle();
  const b = (await press(w, { rpc: dearer })).body as Row, c = (await press({ ...w, total: -1 }, { rpc: dearer })).body as Row, higher = c["quote"]?.total_minor ?? 0, d = (await press({ ...w, total: higher }, { rpc: dearer })).body as Row; mode = "up"; await settle(); await minutes(20);
  ok(b["order_number"] === a["order_number"] && higher > w.total && d["order_number"] === a["order_number"] && d["total_minor"] === w.total && all().length === before + 1, `${s}: price changed after a lost answer (${taken ? "it had arrived" : "not arrived yet"}): one order, at the total of the first`, [a["order_number"], b["order_number"], c["status"], higher - w.total, d["status"], d["order_number"], all().length - before]);
}

// ================================================================ 4. a slow order site never keeps her waiting
await fresh(); wait = 6000;
{ const w = await shopper("sa"); const at = performance.now(), a = await press(w), took = performance.now() - at; ok(a.body["status"] === "ok" && took < 2000, "order site needs 6 seconds: she has her answer within 2", Math.round(took)); say(`4. order site needs 6 seconds: she waits ${Math.round(took)} ms`); wait = 0; await settle(); await onceEach([w], "slow site"); }

// ================================================================ 4b. 200 real-looking orders behind one connection (a whole mobile network can share one address)
await fresh();
{ const limit = callLimit(), at = "10.77.77.77", models = ["iPhone", "Galaxy A15", "Redmi 13"], who = await Promise.all(Array.from({ length: 200 }, (_, i) => shopper("ae", { at, model: models[i % 3]! }))); await sql("truncate public.order_attempts"); await fresh();
  const let_in = who.every((w, i) => limit({ form: { phone: w.phone } }, at, w.model, i * 1000)); ok(let_in, "200 behind one connection: the door turns nobody away");
  const answers: Row[] = []; let i = 0; await Promise.all(Array.from({ length: 6 }, async () => { for (let w = who[i++]; w; w = who[i++]) answers.push((await press(w)).body); })); await settle();
  ok(answers.length === 200 && answers.every((a) => a["status"] === "ok"), "200 behind one connection: every shopper has her number", answers.filter((a) => a["status"] !== "ok").slice(0, 3));
  await onceEach(who, "200 behind one connection");
  const waits = answers.filter((a) => a["next"] === "review").length;
  await sql("update public.order_quality_queue set created_at = created_at - interval '10 days' where true"); for (let d = 0; d < 3; d++) await sql("select public.order_unanswered(now() + make_interval(days => $1))", [d]);
  const [q] = await sql("select count(*) filter (where status = 'waiting')::int as waiting, count(*) filter (where status = 'cancelled')::int as cancelled from public.order_quality_queue"), [r] = await sql("select count(*)::int as n from public.store_orders where status = 'refused'");
  ok(q!["cancelled"] === 0 && r!["n"] === 0 && q!["waiting"] === waits && waits > 0, "200 behind one connection: none refused, none cancelled, also after ten days", { q, r, waits });
  say(`4b. 200 orders behind one connection: ${200 - waits} sent on, ${waits} wait for the owner, 0 refused, 0 cancelled`); }

// ================================================================ 5. 300 orders in five minutes, a site that fails in every way
t = performance.now(); await fresh(); mode = "shaky";
{ const who = await Promise.all(Array.from({ length: 300 }, (_, i) => shopper(STORES[i % 5]!))), slow: number[] = [], answers: Row[] = [];
  for (let minute = 0; minute < 5; minute++) { const part = who.slice(minute * 60, minute * 60 + 60); let i = 0;
    await Promise.all([...Array.from({ length: 12 }, async () => { for (let w = part[i++]; w; w = part[i++]) { const at = performance.now(); answers.push((await press(w)).body); slow.push(performance.now() - at); } }), tick()]); await pass(1); }
  await settle(); const first = all().length; ok(answers.length === 300 && answers.every((a) => a["status"] === "ok"), "300 in five minutes: every shopper has her number", answers.filter((a) => a["status"] !== "ok").slice(0, 3));
  // The site stays shaky, so an unlucky order may need several of its hours: it is never given up.
  let m = 0; for (; m < 960 && (await sql("select 1 from public.order_copies limit 1")).length; m += 5) await minutes(5);
  await onceEach(who, "300 in five minutes"); slow.sort((a, b) => a - b); say(`5. 300 orders in 5 minutes, about one try in three fails: ${all().length} parcels, ${first} at the first try, the last after ${m} minutes; answers: middle ${Math.round(slow[150]!)} ms, slowest ${Math.round(slow[299]!)} ms (${secs(t)})`); ok(slow[299]! < 2000, "the slowest answer in the rush is under 2 seconds", Math.round(slow[299]!)); }

// ================================================================ 6. what the owner is told and can do while the site is off
await fresh(); mode = "down";
{ await sql("delete from public.owner_channel_outbox where true"); await sql("update public.owner_channel set tg_user = 99, tg_chat = 99, tg_name = 'x', linked_by = (select user_id from public.dashboard_members limit 1), linked_at = now() - interval '9 days' where one");
  await sql("insert into public.dashboard_members(user_id, store_code) select (select user_id from public.dashboard_members limit 1), s.code from public.stores s on conflict do nothing");
  const who = await Promise.all(Array.from({ length: 12 }, (_, i) => shopper(STORES[i % 5]!))); for (const w of who) await press(w); await settle(); const owner = await sim.owner("sa"), told = async () => (await sql("select payload::text as p from public.owner_channel_outbox where kind in ('orders_waiting', 'orders_ending', 'order_failed', 'orders_failed') order by id")).map((r) => r["p"] as string);
  const minute = async (n: number) => { for (let i = 0; i < n; i++) { await pass(1); await tick(); await sql("select public.owner_channel_collect_orders(now())"); await sql("select public.support_watch(now())"); } };
  await minute(118); ok((await told()).length === 0, "nothing is said in the first two hours", await told()); await minute(40); const said = await told(); ok(said.length === 1 && JSON.parse(said[0]!).orders === 12, "after two hours: one message for all 12", said);
  ok(!who.some((w) => said.join().includes(w.name) || said.join().includes(w.phone.slice(-8))), "nobody's name or phone in it"); ok((await sql("select 1 from public.support_cases where kind = 'not_sent'")).length === 0, "and no case beside it");
  const d = { rpc, connector, keys: [KEY], asOwner: (fn: string, a: Record<string, unknown>) => sim.call<unknown>(fn, a, owner) }, seen = await ownerNotSent(d, { action: "names" }) as { people: Row[] };
  ok(seen.people.length === 12 && who.every((w) => seen.people.some((p) => p["name"] === w.name && String(p["phone"]).endsWith(w.phone.slice(-8)))), "the signed-in owner sees every name and phone", seen.people.length);
  ok(await ownerNotSent({ ...d, asOwner: (fn, a) => sim.call(fn, a, crypto.randomUUID()) }, { action: "names" }).then(() => false, () => true), "a signed-in stranger sees none");
  const list = await sim.call<Row[]>("owner_orders_waiting", {}, owner), first = list[0]!, second = list[1]!; mode = "up";
  ok((await ownerNotSent(d, { action: "stop", store: first["store"], order: first["order"] }) as Row)["result"] === "stopped", "stop: never sent"); ok((await ownerNotSent(d, { action: "try", store: second["store"], order: second["order"] }) as Row)["result"] === "sent", "try now: sent");
  await minute(70); ok(all().length === 11 && new Set(all().map(number)).size === 11, "the other ten follow, once each", all().length); ok((await told()).length === 1, "still one message in all"); say(`6. 12 orders waiting: ${said.length} message, names only for the signed-in owner`); }
await fresh(); await sql("delete from public.owner_channel_outbox where true"); mode = "down";
{ await press(await shopper("sa")); await settle(); await pass(6 * 24 * 60 + 5); await sql("select public.owner_channel_collect_orders(now())"); await sql("select public.order_copies_old(now())"); ok((await sql("select 1 from public.owner_channel_outbox where kind = 'orders_ending'")).length === 1 && (await sql("select 1 from public.order_copies")).length === 1, "a day before the end the owner is told, and the copy is still there"); }

// ================================================================ 7. the owner's word, the clock, the switch, the key
await fresh(); mode = "down";
{ const w = await shopper("om"), a = await press(w); await settle(); await sql("update public.order_copies set stop_wanted = true, next_at = now() where true"); await minutes(3); ok((await sql("select status from public.store_orders"))[0]!["status"] === "failed", "stopped while the site is silent: it waits until the site can say whether it has the order");
  mode = "up"; await minutes(65); const o = (await sql("select status, failure from public.store_orders"))[0]!; ok(o["status"] === "refused" && all().length === 0 && (await sql("select 1 from public.order_copies")).length === 0, "stopped by the owner: never sent, copy deleted", o); ok((await rpc("public_order_status", { p_store: "om", p_order_number: a.body["order_number"], p_event_id: w.id })) === null, "stopped by the owner: her page no longer says placed"); }
await fresh(); mode = "lose_answer"; searchDown = true;
{ const w = await shopper("eg"); await press(w); await settle(); mode = "up"; searchDown = false; await sql("update public.order_copies set stop_wanted = true where true"); await minutes(65); const o = (await sql("select status, connector_order_id from public.store_orders"))[0]!; ok(o["status"] === "sent" && o["connector_order_id"], "stopped, but the site had it: found, so the owner can cancel it there", o); ok(all().length === 1, "and not made twice"); }
await fresh(); mode = "down";
{ const w = await shopper("iq"); await press(w); await settle(); await pass(7 * 24 * 60); await sql("select public.order_copies_old(now())"); mode = "up"; await minutes(5); ok((await sql("select 1 from public.order_copies")).length === 0 && all().length === 0, "after seven days the copy is gone, whatever happened"); }
await fresh(); await sql("update public.order_copy_rule set enabled = false where one"); mode = "down";
{ const w = await shopper("sa"), a = await press(w); await settle(); ok(a.body["status"] === "try_again" && (await sql("select 1 from public.order_copies")).length === 0, "switched off: the old way, she is asked to try again", a.body); mode = "up"; await pass(2); const b = await press(w); await settle(); ok(b.body["status"] === "ok" && all().length === 1, "and her next press sends it once", b.body); }
await sql("update public.order_copy_rule set enabled = true where one"); await fresh(); mode = "down";
{ const w = await shopper("sa"); await press(w); await settle(); mode = "up"; await pass(2); const other = sealingKey(btoa(String.fromCharCode(...Array.from({ length: 32 }, (_, i) => (i * 41 + 9) % 256))))!; const r = await sendDue({ rpc, connector, keys: [other] }); ok(r.failed === 1 && all().length === 0, "another key: not sent, not lost", r); const s = await sendDue({ rpc, connector, keys: [other, KEY] }); await minutes(5); ok(all().length === 1, "with the old key beside it: sent", s); }

await fresh(); await sim.close();
say(problems.length ? `\n${problems.length} of ${checks} checks FAILED:\n- ${problems.join("\n- ")}` : `\n${checks} checks, all passed, in ${secs(t0)}`);
process.exit(problems.length ? 1 : 0);
