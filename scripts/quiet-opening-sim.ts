// The quiet opening and the store without a receiver (docs/handoff/QUIET-OPENING.md): the real order code, the real resender and the real database functions on
// a throw-away practice copy, with the launch gate locked as it is on the real one. Made-up people, a pretend order site, no network.   bun scripts/quiet-opening-sim.ts
import { eachOf, gateGreen } from "./local-db/gate-green.ts";
import { openSim, type Row } from "./local-db/sim-db.ts";
import { submitOrder, type SubmitDeps } from "../supabase/functions/_shared/order/submit.ts";
import { sendDue } from "../supabase/functions/_shared/order/send-due.ts";
import { wooConnector } from "../supabase/functions/_shared/order/woo-order.ts";
import { requiredRegions } from "../supabase/functions/_shared/order/price-order.ts";
import { sealingKey } from "../supabase/functions/_shared/crypto/sealed.ts";

const S = "om", DB = "quiet_opening_sim", KEY = sealingKey(btoa(String.fromCharCode(...Array.from({ length: 32 }, (_, i) => (i * 37 + 5) % 256))))!;
let bad = 0, checks = 0; const ok = (yes: unknown, what: string, seen?: unknown) => { checks++; if (!yes) bad++; console.log(`${yes ? "ok     " : "PROBLEM"} ${what}${yes || seen === undefined ? "" : "  →  " + JSON.stringify(seen).slice(0, 600)}`); };
const sim = await openSim(DB, 12, true), { sql } = sim, one = async (q: string, v: unknown[] = []) => (await sql(q, v))[0]?.["v"], count = async (q: string) => Number(await one(`select count(*)::integer as v from ${q}`));
await Bun.$`psql -q -v ON_ERROR_STOP=1 -d ${`postgres://postgres@127.0.0.1:${process.env.YAW_PGPORT ?? "54329"}/${DB}`} -f scripts/local-db/load-real-size.sql`.quiet();
const owner = await sim.owner(S), asOwner = <T = Row>(fn: string, a: Row) => sim.call<T>(fn, a, owner), said = (p: Promise<unknown>) => p.then(() => null, (e: Error) => e.message);
await sql("insert into public.woo_connections(store_code, site_url) select code, 'https://ops.example' from public.stores on conflict do nothing");
// Everything in the gate green except the last line; the offers only "listed", as on the real store.
for (const [k, q] of Object.entries(gateGreen(S))) if (k !== "test_order" && k !== "offers_confirmed") await eachOf(sql, k === "stock_control" ? "alter table public.stock_rules disable trigger user; " + q : q);
await sql("update public.taager_offer_trust set state = 'listed' where true"); await sql("update public.store_day_caps set per_day = null where true");
await sql("select public.stock_counts_refresh($1)", [S]); await sql("update public.stock_counts set pieces = 5000, likely = 5000, stop_at = null, read_at = now() where true"); await sql("select public.stock_steps_refresh($1)", [S]); await sql("analyze");
const red = async () => ((await one(`select public.launch_gate('${S}') as v`)) as Row)["lines"].filter((l: Row) => !l["ok"]).map((l: Row) => l["line"] + ":" + l["why"]).join();
const open = () => said(sql(`update public.stores set checkout_enabled = true where code = '${S}'`));

// ================================================================ a. nobody can receive a test order here
{ const before = await red(); ok(before.includes("test_order:none"), "without the owner's word the line asks for a delivered order", before);
  for (const s of ["sa", "ae"]) ok((await said(asOwner("owner_opening_set", { p_store: s, p_what: "no_receiver", p_on: true })))?.includes("has_a_receiver"), `${s}: refused, this store has a receiver`);
  ok((await said(sql("update public.store_opening set no_receiver = true where store_code = 'sa'")))?.includes("check"), "sa: not even by hand in the database");
  ok(await said(sim.call("owner_opening_set", { p_store: S, p_what: "quiet", p_on: false }, { role: "anon" })), "a stranger cannot touch the switches"); ok(await said(sim.call("owner_opening_set", { p_store: S, p_what: "quiet", p_on: false })), "nor anything that is not the signed-in owner");
  await asOwner("owner_opening_set", { p_store: S, p_what: "no_receiver", p_on: true });
  const used = (await sql(`select offer_type as t from public.taager_offer_types_used('${S}')`)).map((r) => r["t"]), states = await sql(`select offer_type as t, state from public.taager_offer_trust where store_code = '${S}'`);
  ok(used.length > 0 && used.every((t) => states.find((x) => x["t"] === t)?.["state"] === "watching"), "his word switches the watch on for every kind of offer the store uses", states);
  ok((await red()) === "daily_cap:" + ((await red()).match(/daily_cap:([^,]*)/)?.[1]) + ",test_order:no_cap", "the cap is still missing", await red());
  await asOwner("owner_day_cap_set", { p_store: S, p_per_day: 1000 }); ok((await red()) === "test_order:no_other_store", "no store has delivered a test order yet", await red()); ok((await open())?.includes("test_order"), "the database keeps it closed");
  const h = "a".repeat(64); await sql(`insert into public.launch_windows(store_code, opened_at, ends_at, closed_at) values ('ae', now() - interval '9 days', now() - interval '9 days' + interval '2 hours', now() - interval '8 days')`);
  await sql(`insert into public.store_orders(store_code, event_id, order_number, status, gate_action, basket_hash, items, phone_hash, subtotal_minor, delivery_minor, total_minor, connector_order_id, created_at) values ('ae', gen_random_uuid(), 'AE-9900001', 'sent', 'allow', '${h}', '[]', '${h}', 14000, 2800, 16800, 990001, now() - interval '9 days' + interval '20 minutes')`);
  await sql(`insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at, phone_hash) values ('ae', 990001, 'AE-9900001', 'shipped', now() - interval '9 days', now(), '${h}')`);
  ok((await red()) === "test_order:no_other_store", "shipped is not delivered"); await sql("update public.order_tracking set status = 'delivered' where woo_order_id = 990001"); ok((await red()) === "", "delivered in the UAE: every line is green", await red());
  await sql(`update public.taager_offer_trust set state = 'listed' where store_code = '${S}' and offer_type = 'quantity'`); ok((await red()).includes("test_order:not_watched"), "one kind of offer not watched: red again", await red());
  await sim.call("taager_offer_watch", { p_store: S, p_type: "quantity" }); ok((await one("select public.launch_gate('ae') as v") as Row)["lines"].some((l: Row) => l["line"] === "test_order"), "the UAE keeps its own line"); }

// ================================================================ b. forty orders in the quiet opening
type Parcel = { id: number; status: string; billing: Row; meta_data: { key: string; value: string }[]; at: number }; const site: Parcel[] = []; let nextId = 1000, clock = 0;
const mark = (o: Parcel, k: string) => o.meta_data.find((x) => x.key === k)?.value ?? null;
const woo = (async (u: URL, i?: RequestInit) => { const url = new URL(u); await Bun.sleep(15);
  if (i?.method === "POST") { const o = { ...JSON.parse(String(i.body)), id: nextId++, at: Date.now() + clock } as Parcel; site.push(o); return Response.json({ id: o.id }); }
  if (url.pathname.endsWith("/wc-ym/v1/order")) { const o = site.find((x) => mark(x, "ym_order_number") === url.searchParams.get("number")); return Response.json({ id: o?.id ?? null, event: o ? mark(o, "ym_event_id") : null, count: o ? 1 : 0 }); }
  return Response.json(site.filter((o) => o.at > Date.parse(url.searchParams.get("after") ?? "1970-01-01"))); }) as unknown as typeof fetch;
const connector = wooConnector(() => ({ url: "https://ops.example", key: "k", secret: "s" }), woo) as SubmitDeps["connector"], behind: Promise<unknown>[] = [];
const rpc = (fn: string, a: Record<string, unknown>) => sim.call<any>(fn, a), settle = async () => { while (behind.length) await Promise.all(behind.splice(0)); };
const goods = (await sql(`select b.listing_id::text as id from public.brain_listings b join public.store_offers o on o.listing_id = b.listing_id and o.store_code = b.store_code and o.kind = 'quantity' and o.status = 'approved' where b.store_code = '${S}' and b.paused is null group by 1 order by 1 limit 12`)).map((r) => r["id"] as string);
const plain = (await sql(`select b.listing_id::text as id from public.brain_listings b join public.stock_counts c on (c.store_code, c.sku) = (b.store_code, b.sku) where b.store_code = '${S}' and b.paused is null order by md5(b.sku) limit 40`)).map((r) => r["id"] as string);
type Who = { n: number; phone: string; name: string; address: string; id: string; lines: Row[]; total: number }; let person = 0;
const press = (w: Who, later = true) => submitOrder({ market: S, event_id: w.id, lines: w.lines, form: { name: w.name, phone: w.phone, city: "المدينة", address: w.address, notes: "" }, destination: requiredRegions(S)[0], expected_total_minor: w.total },
  { rpc, connector, hashKey: "h".repeat(40), copyKey: KEY, ...(later ? { later: (p: Promise<unknown>) => { behind.push(p); } } : {}), caller: `10.0.${w.n}.7|Phone ${w.n}`, address: `10.0.${w.n}.7` } as SubmitDeps);
async function shopper(over: Partial<Who> = {}, from = plain): Promise<Who> {
  const n = ++person, w: Who = { n, phone: "9" + String(2000000 + n * 7919), name: ["سارة أحمد", "محمد العلي", "نورة سالم", "خالد يوسف"][n % 4]!, address: `حي النخيل شارع ${n}`, id: crypto.randomUUID(), lines: [], total: 0, ...over, };
  for (let k = 0; !w.total && k < 20; k++) for (const quantity of from === goods ? [2, 3] : [1]) { if (w.total) break; w.lines = [{ kind: "item", listing_id: from[(n * 5 + k) % from.length], quantity }]; const r = (await press({ ...w, total: -1 }, false)).body as Row; if (r["status"] === "price_changed") w.total = r["quote"].total_minor; }
  return w; }
const pass = async (minutes: number) => { clock += minutes * 60_000; const m = `interval '${minutes} minutes'`;
  for (const [t, cols] of Object.entries({ store_orders: ["created_at", "sending_until", "sent_at"], order_copies: ["created_at", "delete_after", "next_at"], order_attempts: ["created_at"], stock_holds: ["placed_at"], order_quality_queue: ["created_at", "decided_at"] })) await sql(`update public.${t} set ${cols.map((c) => `${c} = ${c} - ${m}`).join(", ")} where store_code = '${S}'`); };
const tick = async () => { const due = (await rpc("order_send_due", {})) as unknown[]; if (due.length) await sendDue({ rpc, connector, keys: [KEY] }); };
const waiting = (reason: string) => sql(`select id::text as id, order_ref as no, reasons from public.order_quality_queue where store_code = '${S}' and status = 'waiting' and '${reason}' = any(reasons) order by order_ref`);

ok((await open()) === null, "the store opens through the lock", await red());
const known = await Promise.all(Array.from({ length: 10 }, () => shopper())), firstTen = await Promise.all(known.map((w) => press(w))); await settle(); await tick();
ok(firstTen.every((r) => r.body["status"] === "ok") && site.length === 10, "before the quiet opening: ten orders go straight to the order site", firstTen.map((r) => r.body["status"]));
// Nine were delivered. The tenth was sent back at the door; another person was delivered to in the UAE only.
await sql(`insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at, phone_hash) select o.store_code, o.connector_order_id, o.order_number, case when o.order_number = '${firstTen[9]!.body["order_number"]}' then 'refused' else 'delivered' end, now() - interval '5 days', now(), o.phone_hash from public.store_orders o where o.store_code = '${S}'`);
await pass(3 * 24 * 60); await sql(`delete from public.order_attempts where true`);
await asOwner("owner_opening_set", { p_store: S, p_what: "quiet", p_on: true });
const back = (await sql(`select phone_hash as h from public.order_tracking where store_code = '${S}' and status = 'refused'`))[0]!["h"];
const again = known.map((w) => ({ ...w, id: crypto.randomUUID(), total: 0 })), people = [...await Promise.all(again.map((w) => shopper({ ...w, lines: [], n: w.n }))), ...await Promise.all(Array.from({ length: 30 }, (_, i) => shopper({}, i < 8 ? goods : plain)))];
const keptBefore = await count("public.stock_holds where released_at is null"), parcels = site.length, answers = await Promise.all(people.map((w) => press(w))); await settle(); await tick();
ok(people.length === 40 && answers.every((r) => r.body["status"] === "ok" && r.body["order_number"]), "40 orders: every shopper has her order number at once", answers.map((r) => r.body["status"]));
let held = await waiting("first_order"); ok(held.length === 31, "31 wait: 30 new people and the one whose parcel was sent back", held.length); ok((await count(`public.order_quality_queue q join public.store_orders o on o.order_number = q.order_ref where o.phone_hash = '${back}' and q.status = 'waiting'`)) === 1, "a parcel sent back is not a delivered one");
ok(site.length === parcels + 9, "the nine known customers went straight on", site.length - parcels); ok((await count("public.stock_holds where released_at is null")) - keptBefore === 9, "a waiting order keeps no stock", (await count("public.stock_holds where released_at is null")) - keptBefore);
const seen = await Promise.all(people.slice(10, 15).map((w, i) => rpc("public_order_status", { p_store: S, p_order_number: answers[10 + i]!.body["order_number"], p_event_id: w.id }))); ok(seen.every((x) => x?.status === "placed"), "her order page shows her order as placed", seen[0]);

// Telegram: one message each, at 08:00 for the night's, nothing about a person.
await sql("delete from public.owner_channel_outbox where true"); await sql("delete from public.owner_channel_orders where true"); await sql("update public.owner_channel set linked_at = now() - interval '9 days' where true");
const night = (await one("select (((now() at time zone 'Asia/Beirut')::date + 1) + time '02:10') at time zone 'Asia/Beirut' as v")) as Date, day = (await one("select (((now() at time zone 'Asia/Beirut')::date + 1) + time '12:10') at time zone 'Asia/Beirut' as v")) as Date;
const T = (d: Date) => new Date(d).toISOString(); await sql("select public.owner_channel_collect_orders($1::text::timestamptz)", [T(night)]);
let told = await sql("select kind, payload, action_id, to_char(send_after at time zone 'Asia/Beirut', 'HH24:MI') as at from public.owner_channel_outbox where kind like 'order%'"), heldTold = told.filter((r) => r["kind"] === "order_held");
ok(heldTold.length === 31 && heldTold.every((r) => r["at"] === "08:00" && r["action_id"]), "31 orders of the night: 31 messages with buttons, at 08:00 Beirut", { n: heldTold.length, at: heldTold[0]?.["at"], kinds: [...new Set(told.map((r) => r["kind"]))] });
const words = JSON.stringify(told.map((r) => r["payload"])); ok(!people.some((w) => words.includes(w.name) || words.includes(w.phone) || words.includes(w.address)), "no name, no phone, no address in any of them"); ok(words.includes("first_order"), "each says that it is a first order");
await sql("delete from public.owner_channel_outbox where true"); await sql("delete from public.owner_channel_orders where true"); await sql("select public.owner_channel_collect_orders($1::text::timestamptz)", [T(day)]);
ok((await count("public.owner_channel_outbox where kind = 'order_held' and send_after <= '" + T(day) + "'")) === 31, "by day: at once");

// It waits, and nothing happens to it: no hand-over, no alarm, no cancelling.
for (const m of [5, 120, 600, 1440]) { await pass(m); await tick(); await sql("select public.order_unanswered(now())").catch(() => null); await sql("select public.order_copies_tell(now())"); await sql("select public.watch_errors(now())"); await sql("select public.launch_tick()"); }
ok((await waiting("first_order")).length === 31 && site.length === parcels + 9, "a day and a half later all 31 still wait and nothing was sent", { waiting: (await waiting("first_order")).length, sent: site.length - parcels });
ok((await count("public.owner_channel_problems where closed_at is null and kind <> 'launch'")) === 0 && (await one(`select public.order_checkout_state('${S}')->>'checkout' as v`)) === "true", "the watcher counts no problem and the store stays open", await sql("select kind, key from public.owner_channel_problems where closed_at is null")); ok((await red()) === "", "no line of the gate is red because of them", await red());
ok(((await asOwner<Row[]>("owner_orders_waiting", {})) ?? []).length === 0, "they are not listed as orders that could not be sent");
await press(people[20]!); await settle(); ok(site.length === parcels + 9, "she presses send again: the same order, still waiting");

// "Send to Taager", two taps at once on each of 29; one is cancelled by the owner; one is left alone for a week.
held = await waiting("first_order"); const left = held[30]!, off = held[29]!, go = held.slice(0, 29), holds = await count("public.stock_holds where released_at is null");
const taps = await Promise.all(go.flatMap((q) => [0, 1].map(() => asOwner("brain_order_queue_decide", { p_store: S, p_id: q["id"], p_decision: "released" }).then((r) => r["status"] as string, (e: Error) => e.message))));
ok(taps.filter((x) => x === "released").length === 29 && taps.filter((x) => x.includes("unknown_or_decided")).length === 29, "two taps at once: one counts, the other is told that it is decided", [...new Set(taps)]);
ok((await count("public.stock_holds where released_at is null")) - holds === 29, "on release the stock is checked and kept", (await count("public.stock_holds where released_at is null")) - holds);
await asOwner("brain_order_queue_decide", { p_store: S, p_id: off["id"], p_decision: "cancelled" }); await Promise.all([tick(), tick()]); await pass(1); await tick(); await pass(10); await tick();
const mine = (no: string) => site.filter((o) => mark(o, "ym_order_number") === no).length; ok(go.every((q) => mine(q["no"]) === 1), "each of the 29 is at the order site exactly once, within a minute", go.filter((q) => mine(q["no"]) !== 1).length); ok(mine(off["no"]) === 0, "the cancelled one never left");
ok(go.every((q) => { const o = site.find((x) => mark(x, "ym_order_number") === q["no"])!, w = people[answers.findIndex((a) => a.body["order_number"] === q["no"])]!; return o.billing["first_name"] === w.name && o.billing["address_1"] === w.address; }), "with what that person typed");
await pass(4.8 * 24 * 60); await tick(); const late = site.find((o) => mark(o, "ym_order_number") === left["no"]); ok(late && late.status === "on-hold" && (await waiting("first_order")).length === 1, "nobody answered for a week: before the sealed copy ends it goes to the order site as a HELD order, and still waits for the owner", { status: late?.status });

// ================================================================ c. the cap, ads, a wrong charge
await asOwner("owner_day_cap_set", { p_store: S, p_per_day: 1 }); await sql("delete from public.order_attempts where true"); const capped = [await shopper({ ...known[0]!, id: crypto.randomUUID(), total: 0, lines: [] }), await shopper()], before = site.length; for (const w of capped) await press(w); await settle();
const why = (await sql(`select reasons from public.order_quality_queue where status = 'waiting' order by created_at desc limit 2`)).map((r) => r["reasons"].join("+")); ok(why.includes("first_order+day_cap"), "above the cap a first order says both reasons", why); await sql("select public.launch_tick()");
for (const k of [1, 2]) await press(await shopper({ ...known[k]!, id: crypto.randomUUID(), total: 0, lines: [] })); await settle(); ok((await sql(`select reasons from public.order_quality_queue where status = 'waiting' and reasons = '{day_cap}'`)).length >= 1, "above the cap a known customer waits too, for the cap alone", why); ok(answers.length === 40 && site.length >= before, "nobody was refused");
await asOwner("owner_day_cap_set", { p_store: S, p_per_day: 1000 });
await sql("update public.ads_settings set live = true where true"); const ad = async () => (await one(`select public.ads_blocker_settings(c, now()) as v from jsonb_populate_record(null::public.ad_campaigns, jsonb_build_object('store_code', '${S}', 'channel', 'meta', 'money', 'own')) c`)) as string;
await sql("update public.ad_platforms set mode = 'clicks', money = 'own' where true"); ok((await ad()) === "quiet_opening", "no ad can run in a quiet opening", await ad());
await asOwner("owner_opening_set", { p_store: S, p_what: "quiet", p_on: false }); ok((await ad()) !== "quiet_opening", "the owner ends it: this reason is gone", await ad()); const free = await shopper(), n0 = site.length; await press(free); await settle(); await tick(); ok(site.length === n0 + 1, "and a new customer's order goes straight on"); await asOwner("owner_opening_set", { p_store: S, p_what: "quiet", p_on: true });
const withOffer = (await sql(`select o.order_number as no from public.taager_offer_first_orders('${S}', 'quantity') o`)).map((r) => r["no"] as string); ok(withOffer.length === 5 && !withOffer.includes(off["no"]), "the first five orders with a quantity price are watched, a cancelled one is not among them", withOffer);
const exp = async (no: string) => Number(await one("select expected_minor as v from public.taager_order_charges where order_number = $1", [no])); await sim.call("taager_order_charged", { p_store: S, p_order: withOffer[0]!, p_charged: await exp(withOffer[0]!) });
ok((await one(`select state as v from public.taager_offer_trust where store_code = '${S}' and offer_type = 'quantity'`)) === "watching", "Right: the watch goes on"); await sim.call("taager_order_charged", { p_store: S, p_order: withOffer[1]!, p_charged: (await exp(withOffer[1]!)) + 5000 });
ok((await one(`select state as v from public.taager_offer_trust where store_code = '${S}' and offer_type = 'quantity'`)) === "off", "one Wrong switches that kind of offer off in this store"); ok((await one(`select state as v from public.taager_offer_trust where store_code = 'ae' and offer_type = 'quantity'`)) === "listed", "and only in this store");

// ================================================================ d. a test window in Saudi Arabia, and a window whose row is deleted by hand
await sql(`update public.stores set checkout_enabled = false where code = '${S}'`); ok((await one(`select opened_as as v from public.store_opening where store_code = '${S}'`)) === null, "closed: nothing is left of how it was opened");
for (const [k, q] of Object.entries(gateGreen(S))) if (!["test_order", "offers_confirmed", "stock_control"].includes(k)) await eachOf(sql, q);
await asOwner("launch_window_open", { p_store: S, p_minutes: 60 }); const test = await shopper(), r = await press(test); await settle(); await tick(); const q = (await waiting("first_order")).find((x) => x["no"] === r.body["order_number"]); ok(q && mine(q["no"]) === 0, "in a test window too the order waits for \"Send to Taager\"", r.body);
await asOwner("brain_order_queue_decide", { p_store: S, p_id: q!["id"], p_decision: "released" }); await tick(); ok(mine(q!["no"]) === 1, "his tap sends it");
await sql("delete from public.launch_windows where closed_at is null"); const lost = (await press(await shopper())).body as Row; ok((await one(`select public.order_checkout_state('${S}')->>'checkout' as v`)) === "false" && lost["status"] !== "ok", "the window's row is deleted by hand: from that second no order is taken", lost);
await sql("select public.launch_tick()"); ok((await one(`select checkout_enabled as v from public.stores where code = '${S}'`)) === false && (await count("public.owner_channel_outbox where kind = 'closed_unproven'")) === 1, "and the clock closes the store and says so once");
console.log(bad ? `${bad} PROBLEMS of ${checks}` : `0 problems, ${checks} checks, 40 orders`); await sim.close(); process.exit(bad ? 1 : 0);
