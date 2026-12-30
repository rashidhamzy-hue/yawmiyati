// The first real order in the UAE, rehearsed (docs/handoff/G1-RUN-SHEET-UAE.md): the three SQL files are read OUT OF that page, so the page and what was
// tried cannot differ. A throw-away practice copy as large as the real stores, the real order code, a pretend order site. No network, no real order.
//   bun scripts/g1-rehearsal.ts
import { openSim, type Row } from "./local-db/sim-db.ts";
import { submitOrder } from "../supabase/functions/_shared/order/submit.ts";
import { wooConnector } from "../supabase/functions/_shared/order/woo-order.ts";
import { requiredRegions } from "../supabase/functions/_shared/order/price-order.ts";

const DB = "g1_rehearsal", base = `postgres://postgres@127.0.0.1:${process.env.YAW_PGPORT ?? "54329"}/`, files = [...(await Bun.file("docs/handoff/G1-RUN-SHEET-UAE.md").text()).matchAll(/```sql\n([\s\S]*?)```/g)].map((m) => m[1]!);
let bad = 0; const ok = (yes: unknown, what: string, seen?: unknown) => { if (!yes) bad++; console.log(`${yes ? "ok     " : "PROBLEM"} ${what}${yes || seen === undefined ? "" : "  →  " + JSON.stringify(seen)}`); };
ok(files.length === 3, "the sheet holds three SQL files", files.length); const [prepare, open, close] = files as [string, string, string];
const sim = await openSim(DB, 4), { sql } = sim, one = async (q: string, v: unknown[] = []) => (await sql(q, v))[0]?.["v"];
await Bun.$`psql -q -v ON_ERROR_STOP=1 -d ${base + DB} -f scripts/local-db/load-real-size.sql`.quiet();
/** One file in one transaction, as Staging SQL applies a migration; the answer is the error, or null. */
const apply = async (q: string) => { const r = await Bun.$`psql -q -1 -v ON_ERROR_STOP=1 -d ${base + DB} -c ${q}`.quiet().nothrow(); return r.exitCode ? String(r.stderr) : null; };
const opened = () => one("select public.order_checkout_state('ae')->'checkout' as v"), kinds = () => sql("select t.offer_type, t.state from public.taager_offer_types_used('ae') u join public.taager_offer_trust t on (t.store_code, t.offer_type) = ('ae', u.offer_type) order by 1");
await sql("update public.taager_offer_trust set state = 'listed' where true"); // as on the real database on 30 December

// ---- the old steps, and each step left out, are refused and leave nothing behind
const before = await kinds(); ok(before.length >= 3 && before.every((k) => k["state"] === "listed"), "the UAE uses several kinds of offer, all only listed", before);
let e = await apply("update public.stock_rules set enabled = true where store_code = 'ae'; update public.stores set checkout_enabled = true where code = 'ae'");
ok(e?.includes("taager_offers_not_confirmed"), "the sheet as it was: refused by the offer guard", e);
ok((await one("select enabled as v from public.stock_rules where store_code = 'ae'")) === false, "a refused file leaves nothing behind");
await sql("delete from public.woo_connections where store_code = 'ae'"); await sql("delete from public.woo_site_checks where store_code = 'ae'");
ok((e = await apply(open))?.includes("not connected"), "file 2 without an order site: refused", e);
await sql("insert into public.woo_connections(store_code, site_url, key_permissions) values ('ae', 'https://ops.example', 'read_write')");
ok((e = await apply(open))?.includes("not listening"), "file 2 while Taager is not listening: refused", e);
await sql("insert into public.woo_site_checks(store_code, ok, hooks) values ('ae', true, '{\"ok\": true}')");
ok((e = await apply(open))?.includes("stock_control_off"), "file 2 without file 1: refused by the stock guard", e);
ok((await kinds()).every((k) => k["state"] === "listed"), "and the offers are not watched either");

// ---- the day before
ok((e = await apply(prepare)) === null, "file 1 is accepted", e); ok((await one("select count(*)::integer as v from public.stock_counts where store_code = 'ae'")) > 50, "the pieces are counted"); ok((await opened()) === false, "and the store is still closed");
await sql("update public.taager_catalog set synced_at = synced_at - interval '30 hours' where market = 'ae'"); await sql("update public.taager_catalog set synced_at = synced_at - interval '60 hours' where market = 'ae'");
ok((e = await apply(open))?.includes("sync is late"), "file 2 with an old sync: refused", e); await sql("update public.taager_catalog set synced_at = synced_at + interval '90 hours' where market = 'ae'");

// ---- the day
ok((e = await apply(open)) === null, "file 2 is accepted", e); ok((await opened()) === true, "the UAE takes orders");
ok((await kinds()).every((k) => k["state"] === "watching"), "every kind of offer in use is watched", await kinds());
ok((await one("select count(*)::integer as v from public.stores where checkout_enabled")) === 1, "no other store is open");
// The basket: two pieces of a product with a two-piece price, and another product; neither low, no pair; small like the real one (AED 167).
const pick = (await sql(`select b.listing_id::text as id, b.sku, (r->'quantity_offers') @> '[{"quantity":2}]' as two from public.brain_listings b join jsonb_array_elements(public.order_basket('ae', array(select x.listing_id from public.brain_listings x where x.store_code = 'ae'))->'catalog') r on r->>'listing_id' = b.listing_id::text
  where b.store_code = 'ae' and b.paused is null and r->>'sale_price_minor' is null and not exists (select 1 from public.stock_steps s where (s.store_code, s.sku) = ('ae', b.sku)) order by b.price_minor, b.sku limit 40`));
const first = pick.find((p) => p["two"])!, second = pick.find((p) => p["sku"] !== first["sku"] && !p["two"]) ?? pick.find((p) => p["sku"] !== first["sku"])!;
const made: Row[] = [], site = (async (u: URL, i?: RequestInit) => { if (String(u).includes("/wc-ym/")) return Response.json({ code: "rest_no_route" }, { status: 404 }); if (i?.method !== "POST") return Response.json([]); made.push(JSON.parse(String(i.body))); return Response.json({ id: 900 + made.length }); }) as unknown as typeof fetch;
const order = { market: "ae" as const, event_id: crypto.randomUUID(), lines: [{ kind: "item", listing_id: first["id"], quantity: 2 }, { kind: "item", listing_id: second["id"], quantity: 1 }], expected_total_minor: -1, destination: requiredRegions("ae")[0], form: { name: "سارة أحمد", phone: "0529315608", city: "المدينة", address: "حي النخيل شارع 12" } };
const send = (o: typeof order) => submitOrder(o, { rpc: sim.call, connector: wooConnector(() => ({ url: "https://ops.example", key: "k", secret: "s" }), site), hashKey: "x".repeat(40), caller: "10.0.0.1|x", address: "10.0.0.1" });
order.expected_total_minor = ((await send(order)).body["quote"] as Row)["total_minor"]; const answer = (await send(order)).body, again = (await send(order)).body, number = String(answer["order_number"]);
ok(answer["status"] === "ok" && again["order_number"] === number, "the test order is taken, and a second press is the same order", [answer, again]);
const row = (await sql("select status, gate_action, gate_reasons, connector_order_id is not null as at_site, total_minor::integer as total from public.store_orders where store_code = 'ae' and order_number = $1", [number]))[0]!;
ok(row["status"] === "sent" && row["gate_action"] === "allow" && row["at_site"] && row["total"] === order.expected_total_minor, "stage 2: sent, allowed, at the order site, same total", row);
ok(made.length === 1 && made[0]!["line_items"].length === 2 && made[0]!["status"] === "processing", "one order at the order site, two products, processing", made.map((m) => [m["status"], m["line_items"].length]));
const holds = await sql("select sku, pieces from public.stock_holds where store_code = 'ae' and order_number = $1 order by pieces", [number]); ok(holds.map((h) => h["pieces"]).join() === "1,2", "stock control holds 2 and 1 pieces", holds);
const charge = (await sql("select types, expected_minor::integer as expected from public.taager_order_charges where order_number = $1", [number]))[0]; ok(charge?.["types"]?.includes("quantity") && !charge["types"].includes("second_product") && charge["expected"] > 0, "the charge to compare is written down, for the quantity price", charge);

// ---- off again
ok((e = await apply("update public.stock_rules set enabled = false where store_code = 'ae'"))?.includes("ordering_open"), "stock control cannot be switched off while the store is open", e);
ok((e = await apply(close)) === null, "file 3 is accepted", e); ok((await opened()) === false, "the UAE is closed again"); ok((await one("select count(*)::integer as v from public.stores where checkout_enabled")) === 0, "no store is open");
const late = (await send({ ...order, event_id: crypto.randomUUID() })).body; ok(late["status"] !== "ok" && made.length === 1, "an order after that is not taken", late);

// ---- section 6: what Taager charged
const trust = () => one("select state as v from public.taager_offer_trust where (store_code, offer_type) = ('ae', 'quantity')");
await sql("select public.taager_order_charged('ae', $1, $2)", [number, charge!["expected"]]); ok((await trust()) === "watching", "one right order alone leaves quantity prices watched", await trust());
await sql("select public.taager_offer_tested('ae', 'quantity', 10000, 10000, 'G1')"); ok((await trust()) === "confirmed", "the two sprays charged as listed: confirmed");
await sql("select public.taager_offer_tested('ae', 'quantity', 10000, 10900, 'G1')"); ok((await trust()) === "off", "charged otherwise: off at once");
console.log(bad ? `${bad} PROBLEMS` : "the run sheet works as written"); await sim.close(); process.exit(bad ? 1 : 0);
