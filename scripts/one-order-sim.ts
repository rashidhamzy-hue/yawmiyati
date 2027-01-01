// One order from start to end in every state (docs/handoff/SESSION-K.md, attack 4). The real order code, customer record, consent boxes, look-up, helper, e-mail draft,
// "your data with us" and Telegram words against the real database functions, in a throw-away practice copy. After every step all of them must say the same about it.
//   bun scripts/one-order-sim.ts          no network, no order site, no message; the people are made up
import { openSim, type Row } from "./local-db/sim-db.ts";
import { converse, NEW_CONVERSATION } from "../src/lib/store/assistant-conversation";
import { dialectOf } from "../src/lib/store/assistant-dialect";
import { parseLookupAnswer, type LookupForm } from "../src/lib/store/order-lookup";
import { parseOrderStatus } from "../src/lib/store/order-status";
import { CONSENT_VERSION, CONSENT_WORDS } from "../supabase/functions/_shared/customer/consent-words.ts";
import { openCustomer, openMarketing } from "../supabase/functions/_shared/customer/record.ts";
import { takeBack } from "../supabase/functions/_shared/customer/take-back.ts";
import { normalizeWooOrder, phoneHash } from "../supabase/functions/_shared/learn/woo-orders.ts";
import { MARKETS } from "../supabase/functions/_shared/brain/markets.ts";
import { draftAnswer, type OrderFacts } from "../supabase/functions/_shared/mail/draft.ts";
import { sortMail } from "../supabase/functions/_shared/mail/sort.ts";
import { cleanMail } from "../supabase/functions/_shared/mail/receive.ts";
import { render } from "../supabase/functions/_shared/channel/messages.ts";
import { lookupOrderStatus } from "../supabase/functions/_shared/order/status-lookup.ts";
import { requiredRegions } from "../supabase/functions/_shared/order/price-order.ts";
import { submitOrder } from "../supabase/functions/_shared/order/submit.ts";
import { wooConnector } from "../supabase/functions/_shared/order/woo-order.ts";

type Any = any; type M = "sa" | "ae";
const t0 = performance.now(), HASH = "k".repeat(40), RECORD = new Uint8Array(32).fill(7), COPY = new Uint8Array(32).fill(9), A = "11111111-1111-4111-8111-111111111111", problems: string[] = []; let checks = 0;
const ok = (yes: unknown, what: string, seen?: unknown) => { checks++; if (!yes) problems.push(what + (seen === undefined ? "" : "  →  " + JSON.stringify(seen).slice(0, 500))); return !!yes; };
const sim = await openSim("one_order_sim", 4), { sql, call } = sim, owner = await sim.owner("sa"), rpc = (fn: string, a: Row) => call<Any>(fn, a);
await sql("insert into public.dashboard_members(user_id, store_code) select $1::uuid, code from public.stores on conflict do nothing", [owner]);
await sql("update public.stock_rules set enabled = true where true"); await sql("insert into public.stock_counts(store_code, sku, pieces, likely, read_at) select code, 'PRETEND-a', 1000, 1000, now() from public.stores");
await sql("update public.stores set catalog_release_enabled = true, checkout_enabled = code in ('sa', 'ae') where true"); await sql("update public.order_safety_rules set value = low where true"); await sql("update public.store_day_caps set per_day = 500 where true");
await sql("update public.owner_channel set tg_user = 7, tg_chat = 7, linked_by = $1, linked_at = now() - interval '1 day' where true", [owner]);

// ---- the pretend order site
const site: Any[] = []; let nextId = 800001, down = false; const meta = (o: Any, k: string) => o.meta_data.find((x: Any) => x.key === k)?.value;
const shop = (store: M) => (async (u: string | URL, i?: RequestInit) => {
  if (down) throw Error("network"); const url = String(u);
  if (url.includes("/wc-ym/")) { const o = site.find((x) => meta(x, "ym_order_number") === new URL(url).searchParams.get("number")); return Response.json({ id: o?.id ?? null, event: o && meta(o, "ym_event_id") }); }
  const at = new Date().toISOString(), o = { ...JSON.parse(String(i!.body)), id: nextId++, store, date_created_gmt: at, date_modified_gmt: at }; o.number = String(o.id); site.push(o); return Response.json({ id: o.id }); }) as typeof fetch;

// ---- what each place says
const PHONE = { sa: (n: number) => "05" + (21340000 + n), ae: (n: number) => "05" + (21340000 + n) }, NAME = "سارة أحمد", ADDRESS = "حي النخيل شارع 12";
type O = { m: M; n: number; id: string; phone: string; hash: string; number: string; total: number; ticks: string[] };
const conversation = async (o: O, phone = o.phone) => { let c = NEW_CONVERSATION, text = ""; for (const say of ["وين طلبي؟", o.number, phone]) { const t = await converse(say, o.m, c, { products: [], freeDeliveryMinor: 20000, page: null, listed: null, read: async () => ({ rows: [], stocked: true }), related: async () => [],
  lookup: async (f: LookupForm) => { const r = await lookupOrderStatus({ market: o.m, order_number: f.orderNumber, phone: f.phone }, { rpc, hashKey: HASH, address: `10.1.${o.n}.9` }); return parseLookupAnswer(r.http, r.body, o.m, f.orderNumber); },
  formOn: async () => true, ordering: async () => true, now: () => Date.now(), id: () => crypto.randomUUID(), send: async () => ({ state: "failed" }) } as Any); c = t.conversation; text = t.message.text; } return text; };
const mail = async (o: O) => { const m = cleanMail({ from: "sara@example.com", name: NAME, subject: "طلبي", text: `وين طلبي؟ رقم الطلب ${o.number} ورقم هاتفي ${o.phone}`, id: "<a@example.com>", thread: [], date: "", checks: { known: true, spf: "pass", dkim: "pass", dmarc: "pass" }, links: [], attachments: 0 });
  if (!m) return null; const s = sortMail(m), f = await rpc("mail_order", { p_store: o.m, p_order: o.number, p_phone_hash: o.hash }) as OrderFacts | null; return { facts: f, text: draftAnswer(s, f ? { state: "yes", facts: f } : { state: "no" }, true) }; };
/** The start of the sentence of a status, without its date. */
const sentence = (o: O, status: string) => (dialectOf(o.m).support.status as Any)[status](o.number, "§").split("§")[0].split(o.number)[0].trim();
let compared = 0;
async function same(o: O, want: string | null, when: string) {
  const who = `${o.m} ${o.n}, ${when}`, page = parseOrderStatus(await rpc("public_order_status", { p_store: o.m, p_order_number: o.number, p_event_id: o.id }), o.m, o.number)?.status ?? null, l = await lookupOrderStatus({ market: o.m, order_number: o.number, phone: o.phone }, { rpc, hashKey: HASH, address: `10.2.${o.n}.9` });
  const look = (l.body["order"] as Any)?.status ?? null, talk = await conversation(o), letter = await mail(o), data = await takeBack({ market: o.m, order_number: o.number, phone: o.phone, what: "what" }, { rpc, hashKey: HASH, address: `10.3.${o.n}.9` }); compared++;
  ok(page === want, who + ": her order page", page); ok(look === want, who + ": the look-up", l.body); ok((letter?.facts?.status ?? null) === want, who + ": the facts of the e-mail", letter);
  const c = dialectOf(o.m).support, line = want && (c.status as Any)[want] ? sentence(o, want) : c.notFound; ok(talk.includes(line), who + ": the helper", [line, talk]);
  if (want) ok(letter?.text?.includes(o.number), who + ": the e-mail names the order", letter); else ok(!letter?.text?.includes(o.number), who + ": the e-mail gives nothing away", letter);
  const held = data.body["held"] as Any, ticks = ((data.body["ticks"] ?? []) as Any[]).map((t) => t.kind).sort(); return { held, ticks, data };
}
async function record(o: O, when: string, want: { details: boolean; ticks: string[]; way: number }, got: { held: Any; ticks: string[] }) {
  const who = `${o.m} ${o.n}, ${when}`, r = (await sql("select * from public.customer_records where store_code = $1 and phone_hash = $2", [o.m, o.hash]))[0];
  ok(got.held?.details === want.details && !!r?.["service_box"] === want.details, who + ": her details are " + (want.details ? "kept" : "gone"), [got.held, !!r?.["service_box"]]); ok(got.ticks.join() === want.ticks.join() && got.held?.marketing_phone === want.ticks.length > 0, who + ": the boxes she ticked", [got.ticks, got.held]);
  ok(got.held?.under_way === want.way, who + ": orders under way", got.held);
  if (r?.["service_box"]) { const d = await openCustomer(r["service_box"], o.m, o.hash, [RECORD]); ok(d.name === NAME && d.address === ADDRESS, who + ": the record opens"); }
  if (r?.["marketing_box"]) ok((await openMarketing(r["marketing_box"], o.m, o.hash, [RECORD])).endsWith(o.phone.slice(1)), who + ": the marketing box holds her phone");
}
const place = async (m: M, n: number, ticks: string[], name = NAME) => {
  const o: O = { m, n, id: crypto.randomUUID(), phone: PHONE[m](n), hash: "", number: "", total: 0, ticks }; o.hash = await phoneHash((m === "sa" ? "966" : "971") + o.phone.slice(1), HASH); const waits: Promise<unknown>[] = [];
  const send = () => submitOrder({ market: m, event_id: o.id, lines: [{ kind: "item", listing_id: A, quantity: 1 }], form: { name, phone: o.phone, city: m === "sa" ? "الرياض" : "دبي", address: ADDRESS, notes: "" }, destination: requiredRegions(m)[0], expected_total_minor: o.total, consent: { version: CONSENT_VERSION, offers: ticks.includes("offers"), ads: ticks.includes("ads") } },
    { rpc: async (fn: string, a: Row) => fn === "order_basket" ? { offers: { market: m, release: "owner_approved", free_delivery: { threshold_minor: 99900 }, bundles: [] }, catalog: [{ listing_id: A, slug: "a", sku: "PRETEND-a", list_price_minor: 9000, sale_price_minor: null, quantity_offers: [] }] } : rpc(fn, a),
      connector: wooConnector(() => ({ url: "https://ops.example", key: "k", secret: "s" }), shop(m)), hashKey: HASH, copyKey: COPY, recordKey: RECORD, later: (p: Promise<unknown>) => void waits.push(p), caller: `10.0.${n}.1|x`, address: `10.0.${n}.1`, robot: { secret: null, hosts: [] } } as Any).then((r) => r.body as Any);
  o.total = (await send()).quote?.total_minor; const r = await send(); await Promise.all(waits); o.number = r.order_number; return { o, r, send };
};
const nightly = async (m: M) => { await rpc("order_tracking_upsert", { p_store: m, p_rows: (await Promise.all(site.filter((s) => s.store === m).map((s) => normalizeWooOrder(s, MARKETS[m], m === "sa" ? "966" : "971", HASH)))).filter(Boolean) }); };
const move = async (o: O, status: string) => { const s = site.find((x) => meta(x, "ym_order_number") === o.number); s.status = status; s.date_modified_gmt = new Date(Date.now() + ++compared * 1000).toISOString(); await nightly(o.m); };

const PATHS: [string, [string, string][]][] = [["arrives", [["confirmed", "confirmed"], ["shipped", "shipped"], ["delivered", "delivered"]]], ["refused", [["confirmed", "confirmed"], ["shipped", "shipped"], ["refused", "refused"]]], ["returned", [["shipped", "shipped"], ["delivered", "delivered"], ["returned", "returned"]]], ["cancelled", [["cancelled", "cancelled"]]], ["no answer", [["no-answer", "unreachable"]]], ["a word nobody knows", [["taager-new-word", "placed"], ["shipped", "shipped"], ["delivered", "delivered"]]]];
const BOXES = [[], ["offers"], ["ads"], ["ads", "offers"], [], ["offers"]]; let n = 0;
for (const m of ["sa", "ae"] as M[]) {
  for (const [i, [name, steps]] of PATHS.entries()) {
    const { o, r } = await place(m, ++n, BOXES[i]!); ok(r.status === "ok" && r.next === "call", `${m} ${n}, ${name}: placed`, r); let g = await same(o, "placed", name + ", just placed"); await record(o, name, { details: true, ticks: BOXES[i]!, way: 1 }, g);
    const words = await sql("select kind, wording from public.customer_consents where phone_hash = $1 and ended_at is null", [o.hash]); ok(words.every((w) => w["wording"] === (CONSENT_WORDS[CONSENT_VERSION] as Any)[w["kind"]]), `${m} ${n}: the sentence she agreed to is kept word for word`);
    for (const [at, want] of steps) { await move(o, at); g = await same(o, want, name + ", " + at); await record(o, name + ", " + at, { details: true, ticks: BOXES[i]!, way: ["placed", "confirmed", "shipped"].includes(want) ? 1 : 0 }, g); }
    // She takes everything back at the end: the details and the ticks go, the order is still hers to look up.
    const d = await takeBack({ market: m, order_number: o.number, phone: o.phone, what: "delete" }, { rpc, hashKey: HASH, address: `10.4.${n}.9` }); ok(d.body["result"] === "done", `${m} ${n}, ${name}: deleted`, d.body); g = await same(o, steps.at(-1)![1], name + ", deleted"); await record(o, name + ", deleted", { details: false, ticks: [], way: 0 }, g);
  }
  // Held for an odd name: she is told it is looked at; then released, or cancelled by the owner.
  for (const decision of ["released", "cancelled"]) {
    const { o, r } = await place(m, ++n, ["offers"], "Mickey Mouse"); ok(r.status === "ok" && r.next === "review", `${m} ${n}, held`, r); await same(o, "placed", "held");
    await sql("select public.owner_channel_collect_orders(date_trunc('day', now()) + interval '12 hours')"); const t = (await sql("select * from public.owner_channel_outbox where kind = 'order_held' order by id desc limit 1"))[0]; ok(t && render({ id: 1, via: "telegram", kind: "order_held", store: t["store_code"], payload: t["payload"], chat: 7 } as Any).text.includes(o.number), `${m} ${n}, held: Telegram names the order`);
    await call("brain_order_queue_decide", { p_store: m, p_id: (await sql("select id from public.order_quality_queue where order_ref = $1", [o.number]))[0]!["id"], p_decision: decision }, owner);
    await move(o, decision === "released" ? "processing" : "cancelled"); await same(o, decision === "released" ? "placed" : "cancelled", "held, " + decision);
  }
  // The order site is down: the order is safe with us, and every place says so; then it goes out by itself.
  { down = true; const { o, r } = await place(m, ++n, ["offers"]); down = false; ok(r.status === "ok" && o.number, `${m} ${n}, the site is down: the order is taken`, r); await same(o, "placed", "the site is down");
    const d = await takeBack({ market: m, order_number: o.number, phone: o.phone, what: "delete" }, { rpc, hashKey: HASH, address: `10.4.${n}.9` }); ok(d.body["result"] === "waiting", `${m} ${n}: deletion waits for the parcel`, d.body); }
  // Somebody else with her order number.
  { const { o } = await place(m, ++n, []); const other = { ...o, n: n + 60, phone: PHONE[m](9000 + n), hash: await phoneHash("x" + n, HASH) }; const l = await lookupOrderStatus({ market: m, order_number: o.number, phone: other.phone }, { rpc, hashKey: HASH, address: "10.9.9.9" }), t = await conversation(o, other.phone), b = await takeBack({ market: m, order_number: o.number, phone: other.phone, what: "delete" }, { rpc, hashKey: HASH, address: "10.9.9.8" }), e = await mail(other);
    ok(l.body["status"] === "not_found" && b.body["status"] === "not_found" && t.includes(dialectOf(m).support.notFound) && !e?.facts, `${m} ${n}: a stranger learns and changes nothing`, [l.body, b.body, t, e]); ok((await sql("select service_box is not null as b from public.customer_records where phone_hash = $1", [o.hash]))[0]?.["b"], `${m} ${n}: her record stays`); }
}
const told = (await sql("select payload::text as p from public.owner_channel_outbox")).map((x) => x["p"]).join(); ok(!/سارة|النخيل|05\d{8}(?!\d)|966\d{9}|971\d{9}/.test(told), "no name, address or phone in Telegram");
console.log(`${compared} moments compared in every place\n\n${checks - problems.length} of ${checks} checks right, ${((performance.now() - t0) / 1000).toFixed(0)} s`); for (const p of problems) console.log("WRONG  " + p); await sim.close(); process.exit(problems.length ? 1 : 0);
