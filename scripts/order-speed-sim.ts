// The proof that an order is fast AND charged as before (docs/handoff/ORDER-SPEED.md): the real order code and the real database functions on a
// throw-away practice copy as large as the real stores (scripts/local-db/load-real-size.sql), with a pretend order site. No network, no real order.
//   bun scripts/order-speed-sim.ts --speed          the speed limits below, with nothing else running beside it (about a minute)
//   bun scripts/order-speed-sim.ts --same           the same answers: a sample of products and sets, stock control off and on, every offer switch
//   bun scripts/order-speed-sim.ts --same --all     the same for every product and every set of the five stores (some minutes)
// Without --speed or --same: both, one after the other.
// "As before" = order_catalog and public_store_offers_live, which still work out the whole store.
import { openSim, STORES, type Row } from "./local-db/sim-db.ts";
import { submitOrder, type SubmitDeps } from "../supabase/functions/_shared/order/submit.ts";
import { wooConnector } from "../supabase/functions/_shared/order/woo-order.ts";
import { requiredRegions } from "../supabase/functions/_shared/order/price-order.ts";
import type { Market } from "../supabase/functions/_shared/brain/markets.ts";

/** Milliseconds, whole order from the form to the order site and back. The order function gives every single question 10,000. */
const LIMIT = { one: 1000, fifty: 3000 };
const has = (x: string) => process.argv.includes(x), ALL = has("--all"), SAME = has("--same") || !has("--speed"), SPEED = has("--speed") || !has("--same"), base = `postgres://postgres@127.0.0.1:${process.env.YAW_PGPORT ?? "54329"}/`, DB = "order_speed_sim" + (SAME ? "_same" : "") + (SPEED ? "_speed" : "");
const problems: string[] = []; let checks = 0;
const ok = (yes: unknown, what: string, seen?: unknown) => { checks++; if (!yes) problems.push(what + (seen === undefined ? "" : "  →  " + JSON.stringify(seen).slice(0, 400))); };
const began = performance.now(), sim = await openSim(DB, 10), { sql } = sim, ms = (n: number) => Math.round(n) + " ms";
// The real database's own settings (30 Dec 2026): little memory per question, no just-in-time compiling.
await sql(`alter database ${DB} set work_mem = '2184kB'`); await sql(`alter database ${DB} set random_page_cost = 1.1`);
await Bun.$`psql -q -v ON_ERROR_STOP=1 -d ${base + DB} -f scripts/local-db/load-real-size.sql`.quiet();
// Hard cases: more daily offers than a day may show, and the 60 thinnest products of Saudi Arabia sold out, so the thinnest one shown is far down the list.
await sql(`insert into public.store_daily_offers(store_code, offer_day, kind, listing_id, price_minor, position, status, decided_at, decided_via, meta)
  select 'sa', public.store_day('sa'), 'markdown', b.listing_id, round(b.price_minor * 0.88)::bigint, 0, 'approved', now(), 'rules', '{"taager_sale":true}' from public.brain_listings b join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku)
   where b.store_code = 'sa' and t.sale is not null and not exists (select 1 from public.store_daily_offers d where d.store_code = 'sa' and d.listing_id = b.listing_id) order by b.sku limit 14`);
await sql(`update public.taager_catalog t set detail = jsonb_set(t.detail, '{variant,merchantInfo,orderable}', 'false') from public.brain_listings b
   where (b.store_code, b.sku) = ('sa', t.sku) and t.market = 'sa' and b.listing_id = any((public.order_thin_first('sa'))[1:60])`);
await sql("analyze");
console.log(`practice copy ready after ${ms(performance.now() - began)}`);

// ---- 1. the same answer as the whole store's, one basket at a time
await sql(`create function public.proof_expected(p_store text) returns jsonb language sql stable set search_path = '' as $f$
  select jsonb_build_object('offers', public.public_store_offers_live(p_store) - 'low', 'rows', (select coalesce(jsonb_object_agg(r->>'listing_id', r), '{}') from jsonb_array_elements(
    public.order_catalog(p_store, array(select b.listing_id from public.brain_listings b where b.store_code = p_store))) r)) $f$`);
await sql(`create function public.proof_same(p_store text, p_expected jsonb, p_items uuid[], p_sets uuid[]) returns text language plpgsql set search_path = '' as $f$
  declare g jsonb := public.order_basket(p_store, p_items, p_sets); v_sets jsonb; v_ids uuid[]; v_rows jsonb;
  begin
    v_sets := coalesce((select jsonb_agg(b) from jsonb_array_elements(p_expected->'offers'->'bundles') b where (b->>'id')::uuid = any(p_sets)), '[]');
    v_ids := p_items || array(select (i->>'listing_id')::uuid from jsonb_array_elements(v_sets) b, jsonb_array_elements(b->'items') i);
    v_rows := (select coalesce(jsonb_object_agg(k, p_expected->'rows'->(k::text)), '{}') from (select distinct unnest(v_ids) k) x where p_expected->'rows' ? (k::text));
    if nullif(g->'offers', 'null') is distinct from nullif(p_expected->'offers', 'null') || jsonb_build_object('bundles', v_sets) then return 'offers of ' || p_items::text || p_sets::text || ': ' || (g->'offers')::text; end if;
    if (select coalesce(jsonb_object_agg(r->>'listing_id', r), '{}') from jsonb_array_elements(g->'catalog') r) <> v_rows or jsonb_array_length(g->'catalog') <> (select count(*) from jsonb_object_keys(v_rows))
      then return 'prices of ' || p_items::text || p_sets::text || ': ' || (g->'catalog')::text || ' instead of ' || v_rows::text; end if;
    if coalesce(current_setting('yawmiyati.order_store', true), '') <> '' then return 'the scope is still set'; end if;
    return null;
  end $f$`);
type Job = { store: string; expected: string; items: string[]; sets: string[] };
const seen: Row = {};
async function same(name: string, every: boolean, stores: readonly string[] = STORES) {
  const t = performance.now(), jobs: Job[] = [];
  await Promise.all(stores.map(async (store) => {
    const expected = (await sql("select public.proof_expected($1)::text as v", [store]))[0]!["v"] as string, e = JSON.parse(expected), rows = Object.values(e.rows ?? {}) as Row[];
    const all = (await sql("select listing_id::text as id from public.brain_listings where store_code = $1 order by sku", [store])).map((r) => r["id"] as string);
    const day = new Set(rows.filter((r) => r["sale_price_minor"]).map((r) => r["listing_id"])), packs = new Set(rows.filter((r) => r["quantity_offers"].some((q: Row) => q["sku"])).map((r) => r["listing_id"]));
    const sets = (await sql("select id::text as id from public.store_offers where store_code = $1 and kind = 'bundle'", [store])).map((r) => r["id"] as string);
    const took = all.filter((id, i) => every || i % (store === "sa" ? 40 : 12) === 0 || day.has(id) || (packs.has(id) && i % 4 === 0));
    for (const id of took) jobs.push({ store, expected, items: [id], sets: [] });
    for (const id of every ? sets : sets.slice(0, 12)) jobs.push({ store, expected, items: [], sets: [id] });
    const days = [...day] as string[];
    for (let i = 0; i < (every ? 60 : 6); i++) jobs.push({ store, expected, items: [0, 1, 2, 3].map((k) => all[(i * 37 + k * 101) % all.length]!).concat(days.length ? [days[i % days.length]!] : []), sets: i % 2 ? [sets[i % sets.length]!] : [] });
    const n = (seen[name] ??= { products: 0, "with a quantity price": 0, "with a pack": 0, "daily offers": 0, "pairs on sale": 0, "free delivery": 0 });
    n["products"] += rows.length; n["with a quantity price"] += rows.filter((r) => r["quantity_offers"].length).length; n["with a pack"] += packs.size; n["daily offers"] += day.size; n["pairs on sale"] += e.offers?.bundles.length ?? 0; n["free delivery"] += e.offers?.free_delivery ? 1 : 0;
  }));
  const count = jobs.length;
  await Promise.all(Array.from({ length: 4 }, async () => { for (let j = jobs.pop(); j; j = jobs.pop()) {
    const r = await sql("select public.proof_same($1, $2::text::jsonb, (select coalesce(array_agg(x::uuid), '{}') from jsonb_array_elements_text($3::text::jsonb) x), (select coalesce(array_agg(x::uuid), '{}') from jsonb_array_elements_text($4::text::jsonb) x)) as v", [j.store, j.expected, JSON.stringify(j.items), JSON.stringify(j.sets)]);
    ok(r[0]!["v"] === null, `${name}, ${j.store}`, r[0]!["v"]); } }));
  seen[name].baskets = count; console.log(`${name}: ${count} baskets compared in ${ms(performance.now() - t)}`);
}
if (SAME) { await Bun.$`psql -q -v ON_ERROR_STOP=1 -d ${base + DB} -f docs/order-basket-test.sql`.quiet(); checks++; console.log("docs/order-basket-test.sql passed on this copy"); }
if (SAME) await same("stock control off", ALL);
await sql("update public.stock_rules set enabled = true where true");
for (const s of STORES) { await sql("select public.stock_counts_refresh($1)", [s]); await sql("select public.stock_steps_refresh($1)", [s]); }
// Closed ones too, a pack and a daily offer among the low ones.
await sql("insert into public.stock_steps(store_code, sku, step, per_order, count_at) select b.store_code, b.sku, case when row_number() over (order by b.sku) % 2 = 0 then 'closed' else 'low' end, 1, now() from public.brain_listings b where substring(b.sku from 'R(\\d+)$')::integer % 25 in (0, 7) and substring(b.sku from 'R(\\d+)$')::integer % 3 = 0 on conflict do nothing");
if (SAME) await same("stock control on", ALL);

// ---- 2. every switch that changes an offer, on a sample (without --all in the three small stores: the old answer for a large store takes many seconds)
const undo = async (name: string, on: string, off: string, stores?: readonly string[]) => { for (const q of on.split(";")) await sql(q); await same(name, false, stores ?? (ALL ? STORES : ["ae", "om", "iq"])); for (const q of off.split(";")) await sql(q); };
if (SAME) {
  await undo("quantity prices not trusted", "update public.taager_offer_trust set state = 'off' where offer_type = 'quantity'", "update public.taager_offer_trust set state = 'listed' where true");
  await undo("sales and pairs not trusted", "update public.taager_offer_trust set state = 'off' where offer_type in ('sale', 'second_product')", "update public.taager_offer_trust set state = 'listed' where true");
  await undo("a late sync", "update public.taager_catalog set synced_at = synced_at - interval '50 hours' where true", "update public.taager_catalog set synced_at = synced_at + interval '50 hours' where true");
  await undo("smart pricing on", "insert into public.store_smart_pricing(store_code) select code from public.stores on conflict do nothing;update public.store_smart_pricing set enabled = true where true", "update public.store_smart_pricing set enabled = false where true");
  await undo("delivery inside the prices", "update public.store_commerce_facts set delivery_in_prices = true where true", "update public.store_commerce_facts set delivery_in_prices = false where true");
  await undo("stores not shown", "update public.stores set catalog_release_enabled = false where true", "update public.stores set catalog_release_enabled = true where true");
}

if (SPEED) {
// ---- 3. how long an order takes: the real order code, with the stores open as they will be
// "watching" stops an offer after five orders until Taager's charges are compared: right in the first days, but no rush.
await sql("update public.taager_offer_trust set state = 'confirmed' where true"); await sql("update public.stores set checkout_enabled = true where true");
await sql("update public.stock_counts set pieces = 100000, likely = 100000 where true"); await sql("delete from public.stock_steps where true");
await sql("update public.order_safety_rules set value = high where true");
type Order = { id: string; lines: Row[]; phone: string; at: string; total: number; answer?: Row; ms?: number };
let made: { id: number; event: string; number: string; market: string }[] = [], losing = 0;
const meta = (o: Row, k: string) => o["meta_data"].find((x: Row) => x["key"] === k)?.["value"];
const site = (m: string) => (async (u: URL, i?: RequestInit) => { await Bun.sleep(300); // a WooCommerce site answers in some tenths of a second
  if (String(u).includes("/wc-ym/")) { const n = new URL(u).searchParams.get("number"), x = made.find((y) => y.market === m && y.number === n); return Response.json({ id: x?.id ?? null, event: x?.event ?? null, count: x ? 1 : 0 }); } // as tools/connector/yawmiyati-orders.php
  if (i?.method !== "POST") return Response.json(made.filter((x) => x.market === m).map((x) => ({ id: x.id, meta_data: [{ key: "ym_event_id", value: x.event }, { key: "ym_order_number", value: x.number }] })).slice(-100));
  const o = JSON.parse(String(i.body)); made.push({ id: 500000 + made.length, event: meta(o, "ym_event_id"), number: meta(o, "ym_order_number"), market: m }); const id = made.at(-1)!.id;
  if (losing > 0 && id % 10 === 0) { losing--; throw Error("the answer was lost"); } return Response.json({ id }); }) as unknown as typeof fetch;
const PHONE: Record<Market, (n: number) => string> = { sa: (n) => "05" + n, ae: (n) => "05" + n, om: (n) => "9" + String(n).slice(1), eg: (n) => "010" + n, iq: (n) => "0770" + String(n).slice(1) };
let person = 0, slowest = 0, slowestName = "";
const rpc: SubmitDeps["rpc"] = async (fn, a) => { const t = performance.now(); try { return await sim.call(fn, a); } finally { const n = performance.now() - t; if (n > slowest) { slowest = n; slowestName = fn; } if (n > 10000) problems.push(fn + " took over 10 seconds"); } };
const send = (m: Market, o: Order) => submitOrder({ market: m, event_id: o.id, lines: o.lines, expected_total_minor: o.total, destination: requiredRegions(m)[0],
  form: { name: "سارة أحمد", phone: o.phone, city: "المدينة", address: "حي النخيل شارع 12" } }, { rpc, connector: wooConnector(() => ({ url: "https://ops.example", key: "k", secret: "s" }), site(m)), hashKey: "x".repeat(40), caller: o.at + "|" + o.phone, address: o.at });
const shop = {} as Record<Market, { items: string[]; sets: string[]; day: string[] }>;
for (const m of STORES) { const s = JSON.parse((await sql("select public.proof_expected($1)::text as v", [m]))[0]!["v"]); const rows = Object.values(s.rows) as Row[];
  shop[m] = { items: rows.map((r) => r["listing_id"]), sets: s.offers.bundles.map((b: Row) => b["id"]), day: rows.filter((r) => r["sale_price_minor"]).map((r) => r["listing_id"]) }; }
const basket = (m: Market, i: number): Row[] => { const s = shop[m], item = (id: string, quantity: number) => ({ kind: "item", listing_id: id, quantity }), a = s.items[(i * 17) % s.items.length]!, b = s.day.length && i % 3 === 0 ? s.day[i % s.day.length]! : s.items[(i * 29 + 5) % s.items.length]!;
  return i % 4 === 3 && s.sets.length ? [{ kind: "bundle", bundle_id: s.sets[i % s.sets.length], quantity: 1 }] : a === b || i % 2 ? [item(a, 1 + (i % 3))] : [item(a, 2), item(b, 1)]; };
/** A shopper who sees the total first, as the page does, then sends it. */
const ready = async (m: Market, i: number): Promise<Order> => { const n = ++person, o: Order = { id: crypto.randomUUID(), lines: basket(m, i), phone: PHONE[m](21345678 + n * 7919), at: `10.${n >> 8}.${n & 255}.7`, total: -1 };
  const r = await send(m, o); ok(r.body["status"] === "price_changed", "the total is shown first", { r: r.body, m, i }); o.total = (r.body["quote"] as Row)?.["total_minor"]; return o; };
const press = async (m: Market, o: Order) => { const t = performance.now(); const r = await send(m, o); o.ms = performance.now() - t; o.answer = r.body; return r.body; };
const half = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1]!, table: Row = {};
for (const m of STORES) { const t: number[] = [], q: number[] = []; for (let i = 0; i < 9; i++) { const o = await ready(m, i); const r = await press(m, o); ok(r["status"] === "ok", `${m}: one order`, r); t.push(o.ms!);
    const s = performance.now(); await sim.call("order_basket", { p_store: m, p_listing_ids: o.lines.flatMap((l) => l["listing_id"] ?? []), p_bundle_ids: o.lines.flatMap((l) => l["bundle_id"] ?? []) }); q.push(performance.now() - s); }
  table[m] = { "its prices": ms(half(q)), "the whole order": ms(half(t)), "slowest of 9": ms(Math.max(...t)) }; ok(Math.max(...t) < LIMIT.one, `${m}: one order under ${LIMIT.one} ms`, t.map(Math.round)); }
// A limit that does not depend on the machine: how often one order reads the store's products. It was 21 times the whole store; now once, and only the basket's.
await sql("select pg_stat_reset()"); const one = shop.sa.items[0]!;
await sim.sql(`do $$ begin perform set_config('track_functions', 'all', true); perform public.order_basket('sa', array['${one}'::uuid], '{}'); perform pg_stat_force_next_flush(); end $$`);
let calls: Row = {}; for (let i = 0; i < 20 && !calls["order_basket"]; i++) { await Bun.sleep(100); calls = Object.fromEntries((await sql("select funcname, calls::integer as n from pg_stat_user_functions")).map((r) => [r["funcname"], r["n"]])); }
ok(calls["order_basket"] === 1 && calls["store_listing_costs_compute"] === 1 && calls["store_offer_state_compute"] === 1 && calls["store_daily_live_compute"] === 1, "each step once for one order", calls);
// `taager_tiers` is asked once for each product that is worked out (1,578 times for the whole of Saudi Arabia here). Until 31 Dec 2026 the small sum
// `taager_minor` was counted; the database works it out in place now and counts it no more (20270128090000). A silent counter is a problem, not a pass.
ok(calls["brain_listing_state_base"] <= 3 && calls["taager_tiers"] > 0 && calls["taager_tiers"] < 300, "only the basket's products are worked out", [calls["brain_listing_state_base"], calls["taager_tiers"]]);

// ---- 4. 50 at the same moment, then 300 one after the other: 300 different people, every fifth presses twice, some answers of the order site get lost
const wait = async (list: Order[], m: Market) => { made = []; const r = await Promise.all(list.map((o) => press(m, o))); return r; };
const kept = async (name: string, list: Order[], m: Market) => { const n = (await sql("select count(*)::integer as n, count(*) filter (where status = 'sent' and connector_order_id is not null)::integer as sent from public.store_orders where event_id = any((select array_agg(x::uuid) from jsonb_array_elements_text($1::text::jsonb) x)::uuid[])", [JSON.stringify(list.map((o) => o.id))]))[0]!;
  ok(list.every((o) => o.answer?.["status"] === "ok"), `${name}: every shopper gets her number`, list.find((o) => o.answer?.["status"] !== "ok")?.answer);
  const at = made.filter((x) => x.market === m), lost = list.filter((o) => !at.some((x) => x.event === o.id)).length, twice = at.length - new Set(at.map((x) => x.event)).size;
  ok(n["n"] === list.length && n["sent"] === list.length && !lost && !twice, `${name}: none lost, none double`, { kept: n, lost, twice }); return { orders: list.length, "at the order site": at.length, lost, double: twice }; };
const rush: Row = {};
// A second try only for a machine that was busy for a moment: a slow order is slow both times.
for (const m of ["sa", "eg"] as const) for (let turn = 1; turn < 3; turn++) { const list = await Promise.all(Array.from({ length: 50 }, (_, i) => ready(m, i))); await wait(list, m); const t = list.map((o) => o.ms!), name = `50 at once, ${m}${turn > 1 ? ", second try" : ""}`;
  rush[name] = { ...await kept(name, list, m), middle: ms(half(t)), slowest: ms(Math.max(...t)) }; if (Math.max(...t) < LIMIT.fifty) break;
  if (turn > 1) ok(false, `${m}: 50 at once, each under ${LIMIT.fifty} ms`, Math.round(Math.max(...t))); }
{ const m = "sa" as Market, list: Order[] = []; for (let i = 0; i < 300; i += 25) list.push(...await Promise.all(Array.from({ length: 25 }, (_, k) => ready(m, i + k))));
  made = []; losing = 12; const window = 30000, start = performance.now(), again: Promise<unknown>[] = [];
  await Promise.all(list.map(async (o, i) => { await Bun.sleep((i * window) / 300); const first = press(m, o); if (i % 5 === 0) { await Bun.sleep(40); again.push(send(m, o)); } await first;
    for (let k = 0; k < 4 && o.answer?.["status"] !== "ok"; k++) { await Bun.sleep(1500); await press(m, o); } })); await Promise.all(again);
  const took = performance.now() - start, t = list.map((o) => o.ms!); rush[`300 orders in ${Math.round(took / 1000)} s (asked: 300 s), sa`] = { ...await kept("300 orders", list, m), middle: ms(half(t)), slowest: ms(Math.max(...t)) };
  ok(took < 300000, "300 orders inside 5 minutes", took); ok(Math.max(...t) < LIMIT.fifty, `300 orders: each under ${LIMIT.fifty} ms`, Math.max(...t)); ok(losing < 12, "answers of the order site were really lost"); }

console.table(table); console.table(rush);
console.log(`slowest single question to the database: ${slowestName}, ${ms(slowest)}`);
}
if (SAME) console.table(seen);
console.log(`${checks} checks, ${problems.length} problems, ${Math.round((performance.now() - began) / 1000)} s`); for (const p of problems.slice(0, 20)) console.log("PROBLEM: " + p);
await sim.close(); process.exit(problems.length ? 1 : 0);
