// Two made-up Taager syncs in each of the five stores, end to end: the sync button's file, the owner page's import, the
// database's own guards, the work after a sync (learn/after-sync.ts), the deal list, the daily offers and the one Telegram message.
// It runs in a throw-away copy of the local test database (scripts/local-db/run.sh up). No network, no secret, made-up figures.
//   bun scripts/taager-deals-sim.ts                runs the checks
//   bun scripts/taager-deals-sim.ts --out <file>   also writes the messages (JSON) for scripts/taager-deals-shots.cjs
import { SQL } from "bun";
import { writeFileSync } from "node:fs";
import { afterSync } from "../supabase/functions/_shared/learn/after-sync.ts";
import { loadMarketStrict } from "../supabase/functions/_shared/brain/taager-facts.ts";
import { dailyProfit, type DailyFacts } from "../supabase/functions/_shared/brain/daily-offers.ts";
import type { Db } from "../supabase/functions/_shared/brain/db.ts";
import type { Market } from "../supabase/functions/_shared/brain/markets.ts";
import { render, dayMessage, type Item, type Todo } from "../supabase/functions/_shared/channel/messages.ts";
import { importTaagerSync, parseTaagerFile, syncNotNeeded, taagerImportClient } from "../src/lib/store/taager-import.ts";
import { preparePlaces, prepareSections, taagerPagesClient } from "../src/lib/store/taager-pages.ts";

const PORT = process.env.YAW_PGPORT ?? "54329", base = `postgres://postgres@127.0.0.1:${PORT}/`, DB = "taager_deals_sim";
const admin = new SQL(base + "postgres", { max: 1 });
await admin.unsafe(`drop database if exists ${DB} with (force)`); await admin.unsafe(`create database ${DB} template yawmiyati`);
const db = new SQL(base + DB, { max: 4 }), sql = (q: string, v: unknown[] = []) => db.unsafe(q, v) as Promise<Record<string, any>[]>;
let checks = 0; const ok = (yes: unknown, what: string, seen?: unknown) => { checks++; if (!yes) { console.error("FAILED: " + what, seen === undefined ? "" : JSON.stringify(seen, null, 1).slice(0, 2500)); process.exit(1); } };
const STORES = ["sa", "ae", "om", "eg", "iq"] as const, COUNTRY = { sa: "SAU", ae: "ARE", om: "OMN", eg: "EGY", iq: "IRQ" } as const, DIGITS = { sa: 2, ae: 2, om: 3, eg: 2, iq: 3 } as const, USD = { sa: 3.75, ae: 3.6725, om: 0.3845, eg: 48, iq: 1310 } as const;

// ---- the database as the service role and as the signed-in owner
const call = async <T>(fn: string, args: Record<string, unknown>, who?: string): Promise<T> => db.begin(async (tx) => {
  if (who) { await tx.unsafe("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [who, JSON.stringify({ sub: who, role: "authenticated" })]); }
  const keys = Object.keys(args), v = keys.map((k) => (args[k] !== null && typeof args[k] === "object" ? JSON.stringify(args[k]) : args[k]));
  const types = await tx.unsafe("select unnest(proargnames[1:pronargs]) as n, unnest(proargtypes::oid[])::regtype::text as t from pg_proc where proname = $1 and pronamespace = 'public'::regnamespace", [fn]) as { n: string; t: string }[], of = new Map(types.map((x) => [x.n, x.t]));
  const cast = (k: string, i: number) => { const t = of.get(k) ?? "text"; return t.endsWith("[]") ? `(select coalesce(array_agg(x), '{}') from jsonb_array_elements_text($${i + 1}::text::jsonb) x)::${t}` : `$${i + 1}::text::${t}`; };
  const from = `public.${fn}(${keys.map((k, i) => `${k} => ${cast(k, i)}`).join(", ")})`;
  const set = (await tx.unsafe("select proretset from pg_proc where proname = $1 and pronamespace = 'public'::regnamespace limit 1", [fn]) as { proretset: boolean }[])[0]?.proretset;
  const r = await tx.unsafe(set ? `select coalesce(jsonb_agg(to_jsonb(x)), '[]')::text as v from ${from} x` : `select to_jsonb(${from})::text as v`, v.map((x) => (x === null || x === undefined ? null : String(x)))) as { v: string | null }[];
  return (r[0]?.v ? JSON.parse(r[0].v) : null) as T;
}) as Promise<T>;
const select = async <T>(table: string, query: string): Promise<T[]> => {
  const p = new URLSearchParams(query), where: string[] = [], v: unknown[] = []; let order = "", limit = "", cols = "*";
  for (const [k, x] of p) {
    if (k === "select") cols = x; else if (k === "limit") limit = ` limit ${Number(x)}`; else if (k === "order") order = " order by " + x.split(",").map((o) => o.split(".").join(" ")).join(", ");
    else { const col = k.includes("->>") ? k.replace(/->>(\w+)/, "->>'$1'") : k, eq = /^eq\.(.*)$/s.exec(x), inn = /^in\.\((.*)\)$/s.exec(x);
      if (eq) { v.push(eq[1]); where.push(`(${col})::text = $${v.length}`); } else if (inn) { v.push(JSON.stringify(inn[1]!.split(",").map((s) => s.replace(/^"|"$/g, "")))); where.push(`(${col})::text in (select jsonb_array_elements_text($${v.length}::text::jsonb))`); } else throw Error("filter not understood: " + k + "=" + x); }
  }
  const r = await sql(`select coalesce(jsonb_agg(to_jsonb(x)), '[]')::text as v from (select ${cols} from public.${table}${where.length ? " where " + where.join(" and ") : ""}${order}${limit}) x`, v);
  return JSON.parse(r[0]!["v"]);
};
const service = { select, rpc: <T>(fn: string, args: Record<string, unknown>) => call<T>(fn, args ?? {}) } as unknown as Db;
const owner = async (s: string) => (await sql("select user_id::text as u from public.dashboard_members where store_code = $1 limit 1", [s]))[0]!["u"] as string;
const asOwner = (u: string) => (async (url: string | URL | Request, init?: RequestInit) => {
  try { return Response.json(await call(String(url).split("/").pop()!, JSON.parse(String(init?.body)), u)); } catch (e) { return Response.json({ message: String((e as Error).message).replace(/^.*ERROR:\s*/, "") }, { status: 400 }); }
}) as unknown as typeof fetch;

// ---- made-up products, in US dollars: price, Taager's cost and lowest price
type P = { key: string; price: number; cost: number; min: number; max?: number; name: string; cat: string; stock?: string; sale?: { price: number; cost: number; days: number }; tiers?: number[]; items?: number; ours: boolean; video?: boolean; rate?: number; made?: string };
const p = (key: string, name: string, price: number, cost: number, min: number, more: Partial<P> = {}): P => ({ key, name, price, cost, min, cat: "kitchen", ours: true, stock: "from_200_to_210", ...more });
const BASE: P[] = [
  p("UP", "غلاية ماء كهربائية", 25, 13, 18), p("LOST", "محمصة خبز", 25, 13, 18), p("DOWN", "خلاط يدوي", 26, 15, 18, { video: true, rate: 0.8 }), p("SALE", "مقلاة هواء صغيرة", 30, 16, 20, { video: true, rate: 0.85 }),
  p("ENDS", "ميزان مطبخ رقمي", 28, 15, 19, { sale: { price: 16, cost: 11, days: 20 } }), p("SHORT", "مطحنة قهوة", 28, 15, 19, { sale: { price: 16, cost: 11, days: 20 } }), p("SET", "طقم علب حفظ الطعام", 29, 15.5, 19, { items: 1 }), p("GONE", "رف توابل دوار", 24, 13, 16, { cat: "organize" }),
  p("LAST", "منظم أدراج", 24, 13, 16, { cat: "organize" }), p("BACK", "ممسحة دوارة", 27, 14.5, 18, { cat: "cleaning", stock: "0" }), p("CEIL", "مصباح مكتب", 30, 16, 20, { cat: "home", max: 40 }), p("FLAT", "ساعة حائط", 26, 14, 17, { cat: "home" }),
  p("WEAK", "مرآة مضيئة", 27, 14.5, 17, { cat: "beauty" }), p("QUIET", "فرشاة تنظيف", 27, 14.5, 17, { cat: "cleaning" }), p("TIER", "كوب حراري", 24, 13, 15, { tiers: [2, 3] }), p("OTHER", "سماعة حمام", 24, 13, 15, { ours: false }), p("MORE", "حامل هاتف", 22, 12, 15, { ours: false }),
];
const change = (list: P[], edits: Record<string, Partial<P> | null>, add: P[] = []): P[] => [...list.flatMap((x) => (edits[x.key] === null ? [] : [{ ...x, ...(edits[x.key] ?? {}) }])), ...add];
// The first sync: a cost up, a cost far up, a cost down, a sale starting, a bundle changed, a product gone, nearly out, back in stock, a maximum down.
const ONE = change(BASE, { UP: { cost: 20, min: 27 }, LOST: { cost: 29, min: 30, max: 30.5 }, DOWN: { cost: 9, min: 14 }, SALE: { sale: { price: 15, cost: 11, days: 12 } }, SET: { items: 4 }, GONE: null, LAST: { stock: "less_than_10" }, BACK: { stock: "more_than_1000" }, CEIL: { max: 28 }, OTHER: { sale: { price: 11, cost: 6, days: 9 } } }, [p("NEW", "مروحة مكتب", 24, 9, 15, { ours: false })]);
// The second one is half a file: a sale ended early, another cut short, a cost up again. What it does not hold is not gone.
const TWO = change(ONE, { ENDS: { sale: undefined }, SHORT: { sale: { price: 16, cost: 11, days: 1 } }, DOWN: { cost: 24, min: 25 } }).filter((x) => ["ENDS", "SHORT", "DOWN", "UP", "SALE", "FLAT"].includes(x.key));

const NAMES: Record<string, string> = { sa: "مقلاة هواء صغيرة", ae: "مكواة بخار محمولة", om: "مبخرة كهربائية", eg: "شفاط يدوي للسيارة", iq: "مدفأة مكتب صغيرة" };
const called = (s: string, x: P) => (x.key === "SALE" ? NAMES[s]! : x.name);
const sku = (s: string, key: string) => `${s.toUpperCase()}SIM${key}`, u = (s: Market) => USD[s] * 10 ** DIGITS[s];
const money = (s: Market, usd: number) => { const step = s === "iq" ? 250 : s === "om" ? 0.1 : 1; return Math.round((usd * USD[s]) / step) * step; };
const minor = (s: Market, usd: number) => Math.round(money(s, usd) * 10 ** DIGITS[s]);
const id = (s: string, key: string) => 910000000 + STORES.indexOf(s as Market) * 1000 + [...BASE.map((x) => x.key), "NEW"].indexOf(key);
const T0 = Date.now(), at = (hours: number) => new Date(T0 + hours * 3600_000).toISOString(), local = (days: number) => at(days * 24).slice(0, 19);
const picture = (n: number) => `https://media.taager.com/${String(n).padStart(8, "0")}-1111-4111-8111-111111111111.jpg`;
function block(s: Market, list: P[], from: number, broken = false) {
  const listing: unknown[] = [], details: Record<string, unknown> = {};
  for (const x of list) {
    const m = (v: number) => money(s, v), fin = { price: m(x.min), originalPrice: m(x.cost), profit: +(m(x.min) - m(x.cost)).toFixed(3), ...(x.max ? { pricingRange: { min: m(x.min), max: m(x.max) } } : {}) }, n = id(s, x.key), type = x.items ? "bundle" : "product";
    listing.push({ sku: sku(s, x.key), productId: n, variantId: n, name: called(s, x), type, isPrimary: true, financials: fin, stockAvailability: { stockBucket: x.stock, status: x.stock === "0" ? "not_available" : "available" } });
    details[n] = { productId: n, name: called(s, x), country: COUNTRY[s], type, active: true, variants: [{ sku: sku(s, x.key), availability: x.stock === "0" ? "not_available" : "available", merchantInfo: { orderable: true }, images: [picture(n)], videos: [], description: "وصف", attributes: [],
      analytics: { confirmationRate: x.rate ?? 0, deliveryRate: x.rate ?? 0 }, ...(x.items ? { bundleItems: [{ sku: "PART1", productId: 1, quantity: x.items }] } : {}),
      financials: { ...fin, tieredPricing: [{ quantity: 1, price: fin.price, profit: fin.profit }, ...(x.tiers ?? []).map((q) => ({ quantity: q, price: m(x.min * q * 0.9), profit: +(m(x.min * q * 0.9) - m(x.cost * q * 0.85)).toFixed(3) }))],
        discounts: x.sale ? [{ type: "sale", price: m(x.sale.price), profit: +(m(x.sale.price) - m(x.sale.cost)).toFixed(3), startsAt: local(-2), expiresAt: local(x.sale.days) }] : [] } }] };
  }
  return { market: s, country: COUNTRY[s], mode: "full", started_at: at(from), finished_at: at(from + 0.01), complete: !broken, listing, details, alternatives: {}, errors: broken ? [{ page: 2, status: "network" }] : [] };
}
const file = (list: P[], from: number, broken = false) => ({ source: "taager-merchant-sync", version: 9, created_at: at(from), countries: STORES.map((s) => block(s, list, from, broken)),
  sections: Object.fromEntries(STORES.map((s) => [s, { best_seller: { skus: [sku(s, "DOWN"), ...(from > -5 ? [sku(s, "SALE")] : [])], read_at: at(from) }, "list:weekend-offers": { skus: [sku(s, "SALE"), sku(s, "OTHER")], read_at: at(from) }, "list:offers": { state: "read", pages: 2, complete: true, prices: {}, skus: [sku(s, "SALE"), sku(s, "DOWN")], read_at: at(from) }, "list:second-in-placement": { state: s === "om" ? "missing" : "empty", complete: true, skus: [], read_at: at(from) } }])),
  places: Object.fromEntries(STORES.map((s) => [s, [{ path: `/${s}/explore/products/weekend-offers`, kind: "offers", name: "عروض نهاية الأسبوع", products: 2 }, { path: `/${s}/login/token`, kind: "page", name: "no", products: 0 }]])) });
const send = async (f: ReturnType<typeof file>) => Promise.all(parseTaagerFile(f as never).map(async (b) => {
  const who = await owner(b.market), request = asOwner(who), client = taagerImportClient("https://sim.example", "k", "t", request), pages = taagerPagesClient("https://sim.example", "k", "t", request);
  let note: string | null = null; try { await importTaagerSync(client, b, b.complete === true, () => {}, async () => {}); } catch (e) { note = syncNotNeeded(e); if (!note) throw e; }
  if (!note) { for (const x of prepareSections(f).filter((x) => x.market === b.market)) await pages.importSections(x); for (const x of preparePlaces(f).filter((x) => x.market === b.market)) await pages.importPlaces(x); }
  return { store: b.market as Market, note };
}));

// ---- the stores as they are before: published, pictures approved, at the same price for 40 days, open for 60
await send(file(BASE, -6));
await sql("update public.taager_sync_batches set handled_at = now(), reported_at = now()");
await sql("update public.brain_settings set daily_loop_enabled = true, reprices_by_rules = true, daily_offers_by_rules = true, offers_by_rules = true");
await Promise.all(STORES.map(async (s) => {
  const r = (await sql("insert into public.brain_runs(store_code, stage, status) values ($1, 'review', 'awaiting_review') returning id::text", [s]))[0]!["id"], who = await owner(s);
  for (const [i, x] of BASE.filter((y) => y.ours).entries())
    await sql(`insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values ($1::uuid, $2, $3, $3, $4, $5, 'selected', 8, $6::text::jsonb, $7::text::jsonb, 'approved')`,
      [r, s, id(s, x.key), x.name, x.items ? "bundle" : "single", JSON.stringify({ state: "priced", price_minor: minor(s, x.price) }), JSON.stringify({ title: called(s, x), description: "وصف.", image_alt: ["صورة"], category: x.cat, seo: { slug: `sim-${x.key.toLowerCase()}-${i}` }, issues: [] })]);
  // The bundle's stock-out product is published while it is in stock, then runs out.
  await sql("update public.taager_catalog set listing = jsonb_set(listing, '{stockAvailability}', '{\"stockBucket\": \"from_200_to_210\", \"status\": \"available\"}'), detail = jsonb_set(detail, '{variant,availability}', '\"available\"') where market = $1 and sku = $2", [s, sku(s, "BACK")]);
  const pub = await call<{ published: number }>("brain_publish_approved", { p_store: s, p_run: r }, who).catch(async () => call<{ published: number }>("brain_publish_approved", { p_store: s, p_run_id: r }, who)); ok(Number(pub.published) === 15, `${s}: 15 products published`, pub);
  await sql("update public.taager_catalog set listing = jsonb_set(listing, '{stockAvailability}', '{\"stockBucket\": \"0\", \"status\": \"not_available\"}'), detail = jsonb_set(detail, '{variant,availability}', '\"not_available\"') where market = $1 and sku = $2", [s, sku(s, "BACK")]);
  await call("brain_set_release", { p_store: s, p_enabled: true }, who).catch(async () => { await sql("update public.store_commerce_facts set store_code = store_code"); });
}));
await sql("alter table public.brain_listings disable trigger user");
await sql("update public.brain_listings set price_since = now() - interval '40 days', not_featured = false, extras = extras || jsonb_build_object('main_picture_ok', media->0->>'id') where sku like '%SIM%' and sku not like '%SIMWEAK' and sku not like '%SIMQUIET'");
await sql("update public.brain_listings set price_since = now() - interval '40 days', not_featured = sku like '%SIMQUIET', extras = case when sku like '%SIMQUIET' then extras || jsonb_build_object('main_picture_ok', media->0->>'id') else extras end where sku like '%SIMWEAK' or sku like '%SIMQUIET'");
await sql("alter table public.brain_listings enable trigger user");
for (const s of STORES) await sql("insert into public.catalog_release_log(store_code, enabled, changed_by, changed_at) values ($1, true, $2::uuid, now() - interval '60 days')", [s, await owner(s)]);
const state = async (s: Market) => new Map((await sql("select st.sku, st.hidden_reason, b.price_minor::bigint as price, b.listing_id::text as id from public.brain_listing_state($1) st join public.brain_listings b on (b.store_code, b.listing_id) = ($1, st.listing_id)", [s])).map((r) => [String(r["sku"]).slice(5), { hidden: r["hidden_reason"] as string | null, price: Number(r["price"]), id: r["id"] as string }]));

// ---- nothing a customer can put in a basket loses, at Taager's full cost
const facts = async (s: Market) => { const f = (await select<Record<string, any>>("store_commerce_facts", `select=*&store_code=eq.${s}`))[0]!; return { fee: Number(f["delivery_fee_minor"]), daily: { vat_added_profit_bps: Number(f["vat_added_profit_bps"]), margin_floor_minor: Number(f["margin_floor_minor"]), undelivered_cost_minor: Number(f["undelivered_cost_minor"]) } as DailyFacts }; };
let baskets = 0;
async function basketsHold(s: Market, when: string, mayEarnLess = false) {
  const f = await facts(s), costs = (await sql("select listing_id::text as id, title, price_minor::bigint as price, cost_minor::bigint as cost, floor_minor::bigint as floor from public.store_listing_costs($1) where visible", [s])), offers = await call<Record<string, any>>("public_store_offers", { p_store: s });
  const live = await sql("select listing_id::text as id, price_minor::bigint as price from public.store_daily_live($1)", [s]), standing = await sql("select kind, listing_id::text as id, quantity, price_minor::bigint as price, items from public.store_offer_state($1) where status = 'approved' and problem is null", [s]);
  const from = offers["free_delivery"]?.["threshold_minor"] ?? Infinity, none = { ...f.daily, undelivered_cost_minor: 0 } as DailyFacts;
  type Line = { name: string; pays: number; earns: number }; const lines: Line[] = [];
  for (const c of costs) {
    const cost = Number(c["cost"]), floor = Number(c["floor"]), day = live.find((d) => d["id"] === c["id"]), one = Number(day?.["price"] ?? c["price"]);
    const single = dailyProfit(one, cost, floor, none) - f.daily.undelivered_cost_minor;
    if (!mayEarnLess) ok(single >= f.daily.margin_floor_minor && single >= one * 0.125 - 1, `${s} ${when}: ${c["title"]} earns the floor and 12.5%`, { one, cost, floor, single });
    for (let q = 1; q <= 6; q++) { lines.push({ name: `${q} × ${c["title"]}`, pays: one * q, earns: dailyProfit(one, cost, floor, none) * q }); }
    for (const o of standing.filter((o) => o["kind"] === "quantity" && o["id"] === c["id"])) { const q = Number(o["quantity"]), pays = Number(o["price"]); lines.push({ name: `offer ${q} × ${c["title"]}`, pays, earns: dailyProfit(pays, cost * q, floor * q, none) }); }
  }
  for (const o of standing.filter((o) => o["kind"] === "bundle")) { const parts = (o["items"] as { listing_id: string; quantity: number }[]).map((i) => ({ c: costs.find((c) => c["id"] === i.listing_id), q: Number(i.quantity) })); if (parts.some((x) => !x.c)) continue;
    const pays = Number(o["price"]); lines.push({ name: "set", pays, earns: dailyProfit(pays, parts.reduce((n, x) => n + Number(x.c!["cost"]) * x.q, 0), parts.reduce((n, x) => n + Number(x.c!["floor"]) * x.q, 0), none) }); }
  const check = (b: Line[]) => { baskets++; const pays = b.reduce((n, l) => n + l.pays, 0), earns = b.reduce((n, l) => n + l.earns, 0) - f.daily.undelivered_cost_minor - (pays >= from ? f.fee : 0); if (earns < 0) ok(false, `${s} ${when}: a basket loses`, { b, pays, earns, from }); };
  for (let i = 0; i < lines.length; i++) { check([lines[i]!]); for (let j = i; j < lines.length; j++) { check([lines[i]!, lines[j]!]); if (j % 3 === 0) for (let k = j; k < lines.length; k += 5) check([lines[i]!, lines[j]!, lines[k]!]); } }
  checks++;
}

// ---- after a sync: the scheduler hands over one store at a time, then one message
const later = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
async function work(): Promise<{ order: Market[]; message: Item }> {
  const order: Market[] = [];
  ok((await call("taager_after_sync_take", {})) === null, "a sync still arriving is left alone for two minutes");
  for (;;) {
    const j = await call<{ store: Market; batch: string } | null>("taager_after_sync_take", { p_now: later(3) }); if (!j) break;
    ok((await call("taager_after_sync_take", { p_now: later(4) })) === null, "one store at a time");
    if (!order.length) { // The function dies: five minutes later the same store is taken again.
      const again = await call<{ store: Market } | null>("taager_after_sync_take", { p_now: later(9) }); ok(again, "a dead run is taken up again"); if (again!.store !== j.store) ok(false, "the same store again", again);
    }
    const r = await afterSync(service, j.store, (await loadMarketStrict(service, j.store)).m, j.batch); order.push(j.store);
    ok(r.report && Object.keys(r.steps).length === 6, `${j.store}: six steps`, r); ok((r.steps["price_audit"] as { flagged: number }).flagged === 0, `${j.store}: the price audit has no flag`, (await sql("select result from public.price_audits where store_code = $1 order by 1 desc limit 1", [j.store]).catch(() => [r.steps])));
    ok((await afterSync(service, j.store, (await loadMarketStrict(service, j.store)).m, j.batch)).report === null, "done is done");
  }
  ok((await call("taager_sync_report", {})) === null, "the message waits until the whole sync is in");
  const n = await call<number>("taager_sync_report", { p_now: later(6) }); ok(n, "one message", await sql("select * from public.taager_sync_batches where reported_at is null"));
  ok((await call("taager_sync_report", { p_now: later(7) })) === null, "once");
  const o = (await sql("select kind, payload from public.owner_channel_outbox where id = $1", [n]))[0]!;
  return { order, message: { id: 1, via: "telegram", kind: o["kind"], store: null, payload: o["payload"], chat: 1 } };
}
const kinds = async (s: Market, hours = 1) => { const m: Record<string, string[]> = {}; for (const r of await sql("select sku, kind from public.taager_changes where market = $1 and at > now() - make_interval(hours => $2) order by id", [s, hours])) (m[r["kind"]] ??= []).push(String(r["sku"]).slice(5)); return m; };
const daily = (s: Market) => sql("select o.offer_day - public.store_day($1) as day, right(b.sku, -5) as key, o.status, o.problem, o.price_minor::bigint as price, o.regular_minor::bigint as regular, o.was_price_minor, o.meta from public.store_daily_offer_state($1, public.store_day($1), public.store_day($1) + 7) o join public.brain_listings b on b.listing_id = o.listing_id and b.store_code = $1 order by 1, o.position", [s]);

console.time("first sync"); await sql("delete from public.taager_changes");
const before = new Map(await Promise.all(STORES.map(async (s) => [s, await state(s)] as const)));
for (const s of STORES) { const b = before.get(s)!; ok(b.get("UP")!.hidden === null && b.get("BACK")!.hidden === "out_of_stock", `${s}: the shop before`, [...b]); await basketsHold(s, "before"); }
await send(file(ONE, -3));
// Before anything is worked out: what no longer fits is already off the shelf.
for (const s of STORES) {
  const st = await state(s), h = (k: string) => st.get(k)!.hidden;
  ok(h("UP") === "under_supplier_minimum", `${s}: a cost up hides the old price at once`, [...st]); ok(["under_supplier_minimum", "below_supplier_cost", "margin_below_floor"].includes(h("LOST")!), `${s}: far up too`, h("LOST"));
  ok(h("CEIL") === "over_supplier_maximum", `${s}: over the new maximum`, h("CEIL")); ok(h("SET") === "bundle_contents_changed", `${s}: a changed bundle`, h("SET")); ok(h("GONE") === "missing_from_catalogue", `${s}: gone`, h("GONE")); ok(h("BACK") === null && h("DOWN") === null && h("SALE") === null, `${s}: the rest is shown`, [...st]);
  await basketsHold(s, "right after the first sync");
  const k = await kinds(s), has = (kind: string, key: string) => ok(k[kind]?.includes(key), `${s}: ${kind} ${key}`, k);
  has("cost_up", "UP"); has("minimum_up", "UP"); has("cost_up", "LOST"); has("cost_down", "DOWN"); has("minimum_down", "DOWN"); has("maximum_down", "CEIL"); has("sale_started", "SALE"); has("sale_started", "OTHER"); has("contents_changed", "SET"); has("gone", "GONE"); has("nearly_out", "LAST"); has("back_in_stock", "BACK"); has("new_product", "NEW"); has("new_best_seller", "SALE");
  ok(!k["cost_up"]!.includes("FLAT") && k["gone"]!.length === 1 && !(k["new_product"] ?? []).includes("FLAT"), `${s}: nothing else is said to have changed`, k);
  const pl = await sql("select path, kind, name from public.taager_places where market = $1", [s]); ok(pl.length === 1 && pl[0]!["kind"] === "offers", `${s}: the offers page is noted, the login page never`, pl);
}
const first = await work(); ok(first.order.length === 5 && new Set(first.order).size === 5, "all five stores", first.order);
for (const s of STORES) {
  const st = await state(s), deals = await call<Record<string, any>[]>("brain_deal_list", { p_store: s }), keys = deals.map((d) => String(d["sku"]).slice(5));
  ok(st.get("UP")!.hidden === null && st.get("UP")!.price > before.get(s)!.get("UP")!.price, `${s}: re-priced and back`, st.get("UP")); ok(st.get("LOST")!.hidden !== null, `${s}: no price earns, so it stays hidden`, st.get("LOST")); ok(st.get("CEIL")!.hidden === null && st.get("CEIL")!.price <= minor(s, 28), `${s}: under the new maximum`, st.get("CEIL"));
  for (const no of ["WEAK", "QUIET", "LAST", "SET", "GONE", "LOST"]) ok(!keys.includes(no), `${s}: ${no} is never on the deal list`, keys);
  ok(keys.includes("SALE") && keys.indexOf("SALE") <= 2 && deals.every((d, i) => d["rank"] >= i + 1 && d["reasons"].length > 0), `${s}: the sale is among the first three, each with its reasons`, deals.map((d) => [d["sku"], d["score"], d["reasons"]]));
  const off = await daily(s), on = off.filter((o) => o["status"] === "approved"); ok(on.length > 0 && on.every((o) => o["problem"] === null), `${s}: daily offers`, off);
  ok(on.every((o) => keys.includes(o["key"]) && Number(o["price"]) <= Number(o["regular"]) * 0.9 && o["was_price_minor"] !== undefined), `${s}: only from the list, at least 10% off`, on); ok(on.some((o) => o["key"] === "SALE" && o["meta"]["taager_sale"] === true), `${s}: Taager's sale became an offer`, on);
  ok(on.filter((o) => o["was_price_minor"] !== null).every((o) => Number(o["was_price_minor"]) === before.get(s)!.get(o["key"])!.price), `${s}: a crossed-out price is the real one of the last 30 days`, on);
  const queue = await call<{ sku: string }[]>("brain_daily_candidates", { p_store: s, p_limit: 60 }); ok(queue[0]?.sku === sku(s, "OTHER"), `${s}: a sale we do not sell goes first in the queue`, queue.map((q) => q.sku)); await basketsHold(s, "after the first sync");
}
console.timeEnd("first sync"); console.time("second sync");

// ---- the second sync: half a file; then the same file again; then the old one again
await sql("update public.taager_sync_batches set completed_at = completed_at - interval '2 hours', imported_at = imported_at - interval '2 hours'"); await sql("update public.taager_changes set at = at - interval '2 hours'");
const half = file(TWO, -0.5, true); ok((await send(half)).every((x) => x.note === null), "half a file is taken in");
ok((await send(half)).every((x) => x.note === "already_imported"), "the same file twice changes nothing"); ok((await send(file(ONE, -3))).every((x) => x.note !== null), "an older file never puts old prices back");
for (const s of STORES) {
  const st = await state(s), k = await kinds(s); ok(!k["gone"], `${s}: half a file says nothing is gone`, k); ok(st.get("FLAT")!.hidden === null && st.get("TIER")!.hidden === null, `${s}: a product missing from half a file stays`, [...st]);
  ok(k["sale_ended"]?.join() === "ENDS" && k["sale_changed"]?.join() === "SHORT" && k["cost_up"]?.join() === "DOWN", `${s}: exactly what changed`, k); ok(st.get("DOWN")!.hidden !== null || st.get("DOWN")!.price >= minor(s, 25), `${s}: the cost went up again`, st.get("DOWN"));
  const live = (await daily(s)).filter((o) => o["status"] === "approved" && o["problem"] === null); ok(!live.some((o) => o["key"] === "ENDS" && o["meta"]["taager_sale"]), `${s}: the offer ended with the sale`, live); ok(!live.some((o) => o["key"] === "SHORT" && o["meta"]["taager_sale"] && o["day"] >= 1), `${s}: and when it got shorter`, live);
  await basketsHold(s, "right after the second sync");
}
const second = await work(); for (const s of STORES) await basketsHold(s, "after the second sync");
console.timeEnd("second sync");

// ---- the owner's switch on, in one store: half of Taager's saving may go to the shopper, never more, and only while the sale lasts
await sql("update public.store_commerce_facts set taager_discounts_proven = true where store_code = 'ae'");
{ const inp = await call<Record<string, any>>("brain_daily_offer_inputs", { p_store: "ae" }), l = inp["listings"].find((x: any) => x.sale); ok(inp["facts"].proven === true && l?.sale.lasts === true, "the switch reaches the rules", inp["listings"].map((x: any) => [x.slug, x.sale]));
  await sql("delete from public.store_daily_offers where store_code = 'ae' and offer_day > public.store_day('ae')");
  const { proposeDailyOffers } = await import("../supabase/functions/_shared/brain/daily-offers.ts"), m = (await loadMarketStrict(service, "ae")).m, props = proposeDailyOffers(inp as never, m).filter((x) => x.meta.taager_sale);
  if (props.length) { await call("brain_daily_offers_save", { p_store: "ae", p_day: inp["target"].day, p_proposals: props }); const got = (await daily("ae")).filter((o) => o["status"] === "proposed"); ok(got.length === props.length && got.every((o) => o["problem"] === null), "the database agrees with the rules at half the saving", got); }
}

// ---- no supplier figure in anything a visitor can read
for (const s of STORES) { const t = JSON.stringify(await call("public_store_offers", { p_store: s })) + JSON.stringify(await call("public_daily_offers", { p_store: s }).catch(() => null)); ok(!/cost|floor|profit|taager|supplier|deal_score/i.test(t), `${s}: public answers hold no supplier figure`, t); }

// ---- the messages
const texts = [first.message, second.message].map((m) => render(m).text), todo: Todo = { held: 0, messages: 0, moves: 0, problems: [], add: [], sync: STORES.map((store) => ({ store, hours_left: 41, hours_since: 31 })) };
const day = { day: new Date(T0 - 86_400_000).toISOString().slice(0, 10), stores: STORES.map((store) => ({ store, ordering: false, visible: true, orders: 0, sales_usd: 0, delivered: 0, no_cost: 0, profit_usd: 0, refused: 0, ad_usd: null })) };
texts.push(dayMessage(day, { sa: 412, ae: 188, om: 61, eg: 530, iq: 96 }, "Yesterday", todo).text);
ok(texts.slice(0, 2).every((t) => t.length < 1300 && !/\?|minimum|maximum/.test(t) && /Best deals today/.test(t) && (t.match(/^\d\. /gm) ?? []).length === 3), "short, no question, three deals", texts); ok(texts[2]!.includes("Run the Taager sync"), "the morning reminder", texts[2]);
const at0 = process.argv.indexOf("--out"); if (at0 > 0) writeFileSync(process.argv[at0 + 1]!, JSON.stringify(["After a full sync", "After a sync that broke off", "The morning after a day without a sync"].map((title, i) => ({ title, html: texts[i] }))));
await db.end(); await admin.unsafe(`drop database if exists ${DB} with (force)`); await admin.end();
if (process.argv.includes("--print")) console.log(texts.join("\n\n-----\n\n"));
console.log(`PASSED: ${checks} checks, ${baskets.toLocaleString("en-US")} baskets, none loses`);
