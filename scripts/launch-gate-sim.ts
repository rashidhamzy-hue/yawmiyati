// The launch gate, the test window and the daily cap (docs/handoff/LAUNCH-GATE.md), on throw-away practice copies with the lock on. Nothing leaves the machine.
//   bun scripts/launch-gate-sim.ts           all parts, at the same time
//   bun scripts/launch-gate-sim.ts gate      each of the 16 lines turned red alone: the database refuses, whoever asks
//   bun scripts/launch-gate-sim.ts window    the test window: opens, takes an order, ends by itself even when the clock's job is late
//   bun scripts/launch-gate-sim.ts cap       80% is one message, the limit itself a second one, above the cap orders wait, a rush of 40 at once does not pass it
//   bun scripts/launch-gate-sim.ts stop      the big stop in the middle of a rush: not one order after it, the ones before it stay
//   bun scripts/launch-gate-sim.ts open      lines that turn red while a store is open: what closes, what pauses ads, what only tells
import { SQL } from "bun";
import { eachOf, gateGreen } from "./local-db/gate-green.ts";
import { openSim, type Row } from "./local-db/sim-db.ts";
const PARTS = ["gate", "window", "cap", "open", "stop"] as const, PART = process.argv[2] as (typeof PARTS)[number] | undefined;
if (!PART) { const runs = await Promise.all(PARTS.map(async (c) => { const p = Bun.spawn(["bun", import.meta.path, c], { stdout: "pipe", stderr: "inherit" }); const said = await new Response(p.stdout).text(); return { c, said, code: await p.exited }; }));
  for (const r of runs) console.log(`===== ${r.c}\n${r.said}`); process.exit(runs.some((r) => r.code) ? 1 : 0); }
const base = `postgres://postgres@127.0.0.1:${process.env.YAW_PGPORT ?? "54329"}/`;
let bad = 0; const ok = (yes: unknown, what: string, seen?: unknown) => { if (!yes) bad++; console.log(`${yes ? "ok     " : "PROBLEM"} ${what}${yes || seen === undefined ? "" : "  →  " + JSON.stringify(seen)}`); };
const sim = await openSim("launch_gate_sim_" + PART, PART === "cap" || PART === "stop" ? 12 : 3, true), { sql } = sim, owner = await sim.owner("ae"), one = async (q: string, v: unknown[] = []) => (await sql(q, v))[0]?.["v"], err = async (q: string) => sql(q).then(() => null, (e: Error) => e.message);
const S = "ae", HASH = (n: number) => n.toString(16).padStart(64, "0");
const GREEN = gateGreen(S), many = (q: string) => eachOf(sql, q);
await sql(`insert into public.taager_catalog(market, sku, product_id, listing, synced_at) values ('${S}', 'GATE-1', 990001, '{}', now())`); // the catalogue of the practice copy is empty
await sql(`insert into public.woo_connections(store_code, site_url) values ('${S}', 'https://ops-ae.example') on conflict do nothing`);
const Q = '{"subtotal_minor":14000,"delivery_minor":2800,"total_minor":16800,"saving_minor":0,"free_delivery":"","items":[{"sku":"GATE-1","slug":"gate","quantity":1,"total_minor":14000}]}';
await sql(`insert into public.stock_counts(store_code, sku, pieces, likely, read_at) values ('${S}', 'GATE-1', 100000, 100000, now())`);
for (const [k, q] of Object.entries(GREEN)) await many(q).catch((e) => { throw new Error(k + ": " + e.message); });
// The delivered test order of nine days ago, as the order function would have left it.
await sql(`insert into public.store_orders(store_code, event_id, order_number, status, gate_action, basket_hash, items, phone_hash, subtotal_minor, delivery_minor, total_minor, connector_order_id, created_at) values ('${S}', gen_random_uuid(), 'AE-9900001', 'sent', 'allow', '${HASH(2)}', '[{"sku":"GATE-1","quantity":1}]', '${HASH(1)}', 14000, 2800, 16800, 990001, now() - interval '9 days' + interval '20 minutes')`);
const red = async (test = false) => ((await one(`select public.launch_gate('${S}', ${test}) as v`)) as Row)["lines"].filter((l: Row) => !l["ok"]).map((l: Row) => l["line"] + ":" + l["why"]) as string[];
const open = () => err(`update public.stores set checkout_enabled = true where code = '${S}'`), close = () => sql(`update public.stores set checkout_enabled = false where code = '${S}'`), isOpen = () => one(`select public.order_checkout_state('${S}')->>'checkout' as v`);
let person = 100; const orderSql = (n: number) => `select public.order_begin('${S}', gen_random_uuid(), '${HASH(n)}', null, '${HASH(n + 5e6)}', null, '${Q}'::jsonb, '{}'::jsonb) as v`, order = async () => (await one(orderSql(++person))) as Row;
const outbox = (kind: string) => one("select count(*)::integer as v from public.owner_channel_outbox where kind = $1", [kind]);
ok((await red()).length === 0, "all 16 lines are green on a store in order", await red());

if (PART === "gate") {
  const BREAK: [string, string, string][] = [
    ["taager_file", "a late file", `update public.taager_catalog set synced_at = now() - interval '4 days' where market = '${S}'`], ["taager_file", "a file the check never judged", `update public.taager_sync_batches set verdict = null where market = '${S}'`],
    ["held_file", "a file that waits for the owner", `insert into public.taager_sync_batches(market, country, source, completed_at, verdict) values ('${S}', 'ARE', 'taager-stock', now(), 'held')`],
    ["stock_control", "stock control off", `update public.stock_rules set enabled = false where store_code = '${S}'`], ["prices_offers", "a price the audit flags", `update public.price_audit_runs set result = '{"counts": {"margin_below_band": 1}}' where store_code = '${S}'`],
    ["offers_confirmed", "a kind of offer nobody confirmed", `update public.taager_offer_trust set state = 'listed' where store_code = '${S}'`], ["night", "last night failed", `update public.brain_health set ok = false where store_code = '${S}'`],
    ["order_site", "the order site refuses our key", `update public.watch_state set ok = false, why = 'key_refused' where kind = 'order_site' and store_code = '${S}'`], ["order_site", "Taager does not listen there", `update public.woo_site_checks set hooks = '{"ok": false}' where store_code = '${S}'`],
    ["order_search", "orders cannot be looked up", `update public.watch_state set ok = false, why = 'search' where kind = 'order_site' and store_code = '${S}'`], ["dry_order", "the last dry order failed", `update public.watch_state set ok = false, why = 'price' where kind = 'dry_order' and store_code = '${S}'`],
    ["dry_order", "no dry order for nine hours", `update public.watch_state set at = now() - interval '9 hours' where kind = 'dry_order' and store_code = '${S}'`], ["backup", "a backup of two days ago", "update public.backup_runs set at = now() - interval '2 days' where true"],
    ["telegram", "no test message arrived", "delete from public.owner_channel_outbox where true"], ["telegram", "messages are stuck", "insert into public.owner_channel_outbox(kind, dedupe, payload, tries, send_after) values ('x', 'stuck', '{}', 3, now())"], ["order_protection", "no safe copy of orders", "update public.order_copy_rule set enabled = false where true"],
    ["order_protection", "no robot check", "update public.order_safety set robot_orders = false where true"], ["daily_cap", "no cap", `update public.store_day_caps set per_day = null where store_code = '${S}'`],
    ["customer_pages", "the privacy page is gone", `update public.watch_state set ok = false, why = 'privacy' where kind = 'pages' and store_code = '${S}'`], ["problems", "the order function keeps failing", `insert into public.owner_channel_problems(key, kind, seen_at, opened_at, detail) values ('function_errors:order', 'function_errors', now(), now(), '{"why": "order"}')`],
    ["test_order", "no delivered test order", "delete from public.order_tracking where woo_order_id = 990001"],
  ];
  for (const [line, what, q] of BREAK) {
    await many(q); const e = await open(), lines = (await red()).map((x) => x.split(":")[0]);
    // The two older locks speak first for their own line.
    const said = line === "stock_control" ? e?.includes("stock_control_off") : line === "offers_confirmed" ? e?.includes("taager_offers_not_confirmed") || (e === null && lines.length === 0) : e?.includes("launch_gate: ") && e.includes(line);
    // A key that is refused cannot search either: that one turns both lines of the order site.
    ok(said && (line === "offers_confirmed" || lines.join() === (what.includes("our key") ? "order_site,order_search" : line)), `${what}: refused, "${line}" is red and no other line`, { e, lines });
    if (e === null) await close(); for (const g of Object.values(GREEN)) await many(g);
  }
  ok((await red()).length === 0, "repaired: green again", await red());
  await sql(`update public.stores set catalog_release_enabled = false where code = '${S}'`); ok((await open())?.includes("store_hidden"), "a hidden store does not open"); await many(GREEN["store"]!);
  ok(await sim.call("brain_set_checkout", { p_store: S, p_enabled: true }, owner).then(() => true, (e: Error) => e.message) === true && (await isOpen()) === "true", "all green: the owner's button opens the store");
  ok((await err(`update public.stock_rules set enabled = false where store_code = '${S}'`))?.includes("ordering_open") ?? false, "stock control cannot be switched off while it is open");
}
if (PART === "window") {
  await many("delete from public.order_tracking where woo_order_id = 990001"); ok((await red()).join() === "test_order:none" && (await red(true)).length === 0, "without a delivered test order only the last line is red, and a window does not ask for it");
  ok((await open())?.includes("test_order"), "customers: still closed"); const w = await sim.call<Row>("launch_window_open", { p_store: S, p_minutes: 120 }, owner);
  ok((await isOpen()) === "true" && Date.parse(w["ends_at"]) - Date.now() < 7_201_000, "the owner opens a window of two hours", w);
  ok(await sim.call("brain_set_checkout", { p_store: S, p_enabled: true }, owner).then(() => false, (e: Error) => e.message.includes("test_window_open")), "a window never slides into a real opening");
  ok((await order())["action"] === "allow", "an order goes through in the window");
  await sql("select public.launch_tick()"); ok((await isOpen()) === "true", "the clock leaves a running window alone");
  // The time is over and the clock's job has not come yet: closed all the same.
  await sql("alter table public.launch_windows drop constraint launch_windows_check"); await sql(`update public.launch_windows set ends_at = now() - interval '1 second' where store_code = '${S}' and closed_at is null`);
  ok((await isOpen()) === "false" && (await order().then(() => false, () => true)), "one second after its end no order passes, before the clock has come");
  await sql("select public.launch_tick()"); ok((await one(`select checkout_enabled as v from public.stores where code = '${S}'`)) === false && (await outbox("window_closed")) === 1, "the clock switches the store off and says so once");
  await sql("select public.launch_tick(now() + interval '5 minutes')"); await sql("select public.owner_channel_checks(now() + interval '10 minutes')"); ok((await outbox("window_closed")) === 1 && (await outbox("ordering_down")) === 0, "nothing more, and no alarm that ordering went off");
  await sim.call("launch_window_open", { p_store: S, p_minutes: 60 }, owner); await sim.call("brain_set_checkout", { p_store: S, p_enabled: false }, owner);
  ok(!(await one("select exists (select 1 from public.launch_windows where closed_at is null) as v")), "stopping by hand ends the window too");
  // The window's row is deleted by hand while the store is open: nothing says any more when it ends.
  await sim.call("launch_window_open", { p_store: S, p_minutes: 60 }, owner); await sql("delete from public.launch_windows where closed_at is null"); ok((await isOpen()) === "false" && (await order().then(() => false, () => true)), "the window's row deleted by hand: from that second no order passes");
  await sql("select public.launch_tick()"); ok((await one(`select checkout_enabled as v from public.stores where code = '${S}'`)) === false && (await outbox("closed_unproven")) === 1, "and the clock closes the store and says so once");
  await sql("alter table public.stores disable trigger zz_launch_gate_guard"); await sql(`update public.stores set checkout_enabled = true where code = '${S}'`); await sql("alter table public.stores enable trigger zz_launch_gate_guard"); await sql("select public.launch_tick()");
  ok((await one(`select checkout_enabled as v from public.stores where code = '${S}'`)) === false, "opened past the lock while a line is red: closed within a minute");
  await many(`update public.watch_state set ok = false, why = 'price' where kind = 'dry_order' and store_code = '${S}'`); ok(await sim.call("launch_window_open", { p_store: S, p_minutes: 60 }, owner).then(() => false, (e: Error) => e.message.includes("dry_order")) && !(await one("select exists (select 1 from public.launch_windows where closed_at is null) as v")), "a red line stops a window as well, and leaves none behind");
}
if (PART === "cap") {
  await open(); const said: string[] = []; for (let i = 0; i < 7; i++) said.push((await order())["action"]); await sql("select public.launch_tick()"); ok(said.every((x) => x === "allow") && (await outbox("day_cap")) === 0, "7 of 10: taken, no message", said);
  await order(); await sql("select public.launch_tick()"); await sql("select public.launch_tick()"); ok((await outbox("day_cap")) === 1, "8 of 10: one message");
  const rush = await Promise.all(Array.from({ length: 40 }, order)), let_ = rush.filter((r) => r["action"] === "allow").length, held = rush.filter((r) => r["action"] === "hold");
  ok(let_ === 2 && held.length === 38, "40 at the same moment: exactly the last 2 go on, 38 wait for the owner, none is refused", { let_, held: held.length });
  ok((await one("select count(*)::integer as v from public.order_quality_queue where 'day_cap' = any(reasons)")) === 38, "the held ones say why");
  await sql("select public.launch_tick()"); await sql("select public.launch_tick()"); ok((await outbox("day_cap")) === 2, "a second message when the limit is reached, and never a third that day");
  const dry = (await one(`select public.order_dry('v1.00000000.' || repeat('A', 16) || '.' || repeat('A', 60), '${S}', gen_random_uuid(), '${HASH(77)}', '${HASH(78)}', '${HASH(79)}', null, '${Q}'::jsonb) as v`)) as Row; ok(dry["action"] !== "hold", "a dry order is neither counted nor stopped", dry);
  await sim.call("owner_day_cap_set", { p_store: S, p_per_day: 200 }, owner); ok((await order())["action"] === "allow", "the owner raises the cap: the next order goes on");
  ok((await one(`select public.store_day_orders('${S}', now() + interval '1 day') as v`)) === 0, "the next day begins at nought");
}
if (PART === "open") {
  await open(); const T = (m: number) => `date_trunc('hour', now()) + interval '1 hour' + interval '${m} minutes'`, tick = (m: number) => sql(`select public.launch_tick(${T(m)})`), told = async () => (await sql("select payload from public.owner_channel_outbox where kind = 'problem'")).map((x) => (x["payload"]["rows"] as Row[]).map((r) => r["why"]).join()).join("|");
  await tick(0); await tick(5); ok((await told()) === "", "an open store in order: silence", await told());
  await sql("update public.backup_runs set at = now() - interval '30 days' where true"); await tick(10); ok((await told()) === "", "one bad reading tells nobody"); await tick(15); await tick(20); ok((await told()) === "backup" && (await isOpen()) === "true", "the second one is one message, and the store stays open", await told());
  await many(GREEN["backup"]!); await tick(25); ok(!(await one("select exists (select 1 from public.owner_channel_problems where kind = 'launch' and closed_at is null and opened_at is not null) as v")), "repaired: it closes by itself");
  await sql(`update public.price_audit_runs set result = '{"counts": {"margin_below_band": 3}}' where store_code = '${S}'`); await tick(30); await tick(35);
  ok((await told()) === "backup|prices_offers" && (await isOpen()) === "true" && (await one("select detail->>'ads' as v from public.owner_channel_problems where key = 'launch:prices_offers:ae'")) === "true", "prices that need a look: one message, ads wait, the store stays open", await told());
  await sql(`update public.taager_catalog set synced_at = now() - interval '80 hours' where market = '${S}'`); ok((await isOpen()) === "false", "a Taager file older than 72 hours closes ordering by itself"); await sql(`update public.taager_catalog set synced_at = now() where market = '${S}'`); ok((await isOpen()) === "true", "and a fresh one opens it again");
  await sql("alter table public.stock_rules disable trigger user"); await sql(`update public.stock_rules set enabled = false where store_code = '${S}'`); await tick(40); await tick(45); ok((await isOpen()) === "false", "stock control lost by force: ordering is closed after ten minutes at most");
}
if (PART === "stop") {
  await open(); await sim.call("owner_day_cap_set", { p_store: S, p_per_day: 5000 }, owner);
  // Everybody on a connection of their own: on shared ones Bun loses an answer now and then when the one before it was refused, and waits for ever.
  const alone = async () => { const c = new SQL(base + "launch_gate_sim_stop", { max: 1 }), n = ++person; try { return (await c.unsafe(orderSql(n)))[0]["v"] as Row; } finally { void c.end().catch(() => null); } };
  // 60 people press "send" in half a second; the owner presses stop in the middle. Each order notes when it was asked for.
  let stopped = Infinity; const t0 = Date.now(), one_ = async (i: number) => { await Bun.sleep(i * 8); const asked = Date.now(); const r = await alone().then((x) => x["action"] as string, (e: Error) => e.message); return { asked, r }; };
  const stop = (async () => { await Bun.sleep(240); const a = Date.now(), v = await sim.call("owner_stop_ordering", { p_store: S }, owner); stopped = Date.now(); return { v, took: stopped - a }; })();
  // Ten more always press after the stop, however slow the machine is.
  const crowd = Promise.all(Array.from({ length: 60 }, (_, i) => one_(i))), s = await stop; await Bun.sleep(5); const all = [...await Promise.all(Array.from({ length: 10 }, (_, i) => one_(i))), ...await crowd], late = all.filter((x) => x.asked > stopped);
  ok(JSON.stringify(s.v) === '["ae"]' && s.took < 5000, `the stop took ${s.took} ms`, s); ok(all.some((x) => x.r === "allow"), "orders before the stop were taken"); ok(late.length > 5 && late.every((x) => x.r.includes("checkout_off")), "not one order that was sent after the stop", late.filter((x) => !x.r.includes("checkout_off")).slice(0, 3));
  const n = await one("select count(*)::integer as v from public.order_attempts"); ok(all.every((x) => x.r === "allow" || x.r === "hold" || x.r.includes("checkout_off")), "every other one was told that the store is closed", all.map((x) => x.r).filter((r) => !/allow|hold|checkout_off/.test(r)).slice(0, 3));
  await sql("select public.launch_tick()"); ok((await isOpen()) === "false", "it stays stopped"); console.log(`${all.filter((x) => x.r === "allow").length} taken, ${all.length - all.filter((x) => x.r === "allow").length} refused, ${Date.now() - t0} ms, ${n} attempts kept`);
}
console.log(bad ? `${bad} PROBLEMS` : "0 problems"); await sim.close(); process.exit(bad ? 1 : 0);
