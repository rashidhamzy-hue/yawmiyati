// The first hour of the launch (docs/handoff/SESSION-K.md, attack 2): 300 orders in ten minutes in Saudi Arabia and the UAE, half of them for one viral
// product with 40 pieces, while the order site is up, slow, down and back. The real order code, the real resender, the real database clocks, on a
// throw-away practice copy as large as the real stores. No network, no real order, made-up people.      bun scripts/launch-hour-sim.ts [--words]
import { openSim, type Row } from "./local-db/sim-db.ts";
import { submitOrder, type SubmitDeps } from "../supabase/functions/_shared/order/submit.ts";
import { sendDue } from "../supabase/functions/_shared/order/send-due.ts";
import { wooConnector } from "../supabase/functions/_shared/order/woo-order.ts";
import { requiredRegions } from "../supabase/functions/_shared/order/price-order.ts";
import { sealingKey } from "../supabase/functions/_shared/crypto/sealed.ts";
import { render } from "../supabase/functions/_shared/channel/messages.ts";

const base = `postgres://postgres@127.0.0.1:${process.env.YAW_PGPORT ?? "54329"}/`, DB = "launch_hour_sim", KEY = sealingKey(btoa(String.fromCharCode(...Array.from({ length: 32 }, (_, i) => (i * 37 + 5) % 256))))!;
const problems: string[] = []; let checks = 0;
const ok = (yes: unknown, what: string, seen?: unknown) => { checks++; if (!yes) problems.push(what + (seen === undefined ? "" : "  →  " + JSON.stringify(seen).slice(0, 700))); };
const STORES = ["sa", "ae"] as const; type S = (typeof STORES)[number];
const CAP: Record<S, number> = { sa: 110, ae: 90 }, VIRAL = 40, t0 = performance.now();
const sim = await openSim(DB, 16), { sql } = sim, rpc = (fn: string, a: Record<string, unknown>) => sim.call<any>(fn, a);
await Bun.$`psql -q -v ON_ERROR_STOP=1 -d ${base + DB} -f scripts/local-db/load-real-size.sql`.quiet();
await sql("update public.stock_rules set enabled = true where true"); await sql("update public.taager_offer_trust set state = 'confirmed' where true");
await Promise.all(STORES.map((s) => sql("select public.stock_counts_refresh($1)", [s])));
await sql("update public.stock_counts set pieces = 5000, likely = 5000, stop_at = null where true");
const goods: Record<string, string[]> = {}, star: Record<string, { id: string; sku: string }> = {};
for (const s of STORES) { const r = await sql("select b.listing_id::text as id, b.sku from public.brain_listings b join public.stock_counts c on (c.store_code, c.sku) = (b.store_code, b.sku) where b.store_code = $1 order by md5(b.sku) limit 50", [s]); star[s] = r[0] as never; goods[s] = r.slice(1).map((x) => x["id"]); await sql("update public.stock_counts set pieces = $3, likely = $3 where store_code = $1 and sku = $2", [s, r[0]!["sku"], VIRAL]); await sql("update public.store_day_caps set per_day = $2 where store_code = $1", [s, CAP[s]]); }
await Promise.all(STORES.map((s) => sql("select public.stock_steps_refresh($1)", [s])));
await sql("update public.stores set catalog_release_enabled = true where true"); await sql("update public.stores set checkout_enabled = true where code in ('sa', 'ae')"); await sql("update public.store_opening set opened_as = 'customers' where store_code in ('sa', 'ae')"); // opened by hand above, as if through the gate
await sql("update public.owner_channel set tg_user = 7, tg_chat = 7, linked_by = (select user_id from public.dashboard_members limit 1), linked_at = now() - interval '1 day', checks_at = now() + interval '9 days' where true"); await sql("delete from public.owner_channel_outbox where true");
// Day or night on the computer that runs this changes which messages wait for the morning: here it is always day, and never the end of a day.
await sql("create or replace function public.owner_channel_send_at(p_now timestamptz, p_urgent boolean) returns timestamptz language sql stable set search_path to '' as $$ select p_now $$");
await sql("create or replace function public.store_day_start(p_store text, p_now timestamptz default now()) returns timestamptz language sql stable set search_path to '' as $$ select timestamptz '" + new Date(Date.now() - 12 * 3_600_000).toISOString() + "' $$"); await sql("analyze");

// ---- two pretend order sites
type Woo = { id: number; status: string; store: S; meta_data: { key: string; value: string }[]; at: number };
const site: Woo[] = []; let mode: "up" | "slow" | "down" = "up", nextId = 1000, clock = 0, asked = 0;
const mark = (o: { meta_data: Woo["meta_data"] }, k: string) => o.meta_data.find((x) => x.key === k)?.value ?? null;
const woo = (store: S) => (async (u: URL, i?: RequestInit) => {
  const url = new URL(u); asked++; if (mode === "down") throw Error("network"); await Bun.sleep(mode === "slow" ? 400 : 15);
  if (i?.method === "POST") {
    const b = JSON.parse(String(i.body)), no = mark(b, "ym_order_number"), old = site.find((o) => mark(o, "ym_order_number") === no);
    if (old) return Response.json({ code: "ym_order_exists", data: { status: 409, id: old.id, event: mark(old, "ym_event_id"), count: 1 } }, { status: 409 });
    site.push({ ...b, id: nextId++, store, at: Date.now() + clock }); const id = nextId - 1;
    if (mode === "slow" && id % 3 === 0) throw Error("timeout"); // taken, but the answer came too late
    return Response.json({ id });
  }
  const o = site.find((x) => mark(x, "ym_order_number") === url.searchParams.get("number")); return Response.json({ id: o?.id ?? null, event: o ? mark(o, "ym_event_id") : null, count: o ? 1 : 0 });
}) as typeof fetch;
const one = (m: string) => wooConnector(() => ({ url: "https://ops.example", key: "k", secret: "s" }), woo(m as S));
const connector = { createOrder: (m, n, o) => one(m).createOrder(m, n, o), findOrder: (m, n, e, p) => one(m).findOrder(m, n, e, p) } as SubmitDeps["connector"];
const behind: Promise<unknown>[] = [], settle = async () => { while (behind.length) await Promise.all(behind.splice(0)); };

// ---- 300 shoppers
let person = 0; type Who = { s: S; id: string; viral: boolean; n: number; lines: Row[]; total: number; answer?: Row; http?: number };
const press = async (w: Who) => { const r = await submitOrder({ market: w.s, event_id: w.id, lines: w.lines, form: { name: ["سارة أحمد", "محمد العلي", "نورة سالم"][w.n % 3], phone: "05" + (20000000 + ((w.n * 7919 + 1345678) % 79999999)), city: "المدينة", address: "شارع الجامعة مبنى " + w.n, notes: "" }, destination: requiredRegions(w.s)[0], expected_total_minor: w.total },
  { rpc, connector, hashKey: "h".repeat(40), copyKey: KEY, later: (x) => { behind.push(x); }, caller: `10.${w.n >> 8}.${w.n % 250}.7|phone`, address: `10.${w.n >> 8}.${w.n % 250}.7` }); w.answer = r.body as Row; w.http = r.http; return r; };
async function shop(s: S, n: number): Promise<Who> {
  const viral = n % 2 === 0, w: Who = { s, id: crypto.randomUUID(), viral, n, lines: [{ kind: "item", listing_id: viral ? star[s]!.id : goods[s]![n % goods[s]!.length], quantity: viral && n % 10 === 0 ? 2 : 1 }], total: -1 };
  for (let i = 0; i < 9; i++) {
    const r = (await press(w)).body as Row;
    if (r["status"] === "price_changed") { w.total = r["quote"].total_minor; continue; }
    // Not enough pieces left: she takes what is there, or something else.
    if (r["status"] === "short" && r["can"] > 0) { w.lines = [{ ...w.lines[0], quantity: r["can"] }]; w.total = -1; continue; }
    if ((r["status"] === "short" || r["status"] === "unavailable")) { w.viral = false; w.lines = [{ kind: "item", listing_id: goods[s]![(n + i) % goods[s]!.length], quantity: 1 }]; w.total = -1; continue; }
    break;
  }
  if (n % 7 === 0) await press(w); // she presses once more
  return w;
}
const inbox: Row[] = [];
/** One minute of every clock that runs while a store sells. */
async function minute() {
  clock += 60_000; const m = "interval '1 minute'";
  for (const q of [`store_orders set created_at = created_at - ${m}, sending_until = sending_until - ${m}, sent_at = sent_at - ${m}`, `order_copies set created_at = created_at - ${m}, delete_after = delete_after - ${m}, next_at = next_at - ${m}, told_at = told_at - ${m}`, `order_attempts set created_at = created_at - ${m}`, `stock_holds set placed_at = placed_at - ${m}`, `order_quality_queue set created_at = created_at - ${m}, reminded_at = reminded_at - ${m}`,
    `owner_channel_outbox set created_at = created_at - ${m}, sent_at = sent_at - ${m}, send_after = send_after - ${m}`, `owner_channel_orders set noted_at = noted_at - ${m}`]) await sql(`update public.${q} where true`);
  await Promise.all([sendDue({ rpc, connector, keys: [KEY] }), sql("select public.stock_tick()"), sql("select public.launch_tick(case when extract(minute from now())::integer % 5 = 0 then now() + interval '1 minute' else now() end)")]);
  await sql("select public.order_safety_tick()"); await sql("select public.owner_channel_collect(now())"); await sql("select public.support_tick()");
  for (const m of await sql("update public.owner_channel_outbox set sent_at = now() where sent_at is null and via = 'telegram' returning id, kind, store_code, payload, urgent")) inbox.push({ at: clock / 60_000, ...m });
}
const all: Who[] = [], slowest: number[] = [];
for (let m = 0; m < 10; m++) {
  mode = m < 3 ? "up" : m < 5 ? "slow" : m < 9 ? "down" : "up";
  const batch = Array.from({ length: 30 }, () => { const n = ++person; return { n, s: STORES[n % 4 < 2 ? 0 : 1]! }; });
  const from = performance.now(); all.push(...await Promise.all(batch.map((b) => shop(b.s, b.n)))); slowest.push(performance.now() - from);
  await Promise.all([settle(), minute()]);
}
const atTen = { parcels: site.length, asked }; for (let m = 0; m < 75; m++) await minute(); await settle();

const taken = all.filter((w) => w.answer!["status"] === "ok"), rows = await sql("select store_code as s, order_number as no, status, gate_action as act, gate_reasons as why, event_id::text as id, items from public.store_orders");
console.log(`300 shoppers: ${taken.length} orders, ${rows.filter((r) => r["act"] === "allow").length} allowed, ${rows.filter((r) => r["act"] === "hold").length} wait for the owner; parcels after ten minutes ${atTen.parcels}, in the end ${site.length}; the slowest minute of 30 orders took ${Math.round(Math.max(...slowest))} ms; ${((performance.now() - t0) / 1000).toFixed(0)} s`);
ok(taken.length === 300, "every shopper has an order (the viral product or something else)", all.filter((w) => w.answer!["status"] !== "ok").map((w) => w.answer).slice(0, 4));
ok(rows.length === 300, "one order for each shopper", rows.length); ok(rows.every((r) => r["status"] === "sent"), "no order lost: every one reached the order site", rows.filter((r) => r["status"] !== "sent").length);
const nos = site.map((o) => mark(o, "ym_order_number")); ok(new Set(nos).size === nos.length && nos.length === 300, "none sent twice", { parcels: nos.length, numbers: new Set(nos).size });
ok(rows.every((r) => site.find((o) => mark(o, "ym_order_number") === r["no"])?.store === r["s"]), "each at the site of its own store");
for (const s of STORES) {
  const allowed = rows.filter((r) => r["s"] === s && r["act"] === "allow"), capped = rows.filter((r) => r["s"] === s && r["why"].includes("day_cap")), held = Number((await sql("select coalesce(sum(pieces), 0)::int as n from public.stock_holds where store_code = $1 and sku = $2 and released_at is null", [s, star[s]!.sku]))[0]!["n"]);
  ok(allowed.length === CAP[s], `${s}: the daily cap holds exactly`, { allowed: allowed.length, cap: CAP[s], capped: capped.length }); ok(held <= VIRAL, `${s}: no piece of the viral product oversold`, held);
  const waiting = capped.map((r) => site.find((o) => mark(o, "ym_order_number") === r["no"])!.status); ok(waiting.every((x) => x === "on-hold"), `${s}: an order above the cap waits at the site too`, [...new Set(waiting)]);
  console.log(`   ${s}: ${allowed.length} allowed (cap ${CAP[s]}), ${capped.length} above the cap, ${held} of ${VIRAL} pieces of the viral product kept`);
}
// ---- what the owner's phone did
const by: Record<string, number> = {}; for (const m of inbox) by[m["kind"]] = (by[m["kind"]] ?? 0) + 1; console.log("   messages to the owner in 85 minutes: " + inbox.length + "  " + JSON.stringify(by));
if (process.argv.includes("--words")) for (const m of inbox.filter((x, i, a) => a.findIndex((y) => y["kind"] === x["kind"]) === i)) console.log(`\n--- ${m["kind"]} (minute ${m["at"]})\n` + render({ id: Number(m["id"]), via: "telegram", kind: m["kind"], store: m["store_code"], payload: m["payload"], chat: 7 } as never).text);
console.log(`\n${checks - problems.length} of ${checks} checks right`); for (const p of problems) console.log("WRONG  " + p);
await sim.close(); process.exit(problems.length ? 1 : 0);
