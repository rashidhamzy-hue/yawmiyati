// The proof of stock control (docs/handoff/STOCK-CONTROL.md): a pretend Taager with real pieces, other sellers who buy them too, and our own orders
// through the real database functions, in a throw-away copy of the local test database (scripts/local-db/run.sh up). No network, no real order.
//   bun scripts/stock-control-sim.ts           the scenes, how fast an order is, and the table
//   bun scripts/stock-control-sim.ts --risk    also the risk with other sellers: thousands of pretend rushes in memory, by speed and by minutes between counts
// Time passes by making everything in the database older. "Our own fault" = pieces accepted beyond what Taager's last count, less our own orders, allowed.
import { createHash } from "node:crypto";
import { openSim, type Row } from "./local-db/sim-db.ts";

const base = `postgres://postgres@127.0.0.1:${process.env.YAW_PGPORT ?? "54329"}/`, DB = "stock_control_sim";
const problems: string[] = []; let checks = 0;
const ok = (yes: unknown, what: string, seen?: unknown) => { checks++; if (!yes) problems.push(what + (seen === undefined ? "" : "  →  " + JSON.stringify(seen).slice(0, 400))); return !!yes; };
const sim = await openSim(DB, 50), { sql } = sim;
await Bun.$`psql -q -v ON_ERROR_STOP=1 -d ${base + DB} -f scripts/local-db/like-live.sql`.quiet();
await sql("update public.taager_offer_trust set state = 'confirmed' where true"); await sql("update public.order_safety_rules set value = low where true");
await sql("update public.store_day_caps set per_day = null where true"); // above the owner's daily cap an order waits and keeps no piece: this rehearsal is about the pieces only
// The state before the switch is measured with orders too, so the opening guard is off for these few lines, in this throw-away copy only.
await sql("update public.stock_rules set enabled = false where true"); // on in two stores since 31 Dec 2026; the rehearsal begins with it off
await sql("alter table public.stores disable trigger stock_control_opening_guard"); await sql("update public.stores set checkout_enabled = true, catalog_release_enabled = true where true"); await sql("alter table public.stores enable trigger stock_control_opening_guard");
const OWNER = await sim.owner("sa"), hex = (s: string) => createHash("sha256").update(s).digest("hex");
type Store = "sa" | "iq"; type Item = { sku: string; slug: string; quantity: number };

// ---- the pretend Taager: the pieces it really has, how it shows them, and when it takes an order's pieces off
const truth = new Map<string, number>(); let takes: "placed" | "confirmed" | "shipped" = "shipped";
const inside: Record<string, [string, number][]> = {}, parts = (i: Item) => (inside[i.sku] ?? [[i.sku, 1]]).map(([p, n]) => [p, n * i.quantity] as const);
const bucket = (n: number) => (n <= 0 ? "not_available" : n < 10 ? "less_than_10" : n >= 1000 ? "more_than_1000" : `from_${Math.floor(n / 10) * 10}_to_${Math.floor(n / 10) * 10 + 9}`);
async function show(store: Store, sku: string, exact = true) {
  const n = Math.max(0, truth.get(sku) ?? 0), iq = store === "iq";
  await sql(`update public.taager_catalog set synced_at = now(), detail_synced_at = now(), batch_id = $3, listing = listing || jsonb_build_object('stockAvailability', $4::text::jsonb),
    detail = jsonb_set(detail, '{variant}', (detail->'variant') || jsonb_build_object('availability', $5::text, 'merchantInfo', jsonb_build_object('orderable', $6::boolean) || $7::text::jsonb)) where market = $1 and sku = $2`,
    [store, sku, batch[store], JSON.stringify(iq ? null : { stockBucket: bucket(n), stockRange: n <= 0 ? "not_available" : "available" }), n <= 0 ? "not_available" : "available", n > 0, JSON.stringify(exact && !iq ? { remainingQuantity: n } : {})]);
}
const batch = {} as Record<Store, string>;
/** A sync: Taager's figures as they are now, read by the button and imported. */
async function sync(store: Store, skus: string[], exact = true) {
  batch[store] = (await sql("insert into public.taager_sync_batches(market, country, source, is_full, started_at, finished_at, completed_at, imported_at, handled_at, reported_at, read_from) values ($1, $2, 'taager-stock', false, now(), now(), now(), now(), now(), now(), clock_timestamp()) returning id", [store, store === "iq" ? "IRQ" : "SAU"]))[0]!["id"];
  await sql("update public.taager_catalog set synced_at = now(), detail_synced_at = now() where market = $1", [store]);
  for (const s of skus) await show(store, s, exact);
  await sql("select public.stock_counts_refresh($1)", [store]); await sql("select public.stock_steps_refresh($1)", [store]);
}
const AGE = ["stock_counts:read_at,lock_at,stop_at", "stock_holds:placed_at,taken_at,released_at", "stock_steps:count_at,since", "store_orders:created_at,sent_at,sending_until", "order_attempts:created_at", "order_tracking:placed_at,modified_at,confirmed_at,shipped_at,closed_at", "taager_catalog:synced_at,detail_synced_at", "taager_sync_batches:started_at,finished_at,completed_at,imported_at,handled_at,reported_at,read_from", "owner_channel_outbox:created_at", "stock_unfilled:seen_at"];
const later = async (minutes: number) => { for (const x of AGE) { const [t, c] = x.split(":"); await sql(`update public.${t} set ${c!.split(",").map((k) => `${k} = ${k} - interval '${minutes} minutes'`).join(", ")} where true`); } };
const tick = () => sql("select public.stock_tick()");

// ---- our orders, through order_begin as the order function calls it
let person = 0; type Got = { store: Store; items: Item[]; number?: string; short?: { slug: string; can: number }; event: string; phone: string; action?: string; gone?: boolean };
const orders: Got[] = [];
async function order(store: Store, items: Item[], again?: Got, name: string | null = null): Promise<Got> {
  const me = again ?? { store, items, event: crypto.randomUUID(), phone: hex("p" + ++person) }, total = items.reduce((s, i) => s + 24900 * i.quantity, 0);
  const r = await sim.call<Row>("order_begin", { p_store: store, p_event_id: me.event, p_phone_hash: me.phone, p_browser_hash: hex("b" + me.phone), p_basket_hash: hex(JSON.stringify(items)), p_name_problem: name,
    p_quote: { subtotal_minor: total, delivery_minor: 2800, total_minor: total + 2800, saving_minor: 0, items: items.map((i) => ({ ...i, total_minor: 24900 * i.quantity })) } });
  const got: Got = { ...me, number: r["order_number"], short: r["short"], action: r["action"] }; if (!again && got.number && got.action !== "refuse") orders.push(got); return got;
}
let woo = 900000;
const send = async (o: Got) => { await sql("select public.order_finish($1, $2, $3)", [o.store, o.number, ++woo]); if (takes === "placed") take(o); return woo; };
const take = (o: Got) => { for (const i of o.items) for (const [p, n] of parts(i)) truth.set(p, (truth.get(p) ?? 0) - n); };
const status = async (o: Got, s: string, reason: string | null = null) => sql(`insert into public.order_tracking(store_code, woo_order_id, order_number, status, reason_bucket, placed_at, modified_at, confirmed_at, shipped_at)
   select store_code, connector_order_id, order_number, $3, $4, created_at, now(), case when $3 in ('confirmed', 'shipped') then clock_timestamp() end, case when $3 = 'shipped' then clock_timestamp() end from public.store_orders where store_code = $1 and order_number = $2
   on conflict (store_code, woo_order_id) do update set status = excluded.status, reason_bucket = excluded.reason_bucket, modified_at = now(), confirmed_at = coalesce(order_tracking.confirmed_at, excluded.confirmed_at), shipped_at = coalesce(order_tracking.shipped_at, excluded.shipped_at)`, [o.store, o.number, s, reason]);
const pieces = (sku: string, from = 0) => orders.slice(from).filter((o) => !o.gone).reduce((s, o) => s + o.items.reduce((t, i) => t + parts(i).reduce((u, [p, n]) => u + (p === sku ? n : 0), 0), 0), 0);
const left = async (store: Store, sku: string) => Number((await sql("select pieces_left from public.stock_left($1, array[$2])", [store, sku]))[0]?.["pieces_left"] ?? -1);
const step = async (store: Store, sku: string) => (await sql("select step from public.stock_steps where store_code = $1 and sku = $2", [store, sku]))[0]?.["step"] ?? "normal";
const shown = async (store: Store, slug: string) => (await sql("select hidden_reason from public.brain_listing_state_base($1) s where s.slug = $2", [store, slug]))[0]?.["hidden_reason"] ?? "on sale";
async function clean() { orders.length = 0; for (const t of ["stock_holds", "stock_steps", "stock_counts", "stock_parts", "stock_unfilled", "store_orders", "order_tracking", "order_quality_queue", "order_attempts", "taager_stock_velocity_cache"]) await sql(`delete from public.${t} where true`); }
const table: Row[] = []; const line = (scene: string, stock: number | string, asked: number, accepted: number, refused: number, ours: number, others: number | string = 0) => table.push({ scene, stock, asked, accepted, refused, "oversold (our fault)": ours, "oversold (others bought them)": others });
const A = "LIVE1sa", B = "LIVE2sa", C = "LIVE3sa", a = (quantity: number): Item => ({ sku: A, slug: "live-1-sa-700001", quantity }), b = (quantity: number): Item => ({ sku: B, slug: "live-2-sa-700002", quantity });
const START = Object.fromEntries((await sql("select sku, slug, hidden_reason from public.brain_listing_state_base('sa')")).map((r) => [r["sku"], r["hidden_reason"]]));

// ---- 0. off: nothing is counted, nobody is refused
await order("sa", [a(6)]); await order("sa", [a(6)]);
ok((await sql("select (select count(*) from public.stock_holds) + (select count(*) from public.stock_counts) + (select count(*) from public.stock_steps) as n"))[0]!["n"] == 0, "switch off: nothing is written");
const speed = async (n: number, item: (i: number) => Item[]) => { const t: number[] = []; for (let i = 0; i < n; i++) { const s = performance.now(); await order("sa", item(i)); t.push(performance.now() - s); } t.sort((x, y) => x - y); return { half: t[n >> 1]!.toFixed(1), p95: t[Math.floor(n * 0.95)]!.toFixed(1) }; };
await speed(30, () => [a(1)]); const off = await speed(150, () => [a(1), b(1)]);
await clean();
await sql("update public.stock_rules set enabled = true where store_code in ('sa', 'iq')");
truth.set(A, 1000); truth.set(B, 1000); truth.set(C, 1000); await sync("sa", [A, B, C]); await speed(30, () => [a(1)]); const on = await speed(150, () => [a(1), b(1)]); await clean();

// ---- 1. a viral product: 300 pieces, 500 orders in a few minutes, 40 at a time
{ truth.set(A, 300); await sync("sa", [A]); const want = Array.from({ length: 500 }, (_, i) => (i % 5 === 0 ? 2 : 1)); let asked = 0, no = 0, lie = 0;
  const jobs = [...want]; await Promise.all(Array.from({ length: 40 }, async () => { for (let q = jobs.pop(); q; q = jobs.pop()) { asked += q; const r = await order("sa", [a(q)]); if (r.short) { no++; if (r.short.can >= q) lie++; } } }));
  const got = pieces(A); ok(got <= 300, "300 pieces: never more than 300", got); ok(got >= 298, "300 pieces: nearly all are sold", got); ok(!lie, "the answer names a number that is too large");
  ok(await step("sa", A) === "closed" && await shown("sa", "live-1-sa-700001") === "stock_closed", "sold out: closed for now", [await step("sa", A), await shown("sa", "live-1-sa-700001")]);
  line("300 pieces, 500 orders in minutes", 300, asked, got, no, Math.max(0, got - 300));
  // A sync in the middle of it all changes nothing: Taager has not taken them yet, so its count still says 300.
  await sync("sa", [A]); ok(await left("sa", A) === 0, "a new count of 300 does not forget our 300 orders", await left("sa", A)); const more = await order("sa", [a(1)]); ok(more.short?.can === 0, "still closed after that sync", more); }

// ---- 2. a hundred orders in the same moment for the last ten pieces; the same order pressed twenty times
await clean(); { truth.set(A, 10); await sync("sa", [A]); const t = performance.now(), r = await Promise.all(Array.from({ length: 100 }, () => order("sa", [a(1)]))), ms = performance.now() - t, got = pieces(A);
  ok(got === 10 && r.filter((x) => x.short).length === 90, "last ten pieces: ten orders", got); line("100 orders at once, last 10 pieces", 10, 100, got, 90, Math.max(0, got - 10)); console.log(`100 orders at once: all answered in ${Math.round(ms)} ms`);
  await clean(); truth.set(A, 10); await sync("sa", [A]); const me: Got = { store: "sa", items: [a(2)], event: crypto.randomUUID(), phone: hex("twenty") }; const same = await Promise.all(Array.from({ length: 20 }, () => order("sa", [a(2)], me)));
  ok(new Set(same.map((x) => x.number)).size === 1 && await left("sa", A) === 8, "the same order twenty times reserves once", await left("sa", A)); line("the same order pressed 20 times", 10, 40, 2, 0, 0); }

// ---- 3. a sync in the middle of a rush, for each moment at which Taager may really take our pieces, with the right setting, the careful one and a wrong one
for (const [real, set] of [["placed", "placed"], ["placed", "shipped"], ["confirmed", "confirmed"], ["confirmed", "shipped"], ["shipped", "shipped"], ["shipped", "placed"]] as const) { await clean(); takes = real; await sql("update public.stock_rules set taken_step = $1 where true", [set]);
  truth.set(A, 100); await sync("sa", [A]); let asked = 0, no = 0; const from: Got[] = [], done = new Set<Got>();
  for (let round = 0; round < 10; round++) { for (let i = 0; i < 20; i++) { asked++; const r = await order("sa", [a(1)]); if (r.short) no++; else { await send(r); from.push(r); } }
    await later(45); for (const o of from.slice(0, round * 20)) if (!done.has(o)) { done.add(o); await status(o, "confirmed"); if (real === "confirmed") take(o); }
    if (round > 2) for (const o of from.slice((round - 3) * 20, (round - 2) * 20)) { await status(o, "shipped"); if (real === "shipped") take(o); }
    await tick(); await sync("sa", [A]); }
  const got = pieces(A), over = Math.max(0, got - 100), wrong = real === "shipped" && set === "placed";
  if (wrong) ok(over > 0, "a setting that is too early is seen to be wrong here", got); else { ok(!over, `syncs in a rush, Taager takes at "${real}", set to "${set}"`, got); if (real === set) ok(got === 100, `and all are sold in the end (${real})`, got); }
  line(`${wrong ? "WRONG SETTING, for comparison: " : ""}10 syncs during a rush; Taager takes pieces when ${real}, set to "${set}"`, 100, asked, got, no, over); }
takes = "shipped"; await sql("update public.stock_rules set taken_step = 'shipped' where true");

// ---- 4. cancelled and refused orders give their pieces back; it opens again by itself
await clean(); { truth.set(A, 40); await sync("sa", [A]); let no = 0; for (let i = 0; i < 60; i++) { const r = await order("sa", [a(1)]); if (r.short) no++; else await send(r); }
  ok(pieces(A) === 40 && await step("sa", A) === "closed", "forty sold"); for (const o of orders.slice(0, 2)) { await status(o, "cancelled", "changed_mind"); o.gone = true; } await tick(); ok(await step("sa", A) === "closed", "two pieces back: not worth opening yet", await left("sa", A));
  for (const o of orders.slice(2, 10)) { await status(o, "unreachable"); o.gone = true; } await tick(); ok(await left("sa", A) === 10 && await step("sa", A) === "low", "ten pieces back: open again, as low", [await left("sa", A), await step("sa", A)]);
  const big = await order("sa", [a(6)]); ok(big.short?.can === 2, "low: two in one order at most, and it says so", big); for (let i = 0; i < 20; i++) { const r = await order("sa", [a(1)]); if (r.short) no++; }
  const got = pieces(A); ok(got === 40, "never more than forty kept", got); line("40 pieces, 10 orders cancelled or not reached", 40, 81, got, no, Math.max(0, got - 40)); }

// ---- 5. a pack of 3, a set of two and a pair: all use the pieces of the products inside
await clean(); { const add = (sku: string, items: unknown[]) => sql(`insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials, synced_at, batch_id) select market, $1, product_id + 5000 + $3::integer, 0, 'bundle', $1, listing, jsonb_set(detail, '{variant,bundleItems}', $2::text::jsonb), financials, now(), batch_id from public.taager_catalog where market = 'sa' and sku = 'LIVE1sa'`, [sku, JSON.stringify(items), sku.length]);
  await add("PACK3sa", [{ sku: A, quantity: 3 }]); await add("SETABsa", [{ sku: A, quantity: 1 }, { productId: 700002, quantity: 2 }]); inside["PACK3sa"] = [[A, 3]]; inside["SETABsa"] = [[A, 1], [B, 2]];
  truth.set(A, 50); truth.set(B, 40); await sync("sa", [A, B]); const kinds: Item[][] = [[{ sku: "PACK3sa", slug: "live-1-sa-700001", quantity: 1 }], [{ sku: "SETABsa", slug: "live-2-sa-700002", quantity: 1 }], [a(1), b(1)], [a(3)], [{ sku: "PACK3sa", slug: "live-1-sa-700001", quantity: 1 }, a(1), { sku: "SETABsa", slug: "live-2-sa-700002", quantity: 1 }]];
  let no = 0; await Promise.all(Array.from({ length: 20 }, async (_, w) => { for (let i = 0; i < 6; i++) if ((await order("sa", kinds[(w + i) % kinds.length]!)).short) no++; }));
  const x = pieces(A), y = pieces(B); ok(x <= 50 && y <= 40 && x >= 45, "packs, sets and pairs share the pieces", [x, y]); line("packs of 3, a set and pairs sharing two products, 120 orders", "50 + 40", 120, x + y, no, Math.max(0, x - 50) + Math.max(0, y - 40)); await sql("delete from public.taager_catalog where sku in ('PACK3sa', 'SETABsa')"); }

// ---- 6. Iraq: no count at all, a careful limit until the next sync; pieces Taager promised open more
await clean(); { const I = "LIVE1iq", i = (quantity: number): Item => ({ sku: I, slug: "live-1-iq-700001", quantity }), limit = Number((await sql("select unknown_limit from public.stock_rules where store_code = 'iq'"))[0]!["unknown_limit"]);
  truth.set(I, 12); await sync("iq", [I]); const r = await Promise.all(Array.from({ length: 50 }, () => order("iq", [i(1)]))); const first = pieces(I); ok(first === limit, "Iraq: the careful limit", first); ok(await shown("iq", "live-1-iq-700001") === "stock_closed", "Iraq: closed after it", await shown("iq", "live-1-iq-700001"));
  await later(60); await sync("iq", [I]); ok(await left("iq", I) === 0, "a new sync alone does not free pieces that Taager has not taken", await left("iq", I));
  for (const o of orders) { await send(o); await status(o, "shipped"); take(o); } await tick(); await later(60); await tick(); await sync("iq", [I]); ok(await left("iq", I) === limit, "after they were shipped and a new sync: open again", await left("iq", I));
  line(`Iraq, no counts: limit of ${limit} until the next sync`, "12 (unseen)", 50, first, r.filter((x) => x.short).length, Math.max(0, first - 12));
  await sim.call("owner_stock_lock", { p_store: "iq", p_slug: "live-1-iq-700001", p_pieces: 100 }, OWNER); const n = orders.length; await Promise.all(Array.from({ length: 150 }, () => order("iq", [i(1)]))); ok(pieces(I, n) === 100, "Iraq with 100 pieces Taager promised us: 100 orders", pieces(I, n)); line("Iraq, 100 pieces promised by Taager, 150 orders at once", 100, 150, pieces(I, n), 50, Math.max(0, pieces(I, n) - 100)); }

// ---- 7. a late sync: the safety stock grows with the age and with how fast others buy, until nothing is sold on an old count
await clean(); { truth.set(A, 60); await sql("insert into public.taager_stock_velocity_cache(market, sku, per_day) values ('sa', $1, 10)", [A]); await sync("sa", [A]); const seen: number[] = []; for (const h of [0, 12, 24, 47]) { if (h) await later((h - [0, 12, 24, 47][[0, 12, 24, 47].indexOf(h) - 1]!) * 60); await tick(); seen.push(await left("sa", A)); }
  ok(seen[0] === 60 && seen[1] === 50 && seen[2] === 40 && seen[3]! <= 21, "the safety stock grows with the age of the count", seen); console.log("a count of 60 that is 0, 12, 24 and 47 hours old, others buy 10 a day: we sell at most", seen.join(", ")); await later(120); ok(await step("sa", A) !== undefined, "two days");
  await tick(); let got = 0, no = 0; for (let k = 0; k < 40; k++) (await order("sa", [a(1)])).short ? no++ : got++; line("a sync 49 hours late, others bought 10 a day", "60, others took 20", 40, got, no, 0, Math.max(0, got - 40)); ok(got <= 20, "old count: only what is surely there", got);
  await later(24 * 60); let closed = false; try { await order("sa", [a(1)]); } catch (e) { closed = /checkout_off/.test(String(e)); } ok(closed, "after 72 hours ordering is off, as before"); }

// ---- 8. the order site fails: kept while nobody knows, back after two hours when it surely was not made
await clean(); { truth.set(A, 6); await sync("sa", [A]); for (let i = 0; i < 6; i++) await order("sa", [a(1)]); const [x, y, z, w, ...rest] = orders as [Got, Got, Got, Got, ...Got[]]; await sql("select public.order_finish('sa', $1, null, 'http 500')", [w.number]); await sql("select public.order_finish('sa', $1, null, 'http 500')", [x.number]); await sql("select public.order_finish('sa', $1, null, 'unknown: timeout')", [y.number]); await sql("select public.order_finish('sa', $1, null, 'http 500')", [z.number]); for (const o of rest) await send(o);
  await tick(); ok(await left("sa", A) === 0, "a failed order keeps its piece at first"); const second = await order("sa", [a(1)], x); ok(second.number === x.number && await left("sa", A) === 0, "the second press is the same order and reserves nothing new", second);
  ok(await sim.call("order_attempt_open", { p_store: "sa", p_event_id: x.event, p_phone_hash: x.phone }) !== null, "its own price can be found again though the product is closed now");
  await later(130); await tick(); ok(await left("sa", A) === 3, "after two hours the three surely unsent come back, the unclear one does not", await left("sa", A));
  const buyers = [await order("sa", [a(1)]), await order("sa", [a(1)]), await order("sa", [a(1)])]; ok(buyers.every((o) => o.number), "others may buy them"); const late = await order("sa", [a(1)], x); ok(late.short?.can === 0, "the old order is checked again and says no", late); x.gone = z.gone = w.gone = true;
  line("the order site fails: 3 orders surely not made, 1 unclear", 6, 11, pieces(A), 2, Math.max(0, pieces(A) - 6)); }

// ---- 9. Taager cannot fill an order: the product closes, one message with the words for the customer, and it stays closed until a later count
await clean(); { await sql("delete from public.owner_channel_outbox where true"); await sql("select public.public_snapshot_refresh('sa')").catch(() => 0); truth.set(A, 80); truth.set(B, 80); truth.set(C, 80); await sync("sa", [A, B, C]); const o = await order("sa", [a(1)]); await send(o); await status(o, "cancelled", "out_of_stock"); await tick(); await tick();
  const m = await sql("select payload from public.owner_channel_outbox where kind = 'stock_unfilled'"); ok(m.length === 1 && m[0]!["payload"].order === o.number, "one message for the unfilled order", m); ok(await step("sa", A) === "closed", "its product is closed");
  await later(30); truth.set(A, 5); await sync("sa", [A, B, C]); ok(await step("sa", A) === "closed", "a later count that is nearly nothing keeps it closed"); await later(30); truth.set(A, 60); await sync("sa", [A, B, C]); ok(await step("sa", A) === "normal", "a later count with enough opens it", await left("sa", A)); }

// ---- 10. the rush alarm: one message, not one per order
await clean(); { await sql("delete from public.owner_channel_outbox where true"); truth.set(A, 300); await sync("sa", [A]); for (let i = 0; i < 4; i++) await order("sa", [a(1)]); await tick(); const quiet = (await sql("select count(*) as n from public.owner_channel_outbox where kind = 'stock_rush'"))[0]!["n"]; for (let i = 0; i < 40; i++) await order("sa", [a(1)]); await tick(); await tick();
  const m = await sql("select payload from public.owner_channel_outbox where kind = 'stock_rush'"), p = m[0]?.["payload"]?.products?.[0]; ok(quiet == 0 && m.length === 1 && p?.today === 44 && p?.left === 256 && p?.hours > 0, "one rush message", [quiet, m]); }

// ---- 11. others empty Taager between two counts (the real functions; the wide study is --risk)
for (const [perHour, gap] of [[2, 60], [20, 60], [60, 60], [60, 15]] as const) { await clean(); truth.set(A, 200); let asked = 0, no = 0, own = 0, sold = 0, others = 0;
  await sync("sa", [A]); let allowed = 200;
  for (let m = 0; m < 8 * 60; m += 5) { for (let k = 0; k < 2; k++) { asked++; const r = await order("sa", [a(1)]); if (r.short) no++; else { sold++; allowed--; if (allowed < 0) own++; await send(r); } }
    const t = perHour / 12 + (m % 5 ? 0 : 0); others += t; truth.set(A, Math.max(0, 200 - Math.floor(others))); await later(5); if ((m + 5) % gap === 0) { await tick(); await sync("sa", [A]); allowed = Math.min(200, truth.get(A)!) - sold; if (allowed < 0) allowed = 0; } }
  const really = Math.max(0, 200 - Math.floor(others)), over = Math.max(0, sold - Math.max(0, really)); ok(!own, "never above the last count less our orders", own); line(`others buy ${perHour} an hour, a count every ${gap} min, 8 hours, nothing of ours shipped yet`, `200, others took ${Math.min(200, Math.floor(others))}`, asked, sold, no, own, over); }

// ---- 11b. doubtful orders wait without a piece; sent on, they are counted then, forty at the same moment, and what no longer fits keeps waiting
await clean(); { takes = "shipped"; truth.set(A, 50); await sync("sa", [A]); let no = 0;
  const wait: Got[] = []; for (let i = 0; i < 40; i++) wait.push(await order("sa", [a(2)], undefined, "joke")); ok(wait.every((o) => o.number && o.action === "hold") && await left("sa", A) === 50, "forty waiting orders keep no piece from others", await left("sa", A));
  orders.length = 0; for (let i = 0; i < 20; i++) { const r = await order("sa", [a(1)]); if (r.short) no++; } ok(!no && await left("sa", A) === 30, "the others buy as if nobody waited", await left("sa", A));
  const ids = await sql("select id, order_ref from public.order_quality_queue where status = 'waiting'"), said = await Promise.all(ids.map((q) => sim.call<Row>("brain_order_queue_decide", { p_store: "sa", p_id: q["id"], p_decision: "released" }, OWNER)));
  const sent = said.filter((r) => r["status"] === "released").length, back = said.filter((r) => r["short"]).length, still = Number((await sql("select count(*) as n from public.order_quality_queue where status = 'waiting'"))[0]!["n"]), kept = Number((await sql("select sum(pieces) as n from public.stock_holds where released_at is null"))[0]!["n"]);
  ok(sent + back === 40 && still === back && kept === 20 + 2 * sent && kept <= 50 && sent >= 14, "all sent on at the same moment: never more than there is, the rest keeps waiting for the owner", { sent, back, still, kept });
  line("40 doubtful orders of 2 wait, 20 others buy, then all 40 are sent on at once", 50, 100, kept, back, Math.max(0, kept - 50)); }

// ---- 12. ordering and stock control go together: both switches pressed in the same moment, 60 times. Never open without stock control.
{ await sql("update public.stores set checkout_enabled = false where true"); let bad = 0, opened = 0, off = 0; const both = async () => (await sql("select s.checkout_enabled as open, r.enabled as stock from public.stores s join public.stock_rules r on r.store_code = s.code where s.code = 'sa'"))[0]!;
  for (let i = 0; i < 60; i++) { await sql("update public.stores set checkout_enabled = false where code = 'sa'"); await sql("update public.stock_rules set enabled = true where store_code = 'sa'"); const said: string[] = [], no = (e: unknown) => said.push(String(e));
    const one = () => sql("update public.stores set checkout_enabled = true where code = 'sa'").catch(no), two = () => sql("update public.stock_rules set enabled = false where store_code = 'sa'").catch(no); await Promise.all(i % 2 ? [one(), two()] : [two(), one()]);
    const now = await both(); if (now["open"] && !now["stock"]) bad++; if (now["open"]) opened++; else off++; if (said.length !== 1 || !/stock_control_off|ordering_open/.test(said[0]!)) bad++; }
  ok(!bad, "never open without stock control, and exactly one of the two is refused with the reason", { bad, opened, off }); console.log(`both switches in the same moment, 60 times: ${opened} times open with stock control, ${off} times closed, ${bad} times wrong`);
  await sql("update public.stores set checkout_enabled = false where true"); await sql("update public.stock_rules set enabled = true where store_code = 'sa'"); }

// ---- all as before once it is switched off
await sim.call("owner_stock_set", { p_store: "sa", p_key: "enabled", p_value: "false" }, OWNER); ok((await sql("select (select count(*) from public.stock_steps where store_code = 'sa') + (select count(*) from public.stock_counts where store_code = 'sa') as n"))[0]!["n"] == 0, "switched off: no step and no count is left");
for (const s of [A, B, C]) { truth.set(s, 500); await show("sa", s); } const END = Object.fromEntries((await sql("select sku, slug, hidden_reason from public.brain_listing_state_base('sa')")).map((r) => [r["sku"], r["hidden_reason"]])); ok(JSON.stringify(START) === JSON.stringify(END), "the store shows what it showed before", [START, END]);

console.table(table); console.log(`one order (two products), milliseconds, half / slowest 5%:  off ${off.half} / ${off.p95}   on ${on.half} / ${on.p95}`);
await sim.close();

// ---- the honest risk: other sellers. In memory, with the same rule as stock_left, because thousands of rushes are needed.
if (process.argv.includes("--risk")) {
  let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32); const poisson = (l: number) => { let n = 0; if (l > 50) return Math.max(0, Math.round(l + Math.sqrt(l) * Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(6.283 * rnd()))); for (let p = Math.exp(-l), q = rnd(); q > p; q *= rnd()) n++; return n; };
  /** 24 hours of a rush, then 24 hours in which what was sold is taken. ours/others = pieces an hour; others start at hour 4 when they were not seen before.
      real: "placed" = Taager keeps a piece the moment our order arrives; "shipped" = only a day later, and others may take it until then. set = our setting. */
  const day = (stock: number, ours: number, others: number, gap: number, factor: number, known: boolean, real: string, set: string, limit = 0) => { let t = stock, count = stock, at = 0, speed = known ? others * 24 : 0.5, sold = 0, over = 0, waiting = 0, before = 0, ourTaken = 0; const due: number[] = [];
    for (let m = 0; m < 48 * 60; m += 5) {
      if (m && m % gap === 0) { const now = Math.max(0, t), drop = Math.max(0, count - now - (set === "placed" ? ourTaken : 0)) * (1440 / gap); speed = Math.max(drop, speed / 2 ** (gap / 720), 0.5); count = now; at = m; ourTaken = 0; if (set === "placed") before = sold; }
      t -= Math.min(Math.max(0, t), poisson(known || m >= 240 ? others / 12 : 0));
      while (due.length && due[0]! <= m) { due.shift(); waiting--; if (t > 0) t--; else over++; }
      if (m < 1440) for (let k = poisson(ours / 12); k > 0; k--) { const held = sold - before; if ((limit ? (count > 0 ? limit - held : 0) : count - held - Math.round(speed * ((m - at) / 1440) * factor)) < 1) break; sold++; if (real === "placed") { ourTaken++; if (t > 0) t--; else over++; } else { waiting++; due.push(m + 1440); } } }
    return [sold, over] as const; };
  const many = (n: number, f: () => readonly [number, number]) => { let s = 0, o = 0; for (let i = 0; i < n; i++) { const r = f(); s += r[0]; o += r[1]; } return { "sold a day": +(s / n).toFixed(1), "cannot be filled": +(o / n).toFixed(1), "of 100 orders": +((100 * o) / Math.max(1, s)).toFixed(1) }; };
  for (const real of ["placed", "shipped"] as const) { const rows: Row[] = []; for (const [name, others] of [["usual: others 3 a day", 3 / 24], ["busy: others 40 a day", 40 / 24], ["others go viral too: 10 an hour", 10], ["others empty it: 60 an hour", 60]] as const) for (const gap of [1440, 240, 60, 15]) rows.push({ "300 pieces, we sell 10 an hour": name, "a count every (min)": gap, ...many(300, () => day(300, 10, others, gap, 2, others < 2, real, real)) });
    console.log(real === "placed" ? "IF Taager keeps a piece the moment our order arrives" : "IF Taager takes a piece only when it ships, a day later"); console.table(rows); }
  const f: Row[] = []; for (const factor of [0, 1, 2, 3, 4]) f.push({ "safety factor": factor, ...many(3000, () => day(60, 3, [0.1, 1, 4][Math.floor(rnd() * 3)]!, 720, factor, true, "placed", "placed")) }); console.log("choosing the safety factor: 60 pieces, two counts a day, others 2, 24 or 96 a day, their usual speed known"); console.table(f);
  // Iraq: what is behind an unseen count? The spread of the other four stores: a third nearly empty, a third middling, a third plenty.
  const q: Row[] = []; for (const limit of [1, 2, 3, 5, 8, 12]) for (const ours of [0.2, 10]) q.push({ "Iraq limit": limit, "our orders": ours < 1 ? "5 a day" : "a rush, 10 an hour", ...many(3000, () => { const u = rnd(), s = u < 0.09 ? 1 + Math.floor(rnd() * 9) : u < 0.25 ? 10 + Math.floor(rnd() * 10) : u < 0.65 ? 20 + Math.floor(rnd() * 80) : 200; return day(s, ours, 3 / 24, 1440, 0, true, "placed", "placed", limit); }) }); console.log("choosing the limit without counts, one sync a day"); console.table(q);
}
console.log(`${checks} checks, ${problems.length} problems`); for (const p of problems) console.log("  ✗ " + p); process.exit(problems.length ? 1 : 0);
