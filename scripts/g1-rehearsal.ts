// The first real order in the UAE and in Saudi Arabia, rehearsed (docs/handoff/G1-RUN-SHEET-UAE.md and -SA.md): the three SQL files are read OUT OF those
// pages, so a page and what was tried cannot differ. A throw-away practice copy as large as the real stores, the real order code, a pretend order site:
// two pieces at the quantity price, a pair, the four stock readings, one return. No network, no real order.
//   bun scripts/g1-rehearsal.ts          both countries, at the same time
//   bun scripts/g1-rehearsal.ts ae|sa    one of them
import { eachOf, gateGreen } from "./local-db/gate-green.ts";
import { openSim, type Row } from "./local-db/sim-db.ts";
import { submitOrder } from "../supabase/functions/_shared/order/submit.ts";
import { wooConnector } from "../supabase/functions/_shared/order/woo-order.ts";
import { requiredRegions } from "../supabase/functions/_shared/order/price-order.ts";

const S = process.argv[2] as "ae" | "sa" | undefined;
if (!S) { const runs = await Promise.all((["ae", "sa"] as const).map(async (c) => { const p = Bun.spawn(["bun", import.meta.path, c], { stdout: "pipe", stderr: "inherit" }); const said = await new Response(p.stdout).text(); return { c, said, code: await p.exited }; }));
  for (const r of runs) console.log(`===== ${r.c}\n${r.said}`); process.exit(runs.some((r) => r.code) ? 1 : 0); }
const PHONE = { ae: "0529315608", sa: "0521345678" }[S], SHEET = { ae: "docs/handoff/G1-RUN-SHEET-UAE.md", sa: "docs/handoff/G1-RUN-SHEET-SA.md" }[S];
const DB = "g1_rehearsal_" + S, base = `postgres://postgres@127.0.0.1:${process.env.YAW_PGPORT ?? "54329"}/`, files = [...(await Bun.file(SHEET).text()).matchAll(/```sql\n([\s\S]*?)```/g)].map((m) => m[1]!);
let bad = 0; const ok = (yes: unknown, what: string, seen?: unknown) => { if (!yes) bad++; console.log(`${yes ? "ok     " : "PROBLEM"} ${what}${yes || seen === undefined ? "" : "  →  " + JSON.stringify(seen)}`); };
ok(files.length === 3, "the sheet holds three SQL files", files.length); const [prepare, open, close] = files as [string, string, string];
const sim = await openSim(DB, 4, true), { sql } = sim, one = async (q: string, v: unknown[] = []) => (await sql(q, v))[0]?.["v"];
await Bun.$`psql -q -v ON_ERROR_STOP=1 -d ${base + DB} -f scripts/local-db/load-real-size.sql`.quiet();
/** One file in one transaction, as Staging SQL applies a migration; the answer is the error, or null. */
const apply = async (q: string) => { const r = await Bun.$`psql -q -1 -v ON_ERROR_STOP=1 -d ${base + DB} -c ${q}`.quiet().nothrow(); return r.exitCode ? String(r.stderr) : null; };
const opened = () => one(`select public.order_checkout_state('${S}')->'checkout' as v`), kinds = () => sql(`select t.offer_type, t.state from public.taager_offer_types_used('${S}') u join public.taager_offer_trust t on (t.store_code, t.offer_type) = ('${S}', u.offer_type) order by 1`);
await sql("update public.taager_offer_trust set state = 'listed' where true"); // as on the real database on 30 December

await sql("update public.stock_rules set enabled = false where true"); // the rehearsal starts before file 1
// ---- the old steps, and each step left out, are refused and leave nothing behind
const before = await kinds(); ok(before.length >= 3 && before.every((k) => k["state"] === "listed"), "the store uses several kinds of offer, all only listed", before);
let e = await apply(`update public.stock_rules set enabled = true where store_code = '${S}'; update public.stores set checkout_enabled = true where code = '${S}'`);
ok(e?.includes("taager_offers_not_confirmed"), "the sheet as it was: refused by the offer guard", e);
ok((await one(`select enabled as v from public.stock_rules where store_code = '${S}'`)) === false, "a refused file leaves nothing behind");
await sql(`delete from public.woo_connections where store_code = '${S}'`); await sql(`delete from public.woo_site_checks where store_code = '${S}'`);
await sql(`insert into public.woo_connections(store_code, site_url, key_permissions) values ('${S}', 'https://ops.example', 'read_write')`);
// Everything else of the gate as a store in order leaves it, but not the three things this sheet is about.
const green = gateGreen(S); for (const k of ["taager_file", "night", "prices_offers", "order_site", "backup", "telegram", "order_protection", "daily_cap", "problems"]) if (k !== "taager_file") await eachOf(sql, green[k]!); else await sql(`insert into public.taager_sync_batches(market, country, source, completed_at, verdict) values ('${S}', 'X', 'taager-browser', now(), 'passed')`);
ok((e = await apply(open))?.includes("stock_control_off"), "file 2 without file 1: refused by the stock guard", e);
ok((await kinds()).every((k) => k["state"] === "listed"), "and the offers are not watched either");

// ---- the day before
ok((e = await apply(prepare)) === null, "file 1 is accepted", e); ok((await one(`select count(*)::integer as v from public.stock_counts where store_code = '${S}'`)) > 50, "the pieces are counted"); ok((await opened()) === false, "and the store is still closed");
await sql(`update public.taager_catalog set synced_at = synced_at - interval '30 hours' where market = '${S}'`); await sql(`update public.taager_catalog set synced_at = synced_at - interval '60 hours' where market = '${S}'`);
ok((e = await apply(open))?.includes("taager_file"), "file 2 with an old sync: refused", e); await sql(`update public.taager_catalog set synced_at = synced_at + interval '90 hours' where market = '${S}'`);

for (const [q, back, what] of [[`update public.woo_site_checks set hooks = '{"ok": false}' where store_code = '${S}'`, green["order_site"], "while Taager is not listening"], [`update public.store_day_caps set per_day = null where store_code = '${S}'`, green["daily_cap"], "without a cap of orders a day"], ["update public.backup_runs set at = now() - interval '3 days' where true", green["backup"], "with an old database copy"]] as [string, string, string][]) {
  await sql(q); e = await apply(open); ok(e?.includes("launch_gate: "), `file 2 ${what}: refused`, e); await eachOf(sql, back); }
ok((await one(`select public.launch_gate('${S}')->>'ready' as v`)) === "false", "for customers the gate stays shut until a test order is delivered");

// ---- the day
ok((e = await apply(open)) === null, "file 2 is accepted", e); ok((await opened()) === true, "the store takes orders");
ok((await kinds()).every((k) => k["state"] === "watching"), "every kind of offer in use is watched", await kinds());
ok((await one("select count(*)::integer as v from public.stores where checkout_enabled")) === 1, "no other store is open"); ok((await one("select count(*)::integer as v from public.launch_windows where closed_at is null and ends_at <= now() + interval '2 hours'")) === 1, "and it closes by itself after two hours at most");
// The basket: a pair, and two pieces of another product with a two-piece price; none of the three low.
const free = `not exists (select 1 from public.stock_steps s join public.brain_listings y on (y.store_code, y.sku) = (s.store_code, s.sku) where s.store_code = '${S}' and y.listing_id = any(%))`;
const pairs = await sql(`select o.id::text as id, o.items->0->>'listing_id' as m, o.items->1->>'listing_id' as s from public.store_offers o where o.store_code = $1 and o.kind = 'bundle' and o.status = 'approved' and o.meta->>'theme' = 'pair'
  and ${free.replace("%", "array(select (i->>'listing_id')::uuid from jsonb_array_elements(o.items) i)")} order by o.price_minor limit 20`, [S]);
const live = async (l: string[], b: string[]) => (await one("select public.order_basket($1, $2::uuid[], $3::uuid[]) as v", [S, `{${l}}`, `{${b}}`])) as Row;
let pair: Row | undefined; for (const p of pairs) if (((await live([], [p["id"]]))["offers"]["bundles"] as Row[]).some((b) => b["id"] === p["id"])) { pair = p; break; }
ok(pair, "the store has a pair to order", pairs.length);
const ids = (await sql(`select b.listing_id::text as id from public.brain_listings b where b.store_code = '${S}' and b.paused is null and b.listing_id <> all($1::uuid[]) and ${free.replace("%", "array[b.listing_id]")}
  and exists (select 1 from public.store_offers o where o.listing_id = b.listing_id and o.kind = 'quantity' and o.status = 'approved' and o.quantity = 2) order by b.price_minor, b.sku limit 20`, [`{${pair!["m"]},${pair!["s"]}}`])).map((r) => r["id"] as string);
const shown = (await live(ids, []))["catalog"] as Row[], first = ids.map((id) => shown.find((r) => r["listing_id"] === id)).filter((r) => r && r["sale_price_minor"] == null && (r["quantity_offers"] as Row[] | null)?.some((q) => q["quantity"] === 2)).map((r) => ({ id: r!["listing_id"] as string }))[0]!;
ok(first, "the store has a two-piece price to order", ids.length);
const SKUS = await sql(`select array_agg(sku order by listing_id = $1::uuid desc, listing_id = $2::uuid desc) as v from public.brain_listings where store_code = '${S}' and listing_id in ($1::uuid, $2::uuid, $3::uuid)`, [first["id"], pair!["m"], pair!["s"]]).then((r) => r[0]!["v"] as string[]);
/** Taager's own number of the three products, as the owner reads it on their pages; what our own orders still hold of it; what the store may still sell. */
const reading = async () => Object.fromEntries((await sql(`select l.sku, l.counted as pieces, l.held, l.pieces_left from public.stock_left('${S}', $1::text[]) l`, [`{${SKUS}}`])).map((r) => [r["sku"], [r["pieces"], r["held"], r["pieces_left"]]]));
const r1 = await reading();
const made: Row[] = [], site = (async (u: URL, i?: RequestInit) => { if (String(u).includes("/wc-ym/")) return Response.json({ code: "rest_no_route" }, { status: 404 }); if (i?.method !== "POST") return Response.json([]); made.push(JSON.parse(String(i.body))); return Response.json({ id: 900 + made.length }); }) as unknown as typeof fetch;
const order = { market: S, event_id: crypto.randomUUID(), lines: [{ kind: "item", listing_id: first["id"], quantity: 2 }, { kind: "bundle", bundle_id: pair!["id"], quantity: 1 }], expected_total_minor: -1, destination: requiredRegions(S)[0], form: { name: "سارة أحمد", phone: PHONE, city: "المدينة", address: "حي النخيل شارع 12" } };
const send = (o: typeof order) => submitOrder(o, { rpc: sim.call, connector: wooConnector(() => ({ url: "https://ops.example", key: "k", secret: "s" }), site), hashKey: "x".repeat(40), caller: "10.0.0.1|x", address: "10.0.0.1" });
order.expected_total_minor = ((await send(order)).body["quote"] as Row)["total_minor"]; const answer = (await send(order)).body, again = (await send(order)).body, number = String(answer["order_number"]);
ok(answer["status"] === "ok" && again["order_number"] === number, "the test order is taken, and a second press is the same order", [answer, again]);
const row = (await sql(`select status, gate_action, gate_reasons, connector_order_id is not null as at_site, total_minor::integer as total from public.store_orders where store_code = '${S}' and order_number = $1`, [number]))[0]!;
ok(row["status"] === "sent" && row["gate_action"] === "allow" && row["at_site"] && row["total"] === order.expected_total_minor, "stage 2: sent, allowed, at the order site, same total", row);
ok(made.length === 1 && made[0]!["line_items"].length === 3 && made[0]!["status"] === "processing", "one order at the order site, three products, processing", made.map((m) => [m["status"], m["line_items"].length]));
const holds = await sql(`select sku, pieces from public.stock_holds where store_code = '${S}' and order_number = $1 order by pieces`, [number]); ok(holds.map((h) => h["pieces"]).join() === "1,1,2", "stock control holds 2, 1 and 1 pieces", holds);
const charge = (await sql("select types, expected_minor::integer as expected from public.taager_order_charges where order_number = $1", [number]))[0]; ok(charge?.["types"]?.join() === "quantity,second_product" && charge["expected"] > 0, "the charge to compare is written down, for the quantity price and the pair", charge);

// ---- off again
ok((e = await apply(`update public.stock_rules set enabled = false where store_code = '${S}'`))?.includes("ordering_open"), "stock control cannot be switched off while the store is open", e);
ok((e = await apply(close)) === null, "file 3 is accepted", e); ok((await opened()) === false, "the store is closed again"); ok((await one("select count(*)::integer as v from public.stores where checkout_enabled")) === 0, "no store is open");
const late = (await send({ ...order, event_id: crypto.randomUUID() })).body; ok(late["status"] !== "ok" && made.length === 1, "an order after that is not taken", late);

// ---- section 5: the four readings. Taager takes the pieces when it ships (the careful setting), and nothing is counted twice or forgotten.
const wooId = await one(`select connector_order_id::integer as v from public.store_orders where store_code = '${S}' and order_number = $1`, [number]) as number, want = Object.fromEntries(holds.map((h) => [h["sku"], h["pieces"]]));
const track = (status: string) => sql(`insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at, confirmed_at, shipped_at, phone_hash)
  select store_code, connector_order_id, order_number, $2, created_at, now(), now(), case when $2 <> 'confirmed' then clock_timestamp() end, phone_hash from public.store_orders where store_code = '${S}' and order_number = $1
  on conflict (store_code, woo_order_id) do update set status = excluded.status, modified_at = now(), shipped_at = coalesce(order_tracking.shipped_at, excluded.shipped_at)`, [number, status]);
const fell = (r: Record<string, number[]>) => SKUS.map((s) => r[s]![1]! - r1[s]![1]!).join(), asked = SKUS.map((s) => want[s]).join();
const r2 = await reading(); ok(fell(r2) === asked && SKUS.every((s) => r2[s]![0] === r1[s]![0]), "reading 2: Taager's number is the same, and exactly this order is subtracted from it", [r1, r2]);
await track("confirmed"); await sql(`select public.stock_follow('${S}')`); const r3 = await reading(); ok(fell(r3) === asked, "reading 3, after the call: the same", r3);
await track("shipped"); await sql(`select public.stock_follow('${S}')`); ok(fell(await reading()) === asked, "shipped, not yet counted again: still subtracted");
for (const s of SKUS) await sql(`update public.stock_counts set pieces = pieces - $2, likely = likely - $2, read_at = clock_timestamp() + interval '1 hour' where store_code = '${S}' and sku = $1`, [s, want[s]]);
const r4 = await reading(); ok(SKUS.every((s) => r4[s]![1] === r1[s]![1] && r4[s]![2] === r1[s]![0]! - want[s]), "reading 4, shipped and counted again by Taager: subtracted once, not twice", [r1, r4]);

// ---- section 6: what Taager charged
for (const kind of ["quantity", "second_product"]) { const trust = () => one(`select state as v from public.taager_offer_trust where (store_code, offer_type) = ('${S}', $1)`, [kind]);
  ok((await trust()) === "watching", `${kind}: watched until compared`); await sql(`select public.taager_offer_tested('${S}', $1, 10000, 10000, 'G1')`, [kind]); ok((await trust()) === "confirmed", `${kind}: charged as listed: confirmed`);
  await sql(`select public.taager_offer_tested('${S}', $1, 10000, 10900, 'G1')`, [kind]); ok((await trust()) === "off", `${kind}: charged otherwise: off at once`); }

// ---- section 7: one product goes back
const owner = await sim.owner(S), caseId = await one(`select public.support_open(now(), '${S}', 'return', 'customer', $1, true, null)::integer as v`, [number]) as number, no = await one("select number as v from public.support_cases where id = $1", [caseId]) as string;
const step = (p_step: string, p_amount: number | null = null) => sim.call<Row>("owner_case_step", { p_case: no, p_step, p_amount }, owner), back = made[0]!["line_items"].find((l: Row) => l["sku"] === SKUS[0])!, amount = Number(back["total"]);
ok((await step("taager"))["done"] && (await step("agreed"))["done"], "the return is asked at Taager, and agreed");
ok(!(await step("paid_amount", amount))["done"], "before the parcel was delivered no money can go back"); await track("delivered");
ok(!(await step("paid_amount", order.expected_total_minor))["done"], "more than was paid cannot be written"); ok((await step("paid_amount", amount))["done"], "the money for the two pieces is with the customer", amount);
const closed = (await sql("select state, outcome, refund_minor::integer as back from public.support_cases where id = $1", [caseId]))[0]!; ok(closed["state"] === "closed" && closed["outcome"] === "refunded" && closed["back"] === Math.round(amount * 100), "the case is closed with exactly that amount", closed);
ok(wooId > 0 && (await one(`select count(*)::integer as v from public.order_copies where store_code = '${S}'`)) === 0, "nothing personal of the order is left in the database");
console.log(bad ? `${bad} PROBLEMS` : "the run sheet works as written"); await sim.close(); process.exit(bad ? 1 : 0);
