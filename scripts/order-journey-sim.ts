// The full practice: 100 pretend orders, 20 in each of the five stores, from the customer's first question to the end. The real
// helper (src/lib/store), the real order code, status reader, message form and Telegram bot (supabase/functions) against the real
// database functions, in a throw-away copy of the local test database (scripts/local-db/run.sh up). The order site, Telegram and
// all people, prices and profits are made up. No network, no AI. It is always noon: a day passes by making everything a day older.
// Every order must end in a known state, with the right words to the customer and the right money.
//   bun scripts/order-journey-sim.ts            the checks and a table by story
//   bun scripts/order-journey-sim.ts --talks    also prints what was said in one store (--talks eg)
import { SQL } from "bun";
import { helperCatalogue } from "../src/test/helper-eval";
import { converse, NEW_CONVERSATION, type Conversation } from "../src/lib/store/assistant-conversation";
import { assistantCopy } from "../src/lib/store/assistant-copy";
import { dialectOf } from "../src/lib/store/assistant-dialect";
import { relatedView } from "../src/lib/store/catalog-views";
import { parseLookupAnswer, type LookupForm } from "../src/lib/store/order-lookup";
import { parseOrderStatus, type PublicStatus } from "../src/lib/store/order-status";
import { assistantRows } from "../src/lib/store/shop-assistant";
import { submitOrder } from "../supabase/functions/_shared/order/submit.ts";
import { requiredRegions } from "../supabase/functions/_shared/order/price-order.ts";
import { wooConnector } from "../supabase/functions/_shared/order/woo-order.ts";
import { lookupOrderStatus } from "../supabase/functions/_shared/order/status-lookup.ts";
import { syncOrderStatuses } from "../supabase/functions/_shared/order/order-status.ts";
import { normalizeWooOrder } from "../supabase/functions/_shared/learn/woo-orders.ts";
import { MARKETS, type Market } from "../supabase/functions/_shared/brain/markets.ts";
import { connect, onTick, onUpdate, type ChannelDeps, type Rpc } from "../supabase/functions/_shared/channel/bot.ts";
import { saveCustomerMessage } from "../supabase/functions/_shared/channel/customer-form.ts";
import { telegram } from "../supabase/functions/_shared/channel/telegram.ts";

type Any = any; const DIALING: Record<Market, string> = { sa: "966", ae: "971", om: "968", eg: "20", iq: "964" };
const base = `postgres://postgres@127.0.0.1:${process.env.YAW_PGPORT ?? "54329"}/`, DB = "order_journey_sim", KEY = "k".repeat(40);
const admin = new SQL(base + "postgres", { max: 1 }); await admin.unsafe(`drop database if exists ${DB}`); await admin.unsafe(`create database ${DB} template yawmiyati`);
const db = new SQL(base + DB, { max: 4 }), sql = (q: string, v: unknown[] = []) => db.unsafe(q, v as Any) as Promise<Any[]>;
await sql("alter table public.stores disable trigger zz_launch_gate_guard"); // tested by scripts/launch-gate-sim.ts
const problems: string[] = []; let checks = 0;
const ok = (yes: unknown, what: string, seen?: unknown) => { checks++; if (!yes) problems.push(what + (seen === undefined ? "" : "  →  " + (typeof seen === "string" ? seen : JSON.stringify(seen)).slice(0, 700))); return !!yes; };

// ---- the clock: the noon in Beirut nearest to now, so it is never night and never far from the database's own clock
const DAY = 86_400_000, noon0 = Date.parse(new Date().toISOString().slice(0, 10) + "T10:00:00Z"), NOW = [noon0 - DAY, noon0, noon0 + DAY].sort((a, b) => Math.abs(a - Date.now()) - Math.abs(b - Date.now()))[0]!, iso = () => new Date(NOW).toISOString();
const timed = new Set((await sql("select proname from pg_proc where 'p_now' = any(proargnames)")).map((r) => r.proname));
const rpcAs = (who: string | null): Rpc => async <T>(fn: string, args: Record<string, unknown>) => {
  // The linking code lives ten real minutes, so linking is told the real time: from 22:00 to 10:00 UTC the pretend noon is still ahead.
  const all: Record<string, unknown> = { ...args, ...(timed.has(fn) ? { p_now: fn === "owner_channel_link" ? new Date().toISOString() : iso() } : {}) }, k = Object.keys(all), obj = (x: unknown) => x !== null && typeof x === "object";
  return db.begin(async (tx) => { if (who) await tx.unsafe("select set_config('request.jwt.claim.sub', $1, true)", [who]);
    const r = await tx.unsafe(`select to_jsonb(public.${fn}(${k.map((x, i) => `${x} => $${i + 1}${obj(all[x]) || x === "p_args" ? "::text::jsonb" : !Number.isInteger(all[x]) && typeof all[x] === "number" || x === "p_amount" || x === "p_usd" ? "::text::numeric" : ""}`).join(", ")}))::text as v`, k.map((x) => (obj(all[x]) ? JSON.stringify(all[x]) : (typeof all[x] === "number" && (!Number.isInteger(all[x]) || x === "p_amount" || x === "p_usd")) ? String(all[x]) : all[x])) as Any) as Any[]; return (r[0]?.v ? JSON.parse(r[0].v) : null) as T; }) as Promise<T>;
};
const rpc = rpcAs(null);
const aging = (await sql(`select c.table_name as t, string_agg(format('%1$I = %1$I - $1::interval', c.column_name), ', ') as set from information_schema.columns c join information_schema.tables x using (table_schema, table_name)
  where c.table_schema = 'public' and x.table_type = 'BASE TABLE' and c.data_type = 'timestamp with time zone' and c.is_generated = 'NEVER' and c.table_name in ('customer_messages','order_attempts','order_lookup_attempts','order_outcome_events','order_quality_queue','order_status_events','order_tracking','owner_actions','owner_channel_log','owner_channel_orders','owner_channel_outbox','owner_order_moves','store_orders','support_case_events','support_cases') group by 1`)) as { t: string; set: string }[];

// ---- the stores: made-up products, prices and costs
const MK: Market[] = ["sa", "ae", "om", "eg", "iq"], A = "11111111-1111-4111-8111-111111111111", B = "22222222-2222-4222-8222-222222222222", C = "33333333-3333-4333-8333-333333333333";
const UNIT: Record<Market, number> = { sa: 100, ae: 100, om: 10, eg: 1000, iq: 20000 }, FREE: Record<Market, number> = { sa: 23900, ae: 15900, om: 24900, eg: 99900, iq: 59000 * 1000 }, FEE: Record<Market, number> = { sa: 2800, ae: 1900, om: 3000, eg: 10500, iq: 7000 * 1000 };
const row = (m: Market, id: string, slug: string, units: number) => ({ listing_id: id, slug, sku: "PRETEND-" + slug, list_price_minor: units * UNIT[m], sale_price_minor: null, quantity_offers: [] });
const rows = (m: Market) => [row(m, A, "a", 90), row(m, B, "b", 70), row(m, C, "c", 40)];
// An open store has stock control on (20270109090000): the pretend products have plenty at Taager.
await sql("update public.stock_rules set enabled = true where true"); await sql("insert into public.stock_counts(store_code, sku, pieces, likely, read_at) select st.code, 'PRETEND-' || k, 1000, 1000, now() from public.stores st, unnest(array['a', 'b', 'c']) k");
await sql("update public.stores set catalog_release_enabled = true, checkout_enabled = true");
await sql("update public.order_safety_rules set value = low");
const [{ user_id: OWNER }] = await sql("select user_id from public.dashboard_members limit 1") as [{ user_id: string }];
await sql("insert into public.dashboard_members(user_id, store_code) select $1::uuid, st.code from public.stores st on conflict do nothing", [OWNER]);

// ---- the pretend order site and the pretend Telegram
type SiteOrder = { id: number; store: Market; status: string; number: string; date_created_gmt: string; date_modified_gmt: string; [k: string]: Any };
const site: SiteOrder[] = []; let down = false, nextId = 700001;
const meta = (o: Any, k: string) => (o.meta_data ?? []).find((x: Any) => x.key === k)?.value;
const orderSite = (store: Market) => (async (u: string | URL, i?: RequestInit) => {
  if (down) throw Error("network"); const url = new URL(String(u)), id = Number(/orders\/(\d+)$/.exec(url.pathname)?.[1]);
  if (id) { const o = site.find((x) => x.id === id); if (!o) return Response.json({}, { status: 404 }); if (i?.method === "PUT") move(o, JSON.parse(String(i.body)).status); return Response.json(o); }
  if (String(url).includes("/wc-ym/")) return Response.json({ code: "rest_no_route" }, { status: 404 }); // a site without tools/connector/yawmiyati-orders.php
  if (i?.method !== "POST") return Response.json(url.searchParams.get("page") === "1" ? site.filter((o) => o.store === store) : []);
  const o = { ...JSON.parse(String(i.body)), id: nextId++, store, date_created_gmt: iso(), date_modified_gmt: iso() } as SiteOrder; o.number = String(o.id); site.push(o); return Response.json({ id: o.id });
}) as typeof fetch;
const move = (o: SiteOrder, status: string) => { o.status = status; o.date_modified_gmt = iso(); };
type Msg = { id: number; text: string; keys: { text: string; callback_data: string }[][] }; const chat = new Map<number, Msg>(); let mid = 1, upd = 1;
const pretendTelegram = (async (u: string | URL, i?: RequestInit) => {
  const method = String(u).split("/").pop(), b = i?.body ? JSON.parse(String(i.body)) : {}, text = String(b.text ?? "").replace(/<\/?b>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  if (new URL(String(u)).pathname.startsWith("/wp-json/")) { const id = Number(/orders\/(\d+)$/.exec(new URL(String(u)).pathname)?.[1]); return orderSite(site.find((o) => o.id === id)?.store ?? "sa")(u, i); }
  if (method === "getMe") return Response.json({ ok: true, result: { username: "PretendBot" } });
  if (method === "sendMessage") { const m = { id: mid++, text, keys: b.reply_markup?.inline_keyboard ?? [] }; chat.set(m.id, m); return Response.json({ ok: true, result: { message_id: m.id } }); }
  if (method === "editMessageText") { const m = chat.get(b.message_id)!; m.text = text; m.keys = b.reply_markup?.inline_keyboard ?? []; }
  return Response.json({ ok: true, result: true });
}) as typeof fetch;
const bot: ChannelDeps = { rpc, tg: telegram("1:pretend", pretendTelegram), now: () => NOW, fetch: pretendTelegram, posthog: null, woo: async () => ({ url: "https://ops.example", key: "k", secret: "s" }), email: null, aiKey: null, wait: async () => {} } as ChannelDeps;
const linked = await connect(bot, rpcAs(OWNER), "1:pretend", "https://x.example/hook");
await onUpdate(bot, { update_id: upd++, message: { message_id: mid++, chat: { id: 7, type: "private" }, from: { id: 7, first_name: "Owner" }, text: "/start " + linked.code } } as Any);
await rpcAs(OWNER)("owner_channel_switch", { p_what: "form", p_on: true });
const tap = async (m: Msg, label: RegExp) => { const k = m.keys.flat().find((x) => label.test(x.text)); if (!k) return false; await onUpdate(bot, { update_id: upd++, callback_query: { id: "q" + upd, from: { id: 7 }, data: k.callback_data, message: { message_id: m.id, chat: { id: 7, type: "private" }, text: m.text } } } as Any);
  if (/⚠️/.test(m.text)) await tap(m, /^Yes/); return true; };

// ---- what people write, in each country's words
type Line = "where" | "cancel" | "call" | "change" | "late" | "nothing" | "broken" | "wrong" | "missing" | "back" | "angry";
const LINES: Record<Market, Record<Line, string>> = {
  sa: { where: "وين طلبي؟", cancel: "ابي ألغي طلبي", call: "فاتتني مكالمتكم وأبي الطلب", change: "أبي أغيّر العنوان في طلبي إلى حي الملقا شارع أنس بن مالك", late: "طلبي تأخر كثير", nothing: "مكتوب تم التسليم وأنا ما استلمت شي", broken: "وصلني المنتج مكسور من الجنب وما يشتغل أبد", wrong: "وصلني منتج غير اللي طلبته، طلبت خلاط وجاني مصباح", missing: "الطلب ناقص، طلبت قطعتين ووصلتني قطعة وحدة بس", back: "أبي أرجّع المنتج غيّرت رأيي", angry: "أبي أكلم موظف، المندوب كان أسلوبه سيئ جدًا معي" },
  ae: { where: "وين طلبيتي؟", cancel: "أبا ألغي الطلب", call: "ما رديت على مكالمتكم وأبا الطلب", change: "أبا أغير العنوان في طلبي إلى البرشاء بناية رقم ١٢ شقة ٤", late: "الطلب تأخر وايد", nothing: "مكتوب تم التسليم وأنا ما وصلني شي", broken: "وصلني المنتج مكسور من تحت وما يشتغل أبدًا", wrong: "وصلني منتج غير اللي طلبته، طلبت خلاط وياني مصباح", missing: "الطلب ناقص، طلبت قطعتين ووصلتني قطعة وحدة بس", back: "أبا أرجع المنتج غيرت رأيي", angry: "أبا أكلم موظف، المندوب كان أسلوبه سيئ وايد وياي" },
  om: { where: "وين طلبي؟", cancel: "أبغى ألغي الطلب", call: "فاتتني مكالمتكم وأبغى الطلب", change: "أبغى أغير العنوان في طلبي إلى الخوير شارع الثقافة بيت رقم ٩", late: "الطلب تأخر واجد", nothing: "مكتوب تم التسليم وأنا ما وصلني شي", broken: "وصلني المنتج مكسور من الجنب وما يشتغل أبدًا", wrong: "وصلني منتج غير اللي طلبته، طلبت خلاط ووصلني مصباح", missing: "الطلب ناقص، طلبت قطعتين ووصلتني قطعة وحدة بس", back: "أبغى أرجع المنتج غيرت رأيي", angry: "أبغى أكلم موظف، المندوب أسلوبه سيئ واجد معي" },
  eg: { where: "فين طلبي؟", cancel: "عايز ألغي الأوردر", call: "فاتتني مكالمتكم وعايز الأوردر", change: "عايز أغير العنوان في طلبي لمدينة نصر شارع عباس العقاد عمارة ٥", late: "الأوردر اتأخر أوي", nothing: "مكتوب إنه اتسلم وأنا ماستلمتش حاجة", broken: "المنتج وصل مكسور من الجنب ومش شغال خالص", wrong: "وصلني منتج غير اللي طلبته، طلبت خلاط وجالي لمبة", missing: "الأوردر ناقص، طلبت قطعتين ووصلتني قطعة واحدة بس", back: "عايز أرجع المنتج غيرت رأيي", angry: "عايز أكلم موظف، المندوب كان أسلوبه وحش أوي معايا" },
  iq: { where: "وين طلبي؟", cancel: "أريد ألغي الطلب", call: "فاتتني مكالمتكم وأريد الطلب", change: "أريد أغير العنوان بطلبي للمنصور شارع ١٤ رمضان بيت رقم ٧", late: "الطلب هواي تأخر", nothing: "مكتوب تسلم وآني ما وصلني شي", broken: "وصلني المنتج مكسور من الجنب وما يشتغل أبد", wrong: "وصلني منتج غير اللي طلبته، طلبت خلاط وإجاني مصباح", missing: "الطلب ناقص، طلبت قطعتين ووصلتني قطعة وحدة بس", back: "أريد أرجع المنتج غيرت رأيي", angry: "أريد أحچي ويا موظف، المندوب أسلوبه كلش سيئ وياي" },
};
const FIRST: Record<"fee" | "gift" | "rule", Record<Market, string>> = {
  fee: { sa: "كم التوصيل؟", ae: "كم التوصيل؟", om: "كم سعر التوصيل؟", eg: "التوصيل بكام؟", iq: "شكد التوصيل؟" },
  gift: { sa: "أبي هدية لأمي", ae: "أبا هدية حق أمي", om: "أبغى هدية لأمي", eg: "عايز هدية لأمي", iq: "أريد هدية لأمي" },
  rule: { sa: "أقدر أرجع المنتج لو ما عجبني؟", ae: "أقدر أرجع المنتج إذا ما عيبني؟", om: "أقدر أرجع المنتج إذا ما ناسبني؟", eg: "ينفع أرجع المنتج لو معجبنيش؟", iq: "أكدر أرجع المنتج إذا ما عجبني؟" },
};

// ---- the 20 stories of each store. A day: what the order site says, what the customer writes, what the owner does with which case.
type Step = { day: number; site?: string; says?: Line; opens?: string | null; stranger?: true; owner?: [kind: string, step: string, amount?: "half"] };
type Story = { name: string; steps: (m: Market) => Step[]; lines?: Any[]; start?: "site_down" | "gives_up" | "held"; end: PublicStatus | "never_placed"; back?: "all" | "products" | "half" };
const anyReason = (m: Market) => m === "sa" || m === "ae", way = (last: Step[] = [], delivered = 4): Step[] => [{ day: 1, site: "confirmed" }, { day: 2, site: "shipped" }, { day: delivered, site: "delivered" }, ...last];
const STORIES: ((m: Market) => Story)[] = [
  () => ({ name: "arrives, the customer asks where it is", end: "delivered", steps: () => way([{ day: 3, says: "where" }]) }),
  () => ({ name: "a big basket with free delivery arrives", end: "delivered", lines: [{ kind: "item", listing_id: A, quantity: 3 }], steps: () => way() }),
  () => ({ name: "arrives, an angry customer wants a person", end: "delivered", steps: () => way([{ day: 5, says: "angry", opens: "" }, { day: 5, owner: ["*", "answered"] }, { day: 9, owner: ["*", "solved"] }]) }),
  () => ({ name: "call missed, the customer asks for a second call", end: "delivered", steps: () => [{ day: 1, site: "no-answer" }, { day: 1, says: "call", opens: "call_again" }, { day: 2, site: "confirmed" }, { day: 3, site: "shipped" }, { day: 5, site: "delivered" }] }),
  () => ({ name: "never answers the calls", end: "unreachable", steps: () => [{ day: 3, site: "no-answer" }] }),
  () => ({ name: "no news for four days, cancelled at Taager", end: "cancelled", steps: () => [{ day: 5, owner: ["stuck", "moving"] }, { day: 8, owner: ["stuck", "cancelled"] }] }),
  () => ({ name: "cancelled before it leaves", end: "cancelled", steps: () => [{ day: 0, says: "cancel", opens: "cancel" }, { day: 0, owner: ["cancel", "cancelled"] }, { day: 1, site: "cancelled" }] }),
  () => ({ name: "wants to cancel after it left, refuses it", end: "refused", steps: () => [{ day: 1, site: "confirmed" }, { day: 2, site: "shipped" }, { day: 2, says: "cancel", opens: "cancel" }, { day: 2, owner: ["cancel", "too_late"] }, { day: 4, site: "refused" }] }),
  () => ({ name: "changes the address before it leaves", end: "delivered", steps: () => way([{ day: 0, says: "change", opens: "change" }, { day: 0, owner: ["change", "solved"] }]) }),
  () => ({ name: "refused at the door without a word", end: "refused", steps: () => [{ day: 1, site: "confirmed" }, { day: 2, site: "shipped" }, { day: 4, site: "refused" }] }),
  () => ({ name: "late, the customer asks, it arrives", end: "delivered", steps: () => [{ day: 1, site: "confirmed" }, { day: 2, site: "shipped" }, { day: 3, says: "late", opens: "late" }, { day: 3, owner: ["late", "moving"] }, { day: 12, site: "delivered" }] }),
  () => ({ name: "late, nobody writes, lost on the way", end: "lost", steps: () => [{ day: 1, site: "confirmed" }, { day: 2, site: "shipped" }, { day: 12, owner: ["late", "lost"] }] }),
  () => ({ name: "marked delivered, never arrived, money back", end: "lost", back: "all", steps: () => way([{ day: 5, says: "nothing", opens: "lost_parcel" }, { day: 6, owner: ["lost_parcel", "lost"] }, { day: 8, owner: ["lost_parcel", "paid_all"] }]) }),
  () => ({ name: "broken, goes back, all money back", end: "returned", back: "all", steps: () => way([{ day: 5, says: "broken", opens: "damaged" }, { day: 5, owner: ["damaged", "taager"] }, { day: 7, owner: ["damaged", "agreed"] }, { day: 9, site: "returned" }, { day: 10, owner: ["damaged", "paid_all"] }]) }),
  () => ({ name: "wrong product, the products' money back", end: "delivered", back: "products", steps: () => way([{ day: 5, says: "wrong", opens: "wrong" }, { day: 6, owner: ["wrong", "agreed"] }, { day: 9, owner: ["wrong", "paid_products"] }]) }),
  () => ({ name: "one piece missing, its money back", end: "delivered", back: "half", lines: [{ kind: "item", listing_id: C, quantity: 2 }], steps: () => way([{ day: 5, says: "missing", opens: "missing_item" }, { day: 6, owner: ["missing_item", "agreed"] }, { day: 8, owner: ["missing_item", "paid_amount", "half"] }]) }),
  (m) => anyReason(m) ? { name: "changed their mind: 7 days in Saudi Arabia and UAE", end: "returned", back: "products", steps: () => way([{ day: 6, says: "back", opens: "return" }, { day: 6, owner: ["return", "agreed"] }, { day: 9, site: "returned" }, { day: 10, owner: ["return", "paid_products"] }]) }
    : { name: "changed their mind: not in Oman, Egypt, Iraq", end: "delivered", steps: () => way([{ day: 6, says: "back", opens: null }]) },
  (m) => m === "om" || m === "iq" ? { name: "the order site is down, the customer gives up", start: "gives_up", end: "never_placed", steps: () => [{ day: 0, owner: ["not_sent", "solved"] }] }
    : { name: "the order site is down, the second try works", start: "site_down", end: "delivered", steps: () => way() },
  (m) => m === "eg" || m === "iq" ? { name: "held for a joke name, the owner cancels it", start: "held", end: "cancelled", steps: () => [] }
    : { name: "held for an odd name, the owner sends it", start: "held", end: "delivered", steps: () => way() },
  () => ({ name: "Taager says two things, a stranger looks", end: "delivered", steps: () => way([{ day: 5, stranger: true }, { day: 6, site: "refused" }, { day: 7, owner: ["conflict", "solved"] }]) }),
];

// ---- one order
type Order = Story & { m: Market; n: number; id: string; phone: string; number: string; conv: Conversation; total: number; sub: number; talk: string[]; plan: Step[]; address: string; asked?: string };
const PHONE: Record<Market, (n: number) => string> = { sa: (n) => "05" + n, ae: (n) => "05" + n, om: (n) => "9" + String(n).slice(1), eg: (n) => "010" + n, iq: (n) => "0770" + String(n).slice(1) }, CITY: Record<Market, string> = { sa: "الرياض", ae: "دبي", om: "مسقط", eg: "القاهرة", iq: "بغداد" };
const orders: Order[] = MK.flatMap((m, a) => STORIES.map((f, n) => { const s = f(m), k = a * 20 + n; return { ...s, m, n, id: crypto.randomUUID(), phone: PHONE[m](21345678 + k * 7919), number: "", conv: NEW_CONVERSATION, total: 0, sub: 0, talk: [], plan: s.steps(m), address: `10.${a}.${n}.7` }; }));
const tell = async (o: Order, text: string, address = o.address, conv = o.conv, keep = true) => {
  const list = helperCatalogue(o.m), t = await converse(text, o.m, conv, { products: [], freeDeliveryMinor: FREE[o.m], page: null, listed: null, read: async (q) => ({ rows: assistantRows(q, o.m, list), stocked: true }), related: async (slug) => relatedView(list, slug).rows,
    lookup: async (f: LookupForm) => { const r = await lookupOrderStatus({ market: o.m, order_number: f.orderNumber, phone: f.phone }, { rpc, hashKey: KEY, address } as Any); return parseLookupAnswer(r.http, r.body, o.m, f.orderNumber); },
    formOn: async () => true, ordering: async () => true, now: () => NOW, id: () => crypto.randomUUID(),
    send: async (id, topic, d) => { const r = await saveCustomerMessage({ market: o.m, id, topic, ...d }, { rpc, hashKey: KEY, address }); return r.body.status === "saved" ? { state: "saved", ...(r.body.case ? { case: r.body.case } : {}) } : { state: r.body.status === "limited" ? "limited" : "failed" }; } });
  if (keep) { o.conv = t.conversation; o.talk.push("Customer: " + text, "Helper: " + t.message.text.replace(/\n/g, "\n        ") + (t.message.products?.length ? `  [${t.message.products.length} products]` : "")); }
  return t;
};
const who = (o: Order) => `${o.m} ${o.n + 1}. ${o.name}`;
const submit = async (o: Order) => submitOrder({ market: o.m, event_id: o.id, lines: o.lines ?? [{ kind: "item", listing_id: A, quantity: 1 }], form: { name: o.start === "held" ? "Mickey Mouse" : "سارة أحمد", phone: o.phone, city: CITY[o.m], address: "حي النخيل شارع 12", notes: "" }, destination: requiredRegions(o.m)[0], expected_total_minor: o.total },
  { rpc: async (fn: string, a: Any) => fn === "order_basket" ? { offers: { market: o.m, release: "owner_approved", free_delivery: { threshold_minor: FREE[o.m] }, bundles: [] }, catalog: rows(o.m).filter((r) => a.p_listing_ids.includes(r.listing_id)) } : rpc(fn, a), connector: wooConnector(() => ({ url: "https://ops.example", key: "k", secret: "s" }), orderSite(o.m)), hashKey: KEY, caller: o.address + "|x", address: o.address, robot: { secret: null, hosts: [], fetch } } as Any).then((r) => ({ http: r.http, ...(r.body as Any) }));
const minute = async () => { await rpc("owner_channel_collect", {}); await rpc("support_tick", {}); await onTick(bot, false); };
const caseOf = async (o: Order, kind: string) => (await sql(`select * from public.support_cases where store_code = $1 and order_number = $2 and state <> 'closed' ${kind === "*" ? "" : "and kind = '" + kind + "'"}`, [o.m, o.number]))[0];
const LABEL: Record<string, RegExp> = { solved: /^Solved/, answered: /^I answered/, taager: /Taager$/, cancelled: /^Cancelled/, too_late: /^Too late/, moving: /on its way/, lost: /^Lost/, agreed: /^Refund agreed/, paid_all: /^Paid back all/, paid_products: /^Paid back the products/ };
let byBot = 0, byPage = 0;

// ---- day 0: the first question, then the order
for (const o of orders) {
  const kind = (["fee", "gift", "rule"] as const)[o.n % 3]!, t = await tell(o, FIRST[kind][o.m]), copy = assistantCopy(o.m);
  ok(kind === "gift" ? (t.message.products?.length ?? 0) > 0 : t.message.text !== copy.dontKnow && (kind === "fee" ? /\d/.test(t.message.text) : anyReason(o.m) ? /7/.test(t.message.text) : /معيب|عيب|مختلف/.test(t.message.text)), who(o) + ": the first question is answered", t.message.text);
  // The total the page shows: the server's own quote.
  const q = await submit(o); o.total = q.quote?.total_minor; o.sub = (o.lines ?? [{ listing_id: A, quantity: 1 }]).reduce((s: number, l: Any) => s + rows(o.m).find((r) => r.listing_id === l.listing_id)!.list_price_minor * l.quantity, 0);
  ok(o.total === o.sub + (o.sub >= FREE[o.m] ? 0 : FEE[o.m]), who(o) + ": the total is the products and the published delivery fee", [o.total, o.sub]);
  down = o.start === "site_down" || o.start === "gives_up"; let r = await submit(o); down = false;
  if (o.start === "site_down" || o.start === "gives_up") { ok(r.status === "try_again", who(o) + ": the customer is told that the order was not placed", r); if (o.start === "site_down") { const soon = await submit(o); ok(soon.status === "try_again" && !site.some((x) => meta(x, "ym_order_number") === soon.order_number), who(o) + ": tapping at once again sends nothing twice", soon); await sql("update public.store_orders set created_at = created_at - interval '10 minutes', sending_until = sending_until - interval '10 minutes' where event_id = $1", [o.id]); r = await submit(o); } else { o.number = (await sql("select order_number from public.store_orders where event_id = $1", [o.id]))[0].order_number; await sql("update public.store_orders set created_at = $1::timestamptz - interval '10 minutes' where event_id = $2", [iso(), o.id]); continue; } }
  ok(r.status === "ok" && r.next === (o.start === "held" ? "review" : "call"), who(o) + ": the order is placed", r); o.number = r.order_number;
  ok((await submit(o)).order_number === o.number && site.filter((s) => meta(s, "ym_order_number") === o.number).length === 1, who(o) + ": a second tap makes no second order");
}
await sql("update public.store_orders set created_at = $1 where status <> 'failed'", [iso()]); await sql("update public.order_quality_queue set created_at = $1", [iso()]);
await minute();
for (const o of orders.filter((x) => x.start === "held")) { const cancel = o.end === "cancelled", m = [...chat.values()].findLast((x) => x.text.includes(o.number) && x.keys.length > 0);
  if (m) { byBot++; await tap(m, cancel ? /^Cancel/ : /Send to Taager/); } else { byPage++; await rpcAs(OWNER)("brain_order_queue_decide", { p_store: o.m, p_id: (await sql("select id from public.order_quality_queue where order_ref = $1", [o.number]))[0]?.id, p_decision: cancel ? "cancelled" : "released" }); } }
await minute(); await minute();

// ---- the days
const nightly = async () => { for (const m of MK) {
  const mine = site.filter((s) => s.store === m), rowsOf = (await Promise.all(mine.map((s) => normalizeWooOrder(s, MARKETS[m], DIALING[m], KEY)))).filter(Boolean);
  await rpc("order_tracking_upsert", { p_store: m, p_rows: rowsOf }); await syncOrderStatuses({ market: m, rpc, cursor: { read: async () => null, write: async () => {} }, woo: null, fixtureOrders: mine.filter((s) => s.date_modified_gmt === iso()), now: NOW });
} // Costs are private, so the profit of each pretend order is made up: a tenth of its products.
  await sql("update public.order_tracking t set profit_minor = o.subtotal_minor / 10 from public.store_orders o where (o.store_code, o.connector_order_id) = (t.store_code, t.woo_order_id) and t.profit_minor is null"); };
const LAST = 14; let mostOpen = 0;
for (let day = 0; day <= LAST; day++) {
  if (day) for (let part = 0; part < 4; part++) { await db.begin(async (tx) => { await tx.unsafe("set local session_replication_role = replica"); await tx.unsafe("update public.owner_channel_outbox set dedupe = dedupe || ':' || id where dedupe ~ '\\d{8,10}$' and dedupe !~ '^(case|order)'"); for (const t of aging) await tx.unsafe(`update public.${t.t} set ${t.set.replaceAll("$1::interval", "interval '6 hours'")}`); });
    for (const s of site) for (const k of ["date_created_gmt", "date_modified_gmt"] as const) s[k] = new Date(Date.parse(s[k]) - DAY / 4).toISOString(); if (part < 3) await minute(); }
  const today = orders.flatMap((o) => o.plan.filter((s) => s.day === day).map((s) => ({ o, s })));
  for (const { o, s } of today) if (s.site) move(site.find((x) => meta(x, "ym_order_number") === o.number)!, s.site);
  await nightly(); await sql("update public.order_tracking set updated_at = $1", [iso()]);
  for (const { o, s } of today) {
    const c = dialectOf(o.m).support;
    if (s.stranger) { const t1 = await tell(o, LINES[o.m].where, "10.9.9.9", NEW_CONVERSATION, false), t2 = await tell(o, o.number, "10.9.9.9", t1.conversation, false), t3 = await tell(o, PHONE[o.m](88765432), "10.9.9.9", t2.conversation, false); ok(t3.message.text.includes(c.notFound) && !t3.message.text.includes(o.number), who(o) + ": a stranger with the order number and another phone sees nothing", t3.message.text); }
    if (!s.says) continue;
    let t = await tell(o, LINES[o.m][s.says]);
    for (let i = 0; i < 4; i++) { const step = t.conversation.talk.step; if (step === "order") t = await tell(o, o.number); else if (step === "phone") t = await tell(o, o.phone); else if (step === "offer") t = await tell(o, "@case"); else if (step === "reason") t = await tell(o, "@mind"); else if (step === "facts") t = await tell(o, LINES[o.m][s.says]); else break; }
    if (t.conversation.talk.step === "contact") t = await tell(o, o.phone);
    const seen = t.message.text, made = /[A-Z]{2}-C\d{6}/.exec(seen)?.[0], open = s.opens === "" ? (await sql("select * from public.support_cases where number = $1", [made ?? ""]))[0] : await caseOf(o, s.opens || "*"); if (s.opens === "") o.asked = made;
    if (s.says === "where") ok(o.talk.at(-1)!.includes(o.number) && !open, who(o) + ": where is it: the recorded status, no case", seen);
    else if (s.opens === null) ok(!open && seen.includes(c.onlyFaulty), who(o) + ": the published rule is said, no case, no promise", seen);
    else ok(open && seen.includes(open.number) && (open.phone_matches || !open.order_number) && open.due_at, who(o) + ": one case, its number told, with a deadline", [seen, open?.kind]);
  }
  await minute();
  for (const { o, s } of today) if (s.owner) {
    const [kind, step, amount] = s.owner, c = kind === "*" ? (await sql("select * from public.support_cases where number = $1 and state <> 'closed'", [o.asked ?? ""]))[0] : await caseOf(o, kind); if (!ok(c, `${who(o)}: day ${day}: the owner has the case ${kind}`, await sql("select kind, state, outcome from public.support_cases where order_number = $1", [o.number]))) continue;
    const m = [...chat.values()].findLast((x) => x.text.includes(c.number) && x.keys.length > 0 && x.keys.flat().some((k) => LABEL[step]?.test(k.text)));
    if (m && !amount) { byBot++; await tap(m, LABEL[step]!); }
    else { byPage++; const r = await rpcAs(OWNER)<Any>("owner_case_step", { p_case: c.number, p_step: step, p_amount: amount ? o.sub / 2 / 10 ** MARKETS[o.m].minorDigits : null }); ok(r.done, `${who(o)}: day ${day}: ${step}`, r); }
    const after = (await sql("select state, outcome, due_at > $2::timestamptz as due from public.support_cases where id = $1", [c.id, iso()]))[0]; ok(after.state === "closed" || after.due, `${who(o)}: after "${step}" the case is closed or has a new deadline`, after);
  }
  await minute(); mostOpen = Math.max(mostOpen, (await sql("select count(*)::int as n from public.support_cases where state <> 'closed'"))[0].n);
  const lost = await sql("select number, kind from public.support_cases where state <> 'closed' and (due_at is null or (due_at <= $1::timestamptz - interval '1 day' and coalesce(reminded_at, told_at, '-infinity') < $1::timestamptz - interval '2 days'))", [iso()]); ok(!lost.length, `day ${day}: no late case without a reminder`, lost);
}

// ---- the end of every order
const totals: Record<Market, number> = { sa: 0, ae: 0, om: 0, eg: 0, iq: 0 }, table = new Map<string, { end: string; stores: string[]; paid: string }>();
for (const o of orders) {
  const c = dialectOf(o.m).support, open = await sql("select kind, state from public.support_cases where store_code = $1 and order_number = $2 and state <> 'closed'", [o.m, o.number]); ok(!open.length, who(o) + ": nothing is left open", open);
  const back = Number((await sql("select coalesce(sum(refund_minor), 0)::bigint as n from public.support_cases where store_code = $1 and order_number = $2", [o.m, o.number]))[0].n), want = o.back === "all" ? o.total : o.back === "products" ? o.sub : o.back === "half" ? o.sub / 2 : 0; ok(back === want, who(o) + ": the right money went back", [back, want]);
  const tr = (await sql("select t.status, t.profit_minor from public.order_tracking t join public.store_orders s on (s.store_code, s.connector_order_id) = (t.store_code, t.woo_order_id) where s.order_number = $1 and s.store_code = $2", [o.number, o.m]))[0];
  const seen = parseOrderStatus(await rpc("public_order_status", { p_store: o.m, p_order_number: o.number, p_event_id: o.id }), o.m, o.number);
  ok(o.end === "never_placed" ? !tr && !seen : tr?.status === o.end && seen?.status === o.end, who(o) + ": it ends as " + o.end + ", on the customer's page too", [tr?.status, seen?.status]);
  o.conv = NEW_CONVERSATION; await tell(o, LINES[o.m].where); await tell(o, o.number); const t = await tell(o, o.phone);
  const [a, z] = o.end === "never_placed" ? [c.notFound, ""] : c.status[o.end](o.number, "§").split(/ \S+ §|§/); ok(t.message.text.includes(a!) && t.message.text.includes(z ?? ""), who(o) + ": the helper says how it ended", t.message.text);
  // Our profit counts only for an order that was delivered and whose products were not paid back.
  if (o.end === "delivered" && o.back !== "products") totals[o.m] += Number(tr.profit_minor);
  const e = table.get(o.name) ?? { end: o.end.replace("_", " "), stores: [], paid: o.end === "delivered" || o.end === "returned" || o.back ? (o.back === "all" ? "paid, all back" : o.back === "products" ? "paid, products back" : o.back === "half" ? "paid, half back" : "paid") : "nothing paid" }; e.stores.push(o.m); table.set(o.name, e);
}
const desk = async () => (await rpcAs(OWNER)<Any>("owner_desk", {})).stores as Any[], perUsd = Object.fromEntries((await sql("select code, public.reporting_per_usd(code)::float as r from public.stores")).map((r) => [r.code, r.r]));
for (const s of await desk()) { const usd = totals[s.store as Market] / 10 ** MARKETS[s.store as Market].minorDigits / perUsd[s.store]; ok(Math.abs(s.expected_usd - usd) < 0.02 && s.on_way_orders === 0 && s.refunds_open === 0, `${s.store}: money expected is the profit of the orders that stayed sold`, [s.expected_usd, usd, s.on_way_orders]); await rpcAs(OWNER)("owner_payout_write", { p_store: s.store, p_usd: s.expected_usd, p_day: iso().slice(0, 10) }).catch((e: Error) => ok(false, s.store + ": the payout is written", e.message)); }
for (const s of await desk()) ok(Math.abs(s.expected_usd) < 0.02 && s.received_usd > 0, `${s.store}: after the payout nothing is expected any more`, s);
await minute(); const left = await sql("select number, kind, state from public.support_cases where state <> 'closed'"); ok(!left.length, "no case is open at the end", left);
ok(![...chat.values()].some((m) => /سارة|حي النخيل/.test(m.text)), "no name and no address in Telegram");
ok(!orders.some((o) => /تاجر|taager/i.test(o.talk.join("\n"))), "the supplier is never named to a customer");

const at = process.argv.indexOf("--talks"); if (at > 0) for (const o of orders.filter((x) => x.m === (process.argv[at + 1] ?? "sa"))) console.log(`\n== ${who(o)} ==\n${o.talk.join("\n")}`);
const cases = (await sql("select count(*)::int as n, count(distinct number)::int as d from public.support_cases"))[0];
console.log("\nStory".padEnd(56) + "Ends as".padEnd(14) + "Money".padEnd(22) + "Stores"); for (const [n, e] of table) console.log(n.padEnd(55) + e.end.padEnd(14) + e.paid.padEnd(22) + e.stores.join(" "));
console.log(`\n${orders.length} orders, ${cases.n} cases (at most ${mostOpen} open at once), ${chat.size} Telegram messages; the owner decided ${byBot} by Telegram and ${byPage} on the owner page.`);
await db.end(); await admin.unsafe(`drop database if exists ${DB}`); await admin.end();
if (problems.length) { console.error(`\nFAILED: ${problems.length} of ${checks}\n` + problems.join("\n")); process.exit(1); }
console.log(`PASSED: ${checks} checks`); process.exit(0);
