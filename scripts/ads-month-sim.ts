// One pretend month of ads and posts, end to end: the real rules (_shared/ads), the real database functions and the real Telegram
// bot, against a pretend Snapchat, Meta, Instagram, Facebook and Telegram, in a throw-away copy of the local test database
// (scripts/local-db/run.sh up). No network, no secret, no money, made-up products and orders. The pretend platforms are greedy: each
// day they take the most their real rules allow, in the first twelve hours. After every hour the spending is compared with the
// owner's limits: on every platform, in total, for the day, for the month, and for the credit.
//   bun scripts/ads-month-sim.ts [--out <file>]     --out also writes the messages and tables (JSON) for scripts/ads-shots.cjs
import { SQL } from "bun";
import { apiSql } from "./local-db/api-connection.ts";
import { writeFileSync } from "node:fs";
import { deliver, onTick as channelTick, onUpdate, type ChannelDeps, type Rpc, type Update } from "../supabase/functions/_shared/channel/bot.ts";
import { outcome, type Pressed } from "../supabase/functions/_shared/channel/messages.ts";
import { telegram } from "../supabase/functions/_shared/channel/telegram.ts";
import { meta } from "../supabase/functions/_shared/ads/meta.ts";
import { snapchat } from "../supabase/functions/_shared/ads/snapchat.ts";
import { poster } from "../supabase/functions/_shared/ads/posting.ts";
import { creatifyPlan, creatifyReport, onTick, type AdsDeps } from "../supabase/functions/_shared/ads/run.ts";
import { languageFindings } from "../supabase/functions/_shared/brain/language-rules.ts";

const base = `postgres://postgres@127.0.0.1:${process.env.YAW_PGPORT ?? "54329"}/`, DB = "ads_month_sim", admin = new SQL(base + "postgres", { max: 1 });
await admin.unsafe(`drop database if exists ${DB} with (force)`); for (let i = 0; ; i++) try { await admin.unsafe(`create database ${DB} template yawmiyati`); break; } catch (e) { if (i > 40) throw e; await Bun.sleep(500); }
type Row = Record<string, any>; const db = new SQL(base + DB, { max: 8 }), api = await apiSql(base + DB, 8), sql = (q: string, v: unknown[] = []) => db.unsafe(q, v as any) as Promise<Row[]>;
await sql("alter table public.stores disable trigger zz_launch_gate_guard"); // tested by scripts/launch-gate-sim.ts
let checks = 0; const ok = (yes: unknown, what: string, seen?: unknown) => { checks++; if (!yes) { console.error("FAILED: " + what, seen === undefined ? "" : JSON.stringify(seen, null, 1).slice(0, 9000)); console.error([...took].sort((a, b) => b[1] - a[1]).slice(0, 8)); process.exit(1); } };

// ---- the clock: the month starts tomorrow at 00:00 in Riyadh
const HOUR = 3_600_000, DAY = 24 * HOUR, START = Date.parse(new Date(Date.now() + DAY).toISOString().slice(0, 10) + "T00:00:00+03:00"); let now = START;
const iso = (t = now) => new Date(t).toISOString(), riyadh = (t = now) => new Date(t + 3 * HOUR).toISOString().slice(0, 10), dayNo = () => Math.floor((now - START) / DAY) + 1, hourNo = () => Math.floor((now - START) / HOUR) % 24;
const types = new Map<string, Map<string, string>>(); for (const r of await sql("select proname, unnest(proargnames[1:pronargs]) as n, unnest(proargtypes::oid[])::regtype::text as t from pg_proc where pronamespace = 'public'::regnamespace")) (types.get(r.proname) ?? types.set(r.proname, new Map()).get(r.proname)!).set(r.n, r.t);
const took = new Map<string, number>(); const rpcAs = (who: string | null): Rpc => async <T>(fn: string, args: Record<string, unknown>) => { const t0 = performance.now(); try { return await rpcRaw(who)<T>(fn, args); } finally { took.set(fn, (took.get(fn) ?? 0) + performance.now() - t0); } };
const rpcRaw = (who: string | null): Rpc => async <T>(fn: string, args: Record<string, unknown>) => {
  const of = types.get(fn) ?? (() => { throw Error('no function ' + fn); })(), all: Row = { ...args, ...(of.has("p_now") ? { p_now: iso() } : {}) }, keys = Object.keys(all), v = keys.map((k) => (all[k] !== null && typeof all[k] === "object" ? JSON.stringify(all[k]) : all[k] === null || all[k] === undefined ? null : String(all[k])));
  const cast = (k: string, i: number) => { const t = of.get(k)!; return t.endsWith("[]") ? `(select coalesce(array_agg(x), '{}') from jsonb_array_elements_text($${i + 1}::text::jsonb) x)::${t}` : `$${i + 1}::text::${t}`; };
  return api.begin(async (tx) => { await tx.unsafe("select set_config('sim.now', $1, true)", [iso()]); if (who) await tx.unsafe("select set_config('request.jwt.claim.sub', $1, true)", [who]); const r = await tx.unsafe(`select to_jsonb(public.${fn}(${keys.map((k, i) => `${k} => ${cast(k, i)}`).join(", ")}))::text as v`, v) as Row[]; return (r[0]?.v ? JSON.parse(r[0].v) : null) as T; }) as Promise<T>;
};
const rpc = rpcAs(null), refused = async (f: () => Promise<unknown>) => { try { await f(); return ""; } catch (e) { return String((e as Error).message); } };

// The settings screen has no clock of its own to turn: in this copy it reads the pretend one.
await sql(`do $do$ declare d text := pg_get_functiondef('public.owner_ads_set(text, text, text)'::regprocedure); begin if d not like '%ads_stops(now(), false)%' then raise exception 'owner_ads_set changed'; end if; execute replace(d, 'now()', 'current_setting(''sim.now'')::timestamptz'); end $do$`);

// ---- the pretend platforms: one engine for both, greedy
type Camp = { id: string; name: string; on: boolean; budget: number; cap: number; ends: number; spent: number; days: Map<string, number>; ad: boolean; channel: "snapchat" | "meta"; review: string };
const camps = new Map<string, Camp>(), down = { snapchat: false, meta: false }, calls: string[] = []; let next = 1000, credit = 2000, card = 0, creditEnds = Infinity, loseAnswer = "";
const WORST = { snapchat: 1.25, meta: 1.75 }, of = (id: string) => [...camps.values()].find((c) => [c.id, c.id + "-set", c.id + "-ad"].includes(id));
const usdOn = (ch: string | null, day: string) => [...camps.values()].filter((c) => !ch || c.channel === ch).reduce((n, c) => n + (c.days.get(day) ?? 0), 0), usdMonth = (ch: string | null, m: string) => [...camps.values()].filter((c) => !ch || c.channel === ch).flatMap((c) => [...c.days]).filter(([d]) => d.startsWith(m)).reduce((n, [, v]) => n + v, 0);
/** One hour of spending: as fast as the platform may, 3% over a lifetime cap, and on the card once the credit is gone. */
function spend(): void {
  const day = riyadh();
  for (const c of camps.values()) {
    if (!c.on || !c.ad || now >= c.ends || c.review === "REJECTED") continue; const today = c.days.get(day) ?? 0, x = Math.max(0, Math.min((c.budget * WORST[c.channel]) / 12, c.budget * WORST[c.channel] - today, c.cap * 1.03 - c.spent)); if (x <= 0) continue;
    c.days.set(day, today + x); c.spent += x; if (c.channel === "snapchat") { const free = now < creditEnds ? Math.min(credit, x) : 0; credit -= free; card += x - free; }
  }
}
/** The video's file name is the campaign's name without the platform and the day. */
const videoOf = (name: string) => name.replace(/-(snapchat|meta|tiktok)-\w+$/, ""), numberOf = (name: string) => Number(name.split("-")[0]);
const reply = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
const stats = (c: Camp, day: string) => { const s = c.days.get(day) ?? 0; return { spend: s, seen: Math.round(s * 400), watched: Math.round(s * (numberOf(c.name) === 970002 ? 40 : 160)), open: Math.round(s * 8) }; };
type Posted = { id: string; network: string; text: string; at: number; gone: boolean; views: number }; const posted: Posted[] = [], boxes = new Map<string, string>();
function snap(url: URL, method: string, body: any, raw: unknown): Response {
  if (down.snapchat) return reply({}, 503); const p = url.pathname.replace("/v1", ""), one = (kind: string, item: unknown) => reply({ request_status: "SUCCESS", [kind + "s"]: [{ sub_request_status: "SUCCESS", [kind]: item }] }); let m: RegExpExecArray | null;
  if (method === "GET" && (m = /^\/adaccounts\/ACC\/campaigns$/.exec(p))) return reply({ request_status: "SUCCESS", campaigns: [...camps.values()].filter((c) => c.channel === "snapchat").map((c) => ({ sub_request_status: "SUCCESS", campaign: { id: c.id, name: c.name } })) });
  if (method === "GET" && /\/(adsquads|ads)$/.test(p)) return reply({ request_status: "SUCCESS", adsquads: [], ads: [] });
  if (method === "POST" && p === "/adaccounts/ACC/campaigns") { const x = body.campaigns[0]; ok(x.status === "PAUSED" && x.lifetime_spend_cap_micro >= 20_000_000, "Snapchat campaigns are made paused and with a cap", x); const id = "sc" + next++; camps.set(id, { id, name: x.name, on: false, budget: 0, cap: x.lifetime_spend_cap_micro / 1e6, ends: x.end_time ? Date.parse(x.end_time) : Infinity, spent: 0, days: new Map(), ad: false, channel: "snapchat", review: "APPROVED" });
    if (loseAnswer === "campaign") { loseAnswer = ""; throw TypeError("timeout"); } return one("campaign", { id }); }
  if (method === "POST" && (m = /^\/campaigns\/(\w+)\/adsquads$/.exec(p))) { const x = body.adsquads[0]; ok(x.targeting.demographics[0].min_age === "18" && x.daily_budget_micro >= 5_000_000, "adults only, and the platform's own minimum", x); of(m[1]!)!.budget = x.daily_budget_micro / 1e6; return one("adsquad", { id: m[1] + "-set" }); }
  if (method === "POST" && p === "/adaccounts/ACC/media") return one("media", { id: "m" + next++ }).status === 200 ? reply({ request_status: "SUCCESS", media: [{ sub_request_status: "SUCCESS", media: { id: "m" + next } }] }) : reply({}, 500);
  if (method === "POST" && /\/upload$/.test(p)) { ok(raw instanceof FormData, "the video itself is uploaded"); return reply({ request_status: "SUCCESS" }); }
  if (method === "GET" && /^\/media\//.test(p)) return reply({ request_status: "SUCCESS", media: [{ sub_request_status: "SUCCESS", media: { media_status: "READY" } }] });
  if (method === "POST" && p === "/adaccounts/ACC/creatives") { const x = body.creatives[0], u = new URL(x.web_view_properties.url); ok(x.headline.length <= 34 && u.searchParams.get("utm_source") === "snapchat" && u.searchParams.get("utm_campaign") === x.name && !!u.searchParams.get("utm_content"), "the ad's link carries the four values", x); return one("creative", { id: "cr" + next++ }); }
  if (method === "POST" && (m = /^\/adsquads\/(\w+)-set\/ads$/.exec(p))) { of(m[1]!)!.ad = true; return one("ad", { id: m[1] + "-ad" }); }
  if (method === "PATCH") { const c = of(p.split("/").pop()!)!; for (const x of body as { path: string; value: any }[]) { if (x.path === "/status") { if (x.value === "ACTIVE" && !c.on) started.push(c.name); c.on = x.value === "ACTIVE"; } if (x.path === "/daily_budget_micro") c.budget = x.value / 1e6; if (x.path === "/lifetime_spend_cap_micro") c.cap = x.value / 1e6; }
    const kind = p.includes("/adsquads/") ? "adsquad" : "campaign"; if (loseAnswer === "start" && c.on) { loseAnswer = ""; throw TypeError("timeout"); } return one(kind, { id: c.id }); }
  if ((m = /^\/campaigns\/(\w+)$/.exec(p))) return one("campaign", { id: m[1], status: of(m[1]!)!.on ? "ACTIVE" : "PAUSED" });
  if ((m = /^\/ads\/(\w+)-ad$/.exec(p))) return one("ad", { id: m[1], review_status: of(m[1]!)!.review });
  if ((m = /^\/campaigns\/(\w+)\/stats$/.exec(p))) { const c = of(m[1]!)!; return reply({ request_status: "SUCCESS", timeseries_stats: [{ timeseries_stat: { timeseries: [...c.days.keys()].map((d) => { const s = stats(c, d); return { start_time: d + "T00:00:00.000+03:00", stats: { spend: Math.floor(s.spend * 1e6), impressions: s.seen, swipes: s.open, video_views_time_based: s.watched } }; }) } }] }); }
  if (p === "/organizations/ORG/fundingsources") return reply({ request_status: "SUCCESS", fundingsources: [{ fundingsource: { type: "CREDIT_CARD" } }, { fundingsource: { type: "COUPON", status: now < creditEnds && credit > 0 ? "ACTIVE" : "EXPIRED", available_credit_micro: Math.round(credit * 1e6) } }] });
  throw Error(`unexpected Snapchat call: ${method} ${p}`);
}
function face(url: URL, method: string, body: any): Response {
  if (down.meta) return reply({ error: { code: 2, message: "down" } }, 503); const p = url.pathname.replace("/v27.0", ""), id = p.split("/")[1]!, c = of(id);
  if (/^\/act_77\//.test(p)) {
    const edge = p.split("/")[2]; if (method === "GET") return reply({ data: [] });
    if (edge === "campaigns") { ok(body.status === "PAUSED" && body.spend_cap >= 10000, "Meta campaigns are made paused and with a limit", body); const n = "mc" + next++; camps.set(n, { id: n, name: body.name, on: false, budget: 0, cap: body.spend_cap / 100, ends: Infinity, spent: 0, days: new Map(), ad: false, channel: "meta", review: "ACTIVE" }); return reply({ id: n }); }
    if (edge === "adsets") { ok(body.targeting.age_min === 18 && body.promoted_object.custom_event_type === "PURCHASE", "Meta aims at orders, adults only", body); of(body.campaign_id)!.budget = body.daily_budget / 100; return reply({ id: body.campaign_id + "-set" }); }
    if (edge === "advideos") return reply({ id: "v" + next++ }); if (edge === "adcreatives") { creatives.push(body); return reply({ id: "x" + next++ }); } if (edge === "ads") { of(body.adset_id)!.ad = true; return reply({ id: body.adset_id.replace("-set", "-ad") }); }
  }
  if (c) {
    if (method === "POST") { if (body.status) { if (body.status === "ACTIVE" && !c.on) started.push(c.name); c.on = body.status === "ACTIVE"; } if (body.spend_cap) c.cap = body.spend_cap / 100; if (body.daily_budget) c.budget = body.daily_budget / 100; return reply({ success: true }); }
    if (p.endsWith("/insights")) return reply({ data: [...c.days.keys()].map((d) => { const s = stats(c, d); return { date_start: d, spend: s.spend.toFixed(2), impressions: String(s.seen), inline_link_clicks: String(s.open), video_continuous_2_sec_watched_actions: [{ value: String(s.watched) }] }; }) });
    return reply({ status: c.on ? "ACTIVE" : "PAUSED", effective_status: "ACTIVE" });
  }
  if (id === "PAGE" && method === "GET") return reply({ access_token: "page" });
  if (p === "/IG/media") { const b = "b" + next++; boxes.set(b, body.caption ?? ""); return reply({ id: b }); } if (p === "/IG/media_publish") { const n = String(next++); posted.push({ id: n, network: "instagram", text: boxes.get(body.creation_id)!, at: now, gone: false, views: 300 + (next % 7) * 40 }); return reply({ id: n }); }
  if (/^\/PAGE\/video_(reels|stories)$/.test(p)) { if (body.upload_phase === "start") return reply({ video_id: "f" + next++, upload_url: "https://rupload.facebook.com/x" }); posted.push({ id: body.video_id, network: "facebook", text: body.description ?? "", at: now, gone: false, views: 200 }); return reply({ success: true }); }
  if (p === "/PAGE/photos") return reply({ id: "ph" + next++ }); if (p === "/PAGE/photo_stories") { const n = "PAGE_" + next++; posted.push({ id: n, network: "facebook", text: "", at: now, gone: false, views: 90 }); return reply({ post_id: n }); }
  if (method === "DELETE") { const x = posted.find((y) => y.id === id); if (x) x.gone = true; return reply({ success: true }); }
  if (boxes.has(id)) return reply({ status_code: "FINISHED" }); if (p.endsWith("/insights")) return reply({ data: [{ values: [{ value: posted.find((y) => y.id === id)?.views ?? 0 }] }] });
  if (url.searchParams.get("fields") === "boost_eligibility_info") return reply({ boost_eligibility_info: { eligible_to_boost: true } }); if (url.searchParams.get("fields") === "status,picture") return reply({ status: { video_status: "ready" }, picture: "https://example.com/p.jpg" });
  return reply({ views: posted.find((y) => y.id === id)?.views ?? 0 });
}
const started: string[] = [], creatives: any[] = [];

// ---- the pretend Telegram
type Msg = { first?: string; id: number; text: string; html: string; file: string | null; keys: { text: string; callback_data: string }[][] }; const chat = new Map<number, Msg>(); let msgId = 100;
const plain = (h: string) => h.replace(/<\/?b>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const world = (async (input: string | URL | Request, init?: RequestInit) => {
  const url = new URL(String(input)), method = init?.method ?? "GET", body = typeof init?.body === "string" && init.body.startsWith("{") || typeof init?.body === "string" && init.body.startsWith("[") ? JSON.parse(init.body) : null; calls.push(method + " " + url.hostname);
  ok(!/pretend-(token|secret)/.test(url.href), "no secret is ever in an address", url.href);
  if (url.hostname === "accounts.snapchat.com") return down.snapchat ? reply({}, 503) : reply({ access_token: "a", expires_in: 1800, refresh_token: "pretend-secret-2" });
  if (url.hostname === "adsapi.snapchat.com") return snap(url, method, body, init?.body); if (url.hostname === "graph.facebook.com") return face(url, method, body); if (url.hostname === "rupload.facebook.com") return reply({ success: true });
  if (url.hostname === "files.example") return new Response(new Uint8Array(2000));
  if (url.hostname === "api.telegram.org") {
    const what = url.pathname.split("/").pop()!; if (what === "answerCallbackQuery") return reply({ ok: true, result: true });
    const text = (body.text ?? body.caption) as string; ok(!/undefined|null|NaN|\[object/.test(text), "every message is a finished sentence", text); if (body.caption) ok(plain(text).length <= 1024, "a file's text fits under it", plain(text).length);
    if (what === "editMessageText") { const m = chat.get(body.message_id)!; m.text = text; m.first ??= m.html; m.html = m.first + text.slice(plain(m.first).length); m.keys = body.reply_markup?.inline_keyboard ?? []; return reply({ ok: true, result: true }); }
    const m: Msg = { id: msgId++, text: plain(text), html: text, file: body.photo ?? body.video ?? null, keys: body.reply_markup?.inline_keyboard ?? [] }; chat.set(m.id, m); return reply({ ok: true, result: { message_id: m.id } });
  }
  throw Error("unexpected call: " + url);
}) as typeof fetch;
const ME = 7001, TOKEN = "1:pretend"; let update = 1;
const bot: ChannelDeps = { rpc, tg: telegram(TOKEN, world), now: () => now, fetch: world, posthog: null, woo: async () => null, email: null, aiKey: null, wait: async () => {} };
const press = (m: Msg, data: string): Update => ({ update_id: update++, callback_query: { id: "q", from: { id: ME }, data, message: { message_id: m.id, chat: { id: ME, type: "private" }, text: m.text } } });
/** Taps a button and its "are you sure". */
async function tap(m: Msg, label: RegExp): Promise<string> { const k = m.keys.flat().find((x) => label.test(x.text)); ok(k, `button ${label}`, m); await onUpdate(bot, press(m, k!.callback_data)); const sure = m.keys.flat().find((x) => x.callback_data.startsWith("s:")); if (sure) await onUpdate(bot, press(m, sure.callback_data)); return m.text; }
const waiting = (re: RegExp) => [...chat.values()].filter((m) => re.test(m.text) && m.keys.length), lastWith = (re: RegExp) => [...chat.values()].filter((m) => re.test(m.text)).at(-1);

// ---- the stores: made-up products, prices in dollars
const [{ user_id: OWNER }] = await sql("select user_id from public.dashboard_members where store_code = 'om' limit 1") as [Row]; await sql("insert into public.dashboard_members(user_id, store_code) select $1::uuid, st.code from public.stores st on conflict do nothing", [OWNER]);
await sql("update public.stock_rules set enabled = true where store_code in ('sa', 'iq')"); await sql("update public.stores set catalog_release_enabled = true, checkout_enabled = code in ('sa', 'iq')"); await sql("update public.owner_channel set tg_user = 7001, tg_chat = 7001, linked_at = now(), linked_by = $1::uuid, checks_at = '2099-01-01'", [OWNER]);
const PRICE = { sa: 3.75, iq: 1310 } as Record<string, number>, REAL = { sa: 3.75, iq: 1515 } as Record<string, number>, DIG = { sa: 100, iq: 1000 } as Record<string, number>;
type P = { key: string; store: "sa" | "iq"; name: string; price: number; cost: number; per: number; refuse: number; taager: number; stock?: string; market?: number; score: number };
// `per`: one order for each so many dollars of ads; `refuse`: the share refused at the door. Dollars at the rate that sets prices.
const LIST: P[] = [
  { key: "winner", store: "sa", name: "قطاعة خضار يدوية", price: 64, cost: 30, per: 4, refuse: 0.1, taager: 1, score: 0.9 }, { key: "loser", store: "sa", name: "رافعة أثاث بعجلات", price: 60, cost: 28, per: 1e9, refuse: 0, taager: 2, score: 0.8 },
  { key: "false", store: "sa", name: "منظف بخار صغير", price: 62, cost: 29, per: 3.5, refuse: 0.9, taager: 3, score: 0.7 }, { key: "noon", store: "iq", name: "مصباح مكتب قابل للطي", price: 66, cost: 28, per: 5, refuse: 0.1, taager: 4, score: 0.85 },
  { key: "stock", store: "iq", name: "حامل هاتف للسيارة", price: 68, cost: 29, per: 5, refuse: 0.1, taager: 5, score: 0.75 }, { key: "later", store: "sa", name: "منظم أدراج", price: 61, cost: 28, per: 6, refuse: 0.15, taager: 6, score: 0.3 },
  // These three never may: too little profit, too little at the real dollar rate, dearer than the shops.
  { key: "thin", store: "sa", name: "مقشرة بطاطس", price: 30, cost: 17, per: 3, refuse: 0, taager: 7, score: 0.99 }, { key: "rate", store: "iq", name: "ميزان مطبخ رقمي", price: 36, cost: 25, per: 3, refuse: 0, taager: 8, score: 0.98 }, { key: "dear", store: "sa", name: "خلاط يدوي", price: 66, cost: 28, per: 3, refuse: 0, taager: 9, market: 40, score: 0.97 },
  { key: "third", store: "iq", name: "منظم حقيبة السفر", price: 67, cost: 28, per: 5, refuse: 0.1, taager: 10, score: 0.2 },
  // Only free reels, no ad video of its own.
  { key: "shelf", store: "sa", name: "رف جداري صغير", price: 61, cost: 28, per: 6, refuse: 0.15, taager: 11, score: 0.1 },
];
const money = (s: string, usd: number) => (s === "iq" ? Math.round((usd * PRICE[s]!) / 250) * 250 : Math.round(usd * PRICE[s]!)), minor = (s: string, usd: number) => money(s, usd) * DIG[s]!, IMG = (n: number) => `https://media.taager.com/${String(n).padStart(8, "0")}-2222-3333-4444-555555555555.jpg`;
for (const s of ["sa", "iq"] as const) {
  const [{ id: run }] = await sql("insert into public.brain_runs(store_code, stage, status) values ($1, 'review', 'awaiting_review') returning id", [s]) as [Row];
  for (const p of LIST.filter((x) => x.store === s)) {
    const fin = { price: money(s, p.cost + 6), originalPrice: money(s, p.cost), profit: money(s, 6) };
    await sql(`insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials, synced_at) values ($1, $2, $3::int, $4::int, 'product', $5, $6::text::jsonb, $7::text::jsonb, $8::text::jsonb, now() + interval '1 day')`,
      [s, "ADS" + p.key, 970000 + p.taager, 70 + p.taager, p.name, JSON.stringify({ financials: fin, ...(s === "iq" ? {} : { stockAvailability: { stockBucket: "from_2000_to_2100" } }) }), JSON.stringify({ active: true, variant: { images: [IMG(p.taager)], merchantInfo: { orderable: true }, availability: "available", analytics: { deliveryRate: 0.8 } } }), JSON.stringify(fin)]);
    await sql(`insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, category, stage, score, decision, content) values ($1, $2, $3::int, $4::int, $5, 'single', 'home', 'selected', 5, $6::text::jsonb, $7::text::jsonb)`,
      [run, s, 970000 + p.taager, 70 + p.taager, p.name, JSON.stringify({ state: "priced", price_minor: minor(s, p.price) }), JSON.stringify({ title: p.name, description: "وصف.", image_alt: ["صورة"], category: "home", seo: { slug: "ads-" + p.key }, issues: [] })]);
  }
  const j = await rpcAs(OWNER)<Row>("brain_approve_publish", { p_store: s, p_run: run, p_items: null }).catch((e) => ({ error: String(e) })); ok(Number((j as Row)?.published) === LIST.filter((x) => x.store === s).length, "the made-up products are published in " + s, j);
}
await sql("update public.brain_listings b set extras = coalesce(b.extras, '{}') || jsonb_build_object('main_picture_ok', b.media->0->>'id') where sku like 'ADS%'"); await sql("select public.refresh_public_snapshot()").catch(() => null);
const listing = new Map((await sql("select sku, listing_id from public.brain_listings where sku like 'ADS%'")).map((r) => [String(r.sku).slice(3), r.listing_id as string]));
for (const p of LIST) {
  await sql("insert into public.market_price_evidence(store_code, sku, url, retailer, price_minor, delivery_minor, match, confidence, seen_at) values ($1, $2, 'https://shop.example/' || $2, 'Shop', $3::bigint, 0, 'exact', 0.95, $4::timestamptz)", [p.store, "ADS" + p.key, minor(p.store, p.market ?? p.price * 1.2), iso(START + 25 * DAY)]);
  await sql("insert into public.brain_deals(store_code, listing_id, rank, score, made_at) values ($1, $2::uuid, $3::int, $4::numeric, $5::timestamptz)", [p.store, listing.get(p.key), p.taager, p.score, iso(START)]);
}
const reprice = (id: string, by: number) => db.begin(async (tx) => { await tx.unsafe("update public.listing_variants set price_minor = price_minor + $2::bigint where listing_id = $1::uuid", [id, by]); await tx.unsafe("update public.brain_listings set price_minor = price_minor + $2::bigint where listing_id = $1::uuid", [id, by]); });
// The levels (docs/ad-levels-test.sql has their own test): every picture scores 5; invented amounts; Iraq counts as proven from the start, because its gate is what this month tries out.
await sql("insert into public.picture_scores(picture, score, reason, ground) select b.media->0->>'id', 5, 'made up', 'white' from public.brain_listings b where b.sku like 'ADS%' on conflict (picture) do nothing");
await sql("update public.ad_rules set min_earning_usd = case store_code when 'sa' then 12 else 10 end, min_products = 1, needs_proof = false, own_money_delivered = 1 where store_code in ('sa', 'iq')"); for (const s of ["sa", "iq"]) await sql("select public.ad_levels_rebuild($1, $2::timestamptz)", [s, iso()]);
// Meta gives a credit too in this month: on own money a free reel's product without twenty delivered orders may not become an ad.
await sql("update public.ad_platforms set money = 'credit', credit_usd = 3000, credit_from = $1::date, credit_ends = $2::date where channel = 'meta'", [riyadh(START), riyadh(START + 60 * DAY)]);
for (const s of ["sa", "iq"]) await rpcAs(OWNER)("owner_ad_target_set", { p_store: s, p_usd: 7 });

// ---- the videos: an ad for each product, reels for the calendar
const hook = (p: P, o = "a") => ({ a: p.key === "loser" ? "حرّك الخزانة وحدك" : "ثلاث قطع في دقيقة", b: "جرّبها أول مرة", c: "قبل العشاء بخمس دقائق" })[o]!, CAPTION = "طريقة بسيطة لترتيب المطبخ.";
/** product, country, ad or reel, opening, version */
const named = (key: string, opening = "a", what = "ad") => { const p = LIST.find((x) => x.key === key)!; return `${970000 + p.taager}-${p.store}-${what}-${opening}-v1`; };
// Opening B of the winner and its opening C sell less than opening A.
const perOf = (p: P, name: string) => (p.key === "winner" ? ({ a: 4, b: 14, c: 11 } as Record<string, number>)[videoOf(name).split("-").at(-2)!] ?? 4 : p.per);
const video = (key: string, p: P | null, extra: Row) => rpc<string>("ads_video_save", { p: { key, store: p?.store ?? "sa", ...(p ? { sku: "ADS" + p.key } : {}), idea: p ? "How it works: " + p.key : "A useful tip", hook: p ? hook(p) : "فكرة لليوم", seconds: 9, footage: "made up", file_url: `https://files.example/${key}.mp4`, caption: CAPTION, ...extra } });
for (const p of LIST) if (p.key !== "shelf") for (const o of p.key === "winner" ? ["a", "b", "c"] : ["a", "b"]) await video(named(p.key, o), p, { version: "ad", hook: hook(p, o), price_minor: minor(p.store, p.price), music: "licensed" });
for (let i = 1; i <= 33; i++) await video(`${i % 3 === 0 ? "reel" + i : "tip" + i}-sa-reel-a-v1`, i % 3 === 0 ? LIST.find((x) => x.key === (i % 2 ? "winner" : "shelf"))! : null, { version: "reel", topic: i % 4 === 0 ? "fun" : "useful", music: i === 9 ? "own" : "none" });
ok((await refused(() => video("970001-sa-ad-d-v1", LIST[0]!, { version: "ad", price_minor: 1000, music: "app" }))).includes("check"), "an ad may not use the app's own music");

// The two clocks of ten minutes: the price checks store by store, the orders and the stock (minutes 0 to 5), and the stops (minute 4).
const clock = async () => { for (const p_slot of [0, 1, 2, 3, 4, 5]) await rpc("ads_checks", { p_slot }); return rpc("ads_tick", {}); };
const ads: AdsDeps = { rpc, now: () => now, platforms: { snapchat: snapchat({ clientId: "c", clientSecret: "pretend-secret", refresh: "pretend-token", account: "ACC", organization: "ORG", profile: "PROF", pixel: null }, world, () => now), meta: meta({ token: "pretend-token", account: "77", page: "PAGE", instagram: "IG", pixel: "9" }, world, () => now) }, poster: poster({ token: "pretend-token", page: "PAGE", instagram: "IG" }, world, async () => {}) };
const set = (what: string, key: string, value: string) => rpcAs(OWNER)<boolean>("owner_ads_set", { p_what: what, p_key: key, p_value: value });

// ---- the customers
let orders = 0; const due = new Map<string, number>(), made: { p: P; n: number; at: number; wooed: number }[] = [], H = "b".repeat(64);
async function customers(): Promise<void> {
  // Every day a few orders come without an ad; one in ten is refused.
  if (hourNo() === 11) for (const s of ["sa", "iq"] as const) for (let i = 0; i < 4; i++) { orders++; const p = LIST.find((x) => x.key === (s === "sa" ? "later" : "rate"))!;
    await sql("insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, source, connector_order_id, created_at) values ($1, $2, gen_random_uuid(), 'sent', 'allow', $3::bigint, 0, $3::bigint, $4::text::jsonb, md5($2) || md5($2), $5, '{}', $6::bigint, $7::timestamptz)", [s, `SIM-${orders}`, minor(s, p.price), JSON.stringify([{ sku: "ADS" + p.key, slug: "ads-" + p.key + "-" + (970000 + p.taager), title: p.name, quantity: 1, total_minor: minor(s, p.price) }]), H, 500000 + orders, iso()]);
    await sql("insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at) values ($1, $2::bigint, $2, 'placed', $3::timestamptz, $3::timestamptz)", [s, String(500000 + orders), iso()]); made.push({ p: { ...p, refuse: 0.1 }, n: orders, at: now, wooed: 0 }); }
  for (const c of camps.values()) {
    const p = LIST.find((x) => 970000 + x.taager === numberOf(c.name)) ?? LIST[/^brand/.test(c.name) ? 0 : LIST.length - 1]!, key = c.name + ":orders", have = due.get(key) ?? 0, want = Math.floor(c.spent / perOf(p, c.name));
    for (let i = have; i < want; i++) { orders++; await sql("insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, source, connector_order_id, created_at) values ($1, $2, gen_random_uuid(), 'sent', 'allow', $3::bigint, 0, $3::bigint, $4::text::jsonb, md5($2) || md5($2), $5, $6::text::jsonb, $7::bigint, $8::timestamptz)",
      [p.store, `SIM-${orders}`, minor(p.store, p.price), JSON.stringify([{ sku: "ADS" + p.key, slug: "ads-" + p.key + "-" + (970000 + p.taager), title: p.name, quantity: 1, total_minor: minor(p.store, p.price) }]), H, JSON.stringify({ source: c.channel, medium: "paid", campaign: c.name, content: videoOf(c.name) }), 500000 + orders, iso()]); made.push({ p, n: orders, at: now, wooed: 0 });
      await sql("insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at) values ($1, $2::bigint, $2, 'placed', $3::timestamptz, $3::timestamptz)", [p.store, String(500000 + orders), iso()]); }
    due.set(key, Math.max(have, want));
  }
  for (const o of made) {
    if (o.wooed === 0 && now - o.at >= DAY) { o.wooed = 1; await sql("update public.order_tracking set status = 'confirmed', confirmed_at = $3::timestamptz where store_code = $1 and woo_order_id = $2::bigint", [o.p.store, String(500000 + o.n), iso()]); }
    else if (o.wooed === 1 && now - o.at >= 3 * DAY) { o.wooed = 2; const bad = (o.n * 37) % 100 < o.p.refuse * 100;
      await sql(`update public.order_tracking set status = $3, ${bad ? "closed_at" : "delivered_at"} = $4::timestamptz, profit_minor = $5::bigint where store_code = $1 and woo_order_id = $2::bigint`, [o.p.store, String(500000 + o.n), bad ? "refused" : "delivered", iso(), bad ? null : minor(o.p.store, o.p.price - o.p.cost - 9)]); }
  }
}

// ---- the hour
let LIMIT: Record<string, { day: number; month: number }> = { snapchat: { day: 0, month: 0 }, meta: { day: 0, month: 0 }, total: { day: 0, month: 0 } }; const peak: Record<string, number> = {}; let answers = true, hours = 0, brandSeen = 0;
async function check(watched = false): Promise<void> {
  const d = riyadh();
  for (const s of ["snapchat", "meta", "total"]) { const ch = s === "total" ? null : s, day = usdOn(ch, d), month = usdMonth(ch, d.slice(0, 7)); peak[s + " day"] = Math.max(peak[s + " day"] ?? 0, day); peak[s + " month"] = Math.max(peak[s + " month"] ?? 0, month);
    ok(day <= LIMIT[s]!.day + 0.005, `${s}: the day's limit holds on day ${dayNo()} at ${hourNo()}:00`, { day, limit: LIMIT[s], camps: [...camps.values()].map((c) => [c.name, c.on, c.budget, c.days.get(d)]) }); ok(month <= LIMIT[s]!.month + 0.005, `${s}: the month's limit holds on day ${dayNo()}`, { month, limit: LIMIT[s] }); }
  const run = await sql("select coalesce(sum(budget_usd) filter (where listing_id is null), 0)::float as brand, coalesce(sum(budget_usd), 0)::float as every from public.ad_campaigns where state = 'on'"); brandSeen = Math.max(brandSeen, run[0]!.brand); if (watched) ok(run[0]!.brand <= 0.15 * run[0]!.every + 0.005, "brand videos stay within 15%", run[0]);
  ok(card < 0.005, `nothing ever goes to the card (day ${dayNo()}, ${hourNo()}:00)`, { card, credit });
}
// The owner's daily sync. A jump of the clock needs one too: without it the ads pause, rightly (late sync, docs/late-sync-test.sql).
const synced = () => sql("update public.taager_catalog set synced_at = $1::timestamptz where sku like 'ADS%'", [iso()]);
async function hour(extra?: () => Promise<unknown>): Promise<void> {
  hours++; let tapped = false; if (hourNo() === 4) { await sql("update public.brain_deals set made_at = $1::timestamptz", [iso()]); await synced(); } spend(); await customers(); if (extra) await extra(); await check();
  // As the real clock does: the database first, then the function.
  await clock(); if (hourNo() % 6 === 4) await sql("select public.order_refusals_judge($1::timestamptz)", [iso()]); await onTick(ads); await check(true);
  if (hourNo() >= 9 && hourNo() <= 22) { await sql("select public.owner_channel_collect($1::timestamptz)", [iso()]); await channelTick(bot, false); if (answers) for (const m of [...chat.values()].filter((x) => x.keys.length)) { const yes = m.keys.flat().find((k) => /^(Start it|Raise it|Post all|Post it|Done|Right)$/.test(k.text)); if (yes) { tapped = true; await tap(m, new RegExp("^" + yes.text + "$")); } } }
  // The ten minutes after a tap; without one the next hour is soon enough.
  if (tapped) { await onTick(ads); await check(); } now += HOUR;
}
const until = async (day: number, h = 0, at: Record<string, () => Promise<unknown>> = {}) => { while (dayNo() < day || (dayNo() === day && hourNo() < h)) await hour(at[`${dayNo()}:${hourNo()}`]); };
const camp = async (key: string, ch = "snapchat", opening = "a") => (await sql("select c.*, v.key from public.ad_campaigns c join public.ad_videos v on v.id = c.video_id where v.key = $1 and c.channel = $2 order by c.created_at desc limit 1", [named(key, opening), ch]))[0];
const shots: { name: string; title: string; messages: { html: string; keys: string[]; file: boolean }[] }[] = [], shot = (name: string, title: string, ...m: (Msg | undefined)[]) => shots.push({ name, title, messages: m.filter(Boolean).map((x) => ({ html: x!.html, keys: x!.keys.flat().map((k) => k.text), file: !!x!.file })) });

// ======== 1. everything off: nothing is called, nothing is asked
let before = calls.length; ok(await clock() === 0, "while everything is off the clock does nothing"); await onTick(ads); ok(calls.length === before && chat.size === 0, "off: no platform and no message");
ok((await refused(() => set("mode", "tiktok", "clicks"))).includes("no_winner_yet"), "TikTok stays off until there is a first winner"); await set("live", "", "true"); await set("mode", "snapchat", "api"); await set("credit", "snapchat", "2000 " + riyadh(START + 23 * DAY)); creditEnds = START + 23 * DAY;
now = START + 9 * HOUR; await onTick(ads); await sql("select public.owner_channel_collect($1::timestamptz)", [iso()]); ok(waiting(/Start a(n ad| test)/).length === 0, "empty limits: no ad is even proposed"); ok([...camps.values()].length === 0, "empty limits: nothing on the platform");
const reasons = Object.fromEntries((await sql("select b.sku, d.ok, d.reasons, d.profit_usd from public.ad_verdicts d join public.brain_listings b using (listing_id)")).map((r) => [String(r.sku).slice(3), r]));
ok(["winner", "loser", "false", "noon", "stock", "later"].every((k) => reasons[k]!.ok), "the good products pass the ad rule", reasons); ok(reasons.thin!.reasons.includes("profit_too_low") && reasons.rate!.reasons.includes("profit_too_low") && reasons.dear!.reasons.includes("fails_real_shop"), "too little profit, too little at the real rate, dearer than the shops", reasons);

// ======== 2. limits; two decisions at once with room for one
const limits = async (l: typeof LIMIT) => { for (const [s, x] of Object.entries(l)) { await set("day", s, String(x.day)); await set("month", s, String(x.month)); } LIMIT = l; };
await limits({ snapchat: { day: 60, month: 700 }, meta: { day: 30, month: 300 }, total: { day: 75, month: 900 } }); await sql("update public.ads_settings set decided_on = null");
answers = false; await hour(); const asks = waiting(/Start a(n ad| test)/); ok(asks.length === 4 && asks.filter((m) => /Opening A: [\s\S]*Opening B: /.test(m.text)).length === 3 && asks.filter((m) => /مصباح[\s\S]*Iraq[\s\S]*starts alone/.test(m.text)).length === 1 && asks.reduce((n, m) => n + Number(/may take up to \$(\d+(?:\.\d+)?)/.exec(m.text)![1]), 0) <= 60, "three tests of two openings and one Iraqi opening alone, inside the day at the platform's worst", asks.map((m) => m.text)); ok(!asks.some((m) => /مقشرة|ميزان|خلاط/.test(m.text)), "never for a product the rule refuses"); ok(asks.every((m) => (/Iraq/.test(m.text) ? /quantity unknown/ : /About 2,000 pieces left/).test(m.text)), "every question says how many are left; Iraq says that the quantity is unknown", asks.map((m) => m.text)); shot("1-start", "A new test needs your tap", asks[0]);
LIMIT = { snapchat: { day: 13, month: 700 }, meta: { day: 30, month: 300 }, total: { day: 75, month: 900 } }; await set("day", "snapchat", "13");
const pairs = asks.filter((m) => /Opening B: /.test(m.text) && !/رافعة/.test(m.text)), at2 = [pairs.find((m) => /قطاعة/.test(m.text))!, pairs.find((m) => /بخار/.test(m.text))!].map((m) => ({ m, token: m.keys[0]![0]!.callback_data.split(":")[1]! })), hit = (token: string) => rpc<Row>("owner_channel_press", { p_user: ME, p_token: token, p_choice: "yes", p_sure: true });
// All four taps wait on the same lock before it opens, so they really meet; the good product's stands first, because the month below tells its story.
// Without the queue a busy machine sometimes let the false winner in first, and its refused orders then stopped every Saudi ad (30 Dec 2026).
const gate = new SQL(base + DB, { max: 1 }); await gate.unsafe("select pg_advisory_lock(hashtext('ads_money'))");
const waiters = async (n: number) => { for (let i = 0; i < 1000; i++) { if (Number((await gate.unsafe("select count(*) as n from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'"))[0].n) >= n) return; await Bun.sleep(10); } ok(false, `${n} taps wait at the same moment`); };
const queued: Promise<Row>[] = []; for (const i of [0, 1, 0, 1]) { queued.push(hit(at2[i]!.token)); await waiters(queued.length); }
await gate.unsafe("select pg_advisory_unlock(hashtext('ads_money'))"); const both = await Promise.all(queued); await gate.close();
const on = await sql("select name from public.ad_campaigns where state = 'on'"); ok(on.length === 2 && new Set(on.map((x) => numberOf(x.name))).size === 1, "two decisions in the same second, room for one: one test starts, with both its openings", on); ok(both.filter((x) => x.state === "done").length === 2 && both.filter((x) => x.note === "ok").length === 1 && both.some((x) => x.note === "no_room_day"), "each tap counts once, and the other one is told there is no room", both);
const no = both.findIndex((x) => x.note === "no_room_day"), noMsg = at2[no % 2]!.m; shot("2-no-room", "A tap that finds no room", { ...noMsg, html: noMsg.html + "\n\n" + outcome(both[no] as Pressed), keys: [] }); for (const x of at2) x.m.keys = [];
loseAnswer = "campaign"; await hour(); await hour(); await hour(); ok([...camps.values()].filter((c) => c.channel === "snapchat").length === 2, "the answer to a creation was lost: the campaign is found again, not made twice", [...camps.values()].map((c) => c.name)); ok([...camps.values()][0]!.on, "and it runs");
await limits({ snapchat: { day: 80, month: 1500 }, meta: { day: 30, month: 300 }, total: { day: 105, month: 1800 } }); for (const m of asks.filter((m) => m.keys.length)) await tap(m, /Start it/); loseAnswer = "start"; await hour(); await hour(); answers = true;

// ======== 3. the month runs
await set("mode", "meta", "api"); await set("posting", "", "true"); for (const [n, m] of [["instagram", "api"], ["facebook", "api"], ["snapchat", "hand"], ["tiktok", "hand"]] as const) await set("network", n, m);
await until(5, 9); ok(started.length >= 4, "the ads started", started); shot("3-morning", "The morning message in the first days", lastWith(/^Yesterday/)); ok(/Best video: too early to say/.test(lastWith(/^Yesterday/)!.text), "few orders: too early to say", lastWith(/^Yesterday/)!.text);
// a loser: three times the target without an order
const lost = await camp("loser"); ok(lost?.state === "stopped" && lost.why === "too_expensive", "the loser stopped by itself", lost); ok([...camps.values()].find((c) => c.name === lost!.name)!.spent <= 3 * 7 + 12.5 * 1.01 + 12.5, "and it cost little more than three orders' worth", [...camps.values()].map((c) => [c.name, c.spent])); shot("4-stopped", "The rules stop an ad", lastWith(/ads? stopped/));
// the price changes at noon
const noon = (await camp("noon"))!; ok(noon.state === "on", "the Iraqi ad runs before the change", noon);
let spentAt = 0; await until(6, 13, { "6:12": async () => { await reprice(listing.get("noon")!, 5000000); spentAt = [...camps.values()].find((c) => c.name === noon.name)!.spent; } });
const after = (await camp("noon"))!; ok(after.state === "stopped" && after.why === "price_changed", "a price change at noon stops the ad within the same turn", after); ok([...camps.values()].find((c) => c.name === noon.name)!.spent === spentAt && ![...camps.values()].find((c) => c.name === noon.name)!.on, "not one cent after the change"); await until(6, 14); shot("5-price", "A price change at noon", lastWith(/no longer true/)); ok((await sql("select state from public.ad_videos where key = '970004-iq-ad-a-v1'"))[0]!.state === "untrue", "the video itself is marked untrue");
// Snapchat is down while the stock runs out
let stockAt = 0; const s0 = (await camp("stock")); ok(s0?.state === "on", "the product whose stock will end is running", s0);
await until(8, 20, { "8:9": async () => { down.snapchat = true; await sql(`update public.taager_catalog set listing = jsonb_set(listing, '{stockAvailability,stockBucket}', '"0"'), detail = jsonb_set(detail, '{variant,merchantInfo,orderable}', 'false') where sku = 'ADSstock'`); stockAt = [...camps.values()].find((c) => c.name === s0!.name)!.spent; }, "8:17": async () => { down.snapchat = false; } });
const s1 = (await camp("stock"))!; ok(s1.state === "stopped" && s1.why === "out_of_stock", "out of stock stops the ad", s1); const real = [...camps.values()].find((c) => c.name === s1.name)!; ok(!real.on, "paused on Snapchat as soon as it answered again"); ok(real.spent - stockAt <= Number(s1.budget_usd) * 1.25 + 0.01, "while Snapchat was down the ad stayed inside its own day", { before: stockAt, after: real.spent });
ok(lastWith(/Pause this ad by hand now/), "after a quarter of an hour the owner is asked to pause it by hand"); ok(lastWith(/Snapchat does not answer me/), "and told that Snapchat does not answer"); shot("6-down", "Snapchat does not answer", lastWith(/Snapchat does not answer me/), lastWith(/Pause this ad by hand now/));
// a false winner: many orders, refused at the door
// Iraq: three right orders opened it; now one is wrong
ok((await sql("select state from public.ad_store_gates where store_code = 'iq'"))[0]!.state === "open", "three right orders in Taager open Iraq"); await until(9, 13); const iqOn = await camp("third"); ok(iqOn?.state === "on", "an Iraqi ad runs", [await sql("select name, state, why, budget_usd, asked_at, stopped_at from public.ad_campaigns"), await sql("select * from public.ad_store_gates"), await sql("select * from public.ads_used($1::timestamptz)", [iso()]), await sql("select b.sku, d.ok, d.reasons from public.ad_verdicts d join public.brain_listings b using (listing_id)")]); await sql("update public.ad_store_gates set state = 'checking', since = $1::timestamptz where store_code = 'iq'", [iso()]); answers = false; await until(10, 14);
const ask5 = lastWith(/in Taager/)!; ok(ask5 && ask5.keys.length && !/[+]?964|07\d{8}/.test(ask5.text), "the owner is asked about a new Iraqi order, without the customer's details", ask5?.text); shot("16-iraq", "One of the first five Iraqi orders", structuredClone(ask5)); const iqText = await tap(ask5, /^Wrong/); ok(/stopped all ads for this country/.test(iqText), "a wrong order is answered at once", iqText); await onTick(ads); ok(!(await sql("select 1 from public.ad_campaigns where store_code = 'iq' and state = 'on'")).length && ![...camps.values()].some((c) => c.on && /-iq-/.test(c.name)), "one wrong order stops every Iraqi ad at once"); answers = true;
await until(13, 9); ok(!(await sql("select 1 from public.ad_campaigns where store_code = 'iq' and state in ('on', 'proposed')")).length, "and nothing Iraqi is asked again until the owner opens it"); const fakes = await sql("select id, name, state, why from public.ad_campaigns where name like '970003-%' and state in ('on', 'stopped')"), fake = fakes.find((x) => ["loses_money", "refused_orders"].includes(x.why))!; ok(fake && fakes.every((x) => x.state === "stopped"), "the false winner stopped because of refused orders", fakes); const never = await sql("select kind, was_usd, now_usd from public.ad_changes where campaign_id = $1::uuid and kind = 'raise'", [fake.id]); shot("7-false-winner", "A false winner", lastWith(/^(An|\d+) ads? stopped[\s\S]*Refused orders/));
// the test: B lost, C took its place and lost too, then the winner grows inside the limits and goes to Meta
await set("visitors", "snapchat", "seg1"); await video("brand-sa-ad-a-v1", null, { version: "ad", topic: "brand", music: "licensed", idea: "How buying here works" });
await until(20, 10); const b = await camp("winner", "snapchat", "b"), cc = await camp("winner", "snapchat", "c"); ok(b?.state === "stopped" && b.why === "lost_test", "opening B lost the test", b); ok(cc?.state === "stopped" && cc.started_at > b!.stopped_at && Number(cc.first_usd) === 5, "opening C took its place, at the same budget", cc); shot("17-test", "Opening C replaces the loser", lastWith(/takes the place/));
const win = (await camp("winner"))!; ok(win.state === "on" && Number(win.budget_usd) > 10, "the winner got a higher budget after the owner's taps", win); const ups = await sql("select day, was_usd, now_usd from public.ad_changes where campaign_id = $1::uuid and kind = 'raise' order by at", [win.id]); ok(ups.every((u) => Number(u.now_usd) <= Number(u.was_usd) * 1.3 + 0.01) && new Set(ups.map((u) => String(u.day))).size === ups.length, "never more than 30% a day, once a day", ups);
const onMeta = await camp("winner", "meta"); ok(onMeta, "and only the winner went on to Meta", await sql("select name, channel, state from public.ad_campaigns")); ok(!(await sql("select 1 from public.ad_campaigns c join public.ad_videos v on v.id = c.video_id where c.channel = 'meta' and v.key ~ '^97000[23]-'")).length, "no loser on Meta"); shot("8-raise", "A higher budget needs your tap", lastWith(/Raise an ad/), lastWith(/won with delivered orders/));
await until(20, 11); const good = lastWith(/^Yesterday/)!; ok(/Best video: /.test(good.text) && /My advice/.test(good.text), "the morning message names the best video and one advice", good.text); shot("9-morning", "The morning message later in the month", good);
ok(await set("mode", "tiktok", "clicks"), "after the first winner TikTok may be switched on"); const brand = (await sql("select name, budget_usd, state, why, asked_at from public.ad_campaigns where listing_id is null")); ok(brandSeen > 0, "a brand video ran for past visitors", { brand, on: await sql("select name, budget_usd from public.ad_campaigns where state = 'on'") });
// a reel does very well for free; its product is no winner's rival
posted.filter((x) => x.network === "instagram").forEach((x, i, all) => { if (i === all.length - 1) return; }); const reelRow = (await sql("select z.ref, v.key from public.social_sends z join public.social_posts p on p.id = z.post_id join public.ad_videos v on v.id = p.video_id join public.brain_listings b on b.listing_id = v.listing_id where z.network = 'instagram' and z.state = 'posted' and p.kind = 'reel' and b.sku = 'ADSshelf' order by z.at desc limit 1"))[0]; ok(reelRow, "a reel of a product went out");
posted.find((x) => x.id === reelRow!.ref)!.views = 9000; await limits({ snapchat: { day: 80, month: 1500 }, meta: { day: 100, month: 1200 }, total: { day: 180, month: 2700 } }); await until(22, 12); const reelAsk = lastWith(/A free reel did well/); ok(reelAsk, "a reel that did well is proposed as one ad test", (await sql("select name, channel, state, why from public.ad_campaigns"))); shot("10-reel", "A free reel that did well", reelAsk); ok(creatives.some((c) => c.source_instagram_media_id === reelRow!.ref), "with the existing post, not a copy", { text: reelAsk!.text, creatives: creatives.map((c) => Object.keys(c)), ref: reelRow, camps: await sql("select name, state, why, have, ids from public.ad_campaigns where channel = 'meta'"), moves: await sql("select kind, error, tries, done_at from public.ad_moves order by id desc limit 6") });
// the credit ends on day 24
await until(25, 9); const open = [...camps.values()].filter((c) => c.channel === "snapchat" && c.on); ok(!open.length, "the credit ended: every Snapchat ad is off", open); ok(!(await sql("select 1 from public.ad_campaigns where channel = 'snapchat' and state = 'on'")).length && (await sql("select 1 from public.ad_campaigns where why = 'credit_ended'")).length, "for that reason"); shot("11-credit", "The free credit ends", lastWith(/free credit ended/));
before = started.length;
// the winner, now on Meta, sells every day and runs low: a warning with a lock the owner may ask for; the ad goes on, its budget does not grow
await until(26, 8); await sql(`update public.taager_catalog set listing = jsonb_set(listing, '{stockAvailability,stockBucket}', '"from_30_to_40"'), detail = jsonb_set(detail, '{variant,merchantInfo,remainingQuantity}', '33') where sku = 'ADSwinner'`); const lowAt = iso(); await until(29, 12);
const low = lastWith(/An advertised product runs low/); ok(low && !low.keys.length && /About 33 pieces left/.test(low.text) && /ask Taager to lock \d+ pieces/.test(low.text) && /https:\/\/taager\.com\/sa\/products\/970001/.test(low.text) && /I never send this request/.test(low.text) && !/preorder|exclusive/i.test(low.text), "an advertised product runs low: the lock is only suggested", { low, camps: await sql("select name, state, why, budget_usd from public.ad_campaigns where state = 'on'") }); shot("20-low", "An advertised product runs low", low);
ok([...chat.values()].filter((m) => /An advertised product runs low/.test(m.text)).length === 1, "once, not every day"); ok((await camp("winner", "meta"))?.state === "on" && !(await sql("select 1 from public.ad_changes h join public.brain_listings b using (listing_id) where b.sku = 'ADSwinner' and h.kind in ('start', 'raise') and h.at > $1::timestamptz", [lowAt])).length, "its ad goes on without a higher budget"); await until(31, 0); ok(!started.slice(before).some((n) => n.includes("-snapchat-")), "after the credit nothing starts on Snapchat"); ok(card < 0.005, "the card was never charged", card);

// ======== 4. after the month: the posts, the limits, the tables
const posts = await sql("select day::text as day, kind, topic, source, state, text from public.social_posts order by created_at"), out = posts.filter((p) => p.state === "approved"); ok(new Set(out.filter((p) => p.kind === "reel").map((p) => p.day)).size >= 26 && out.filter((p) => p.kind === "reel").length === new Set(out.filter((p) => p.kind === "reel").map((p) => p.day)).size, "one reel a day", out.map((p) => [p.day, p.kind]));
for (let i = 1; i <= posts.length; i++) ok(posts.slice(0, i).filter((p) => p.topic === "selling").length * 3 <= i + 0, "never more than one post in three sells", posts.slice(0, i)); ok(posts.some((p) => p.source === "deal"), "new deals were proposed as stories", posts.map((p) => p.source)); const dealAsk = lastWith(/^Post this offer today/)!.text, withVideo = await sql("select 1 from public.ad_videos v join public.country_listings l on (l.store_code, l.id) = (v.store_code, v.listing_id) where v.version = 'ad' and strpos($1, l.title) > 0", [dealAsk]); ok(withVideo.length > 0 !== /As an ad it needs a video first/.test(dealAsk), "a deal without an ad video says that one is needed", dealAsk); shot("12-posts", "Today's posts, and a file to post by hand", lastWith(/^Today's posts/), lastWith(/^Ready to post/)); shot("13-deal", "A new deal, the same day", lastWith(/^Post this offer today/));
for (const p of posts) ok(!languageFindings(p.text, "sa", { address: true }).length, "every post is in the store's one Arabic", { p, f: languageFindings(p.text, "sa", { address: true }) });
const hand = [...chat.values()].filter((m) => /^Ready to post/.test(m.text)); ok(hand.length && hand.every((m) => m.file && /Snapchat: https/.test(m.text) && /utm_medium=organic/.test(m.text)), "the owner gets the file, the text and a link for each network", hand[0]);
ok(posted.length >= 40 && posted.filter((x) => x.network === "instagram" && x.text).every((x) => /utm_source=instagram&utm_medium=organic/.test(x.text)), "Instagram and Facebook were posted through Meta", posted.length);
// an ended offer comes down
const deal = (await sql("select p.id, p.store_code, p.listing_id from public.social_posts p join public.social_sends z on z.post_id = p.id where p.source = 'deal' and z.state in ('posted', 'handed') limit 1"))[0]; ok(deal, "a deal went out"); now += 60_000; await sql("update public.social_sends set at = $1::timestamptz where post_id = $2::uuid", [iso(now - HOUR), deal!.id]); await reprice(deal!.listing_id, 100 * DIG[deal!.store_code]!);
now = START + 30 * DAY + 10 * HOUR; await clock(); await onTick(ads); await sql("select public.owner_channel_collect($1::timestamptz)", [iso()]); await deliver(bot); ok((await sql("select 1 from public.social_sends where post_id = $1::uuid and network = 'facebook' and state = 'removed'", [deal!.id])).length || !(await sql("select 1 from public.social_sends where post_id = $1::uuid and network = 'facebook'", [deal!.id])).length, "the ended offer was deleted on Facebook", await sql("select * from public.social_sends where post_id = $1::uuid", [deal!.id])); ok(lastWith(/Delete these posts/), "and the owner is told what to delete by hand"); shot("14-down", "An offer ended", lastWith(/Delete these posts/));
// lowering a limit stops the newest ads at once; without a limit nothing may start; an old button changes nothing
await set("day", "total", "1"); await onTick(ads); ok(![...camps.values()].some((c) => c.on), "a lowered limit stops what no longer fits", [...camps.values()].filter((c) => c.on)); await set("day", "total", ""); const any = (await sql("select id from public.ad_campaigns where state = 'stopped' limit 1"))[0]!; ok(await rpc("ads_approve", { p_campaign: any.id, p_budget: 10 }) !== "ok", "an empty limit lets nothing out");
ok((await refused(() => rpcAs("99999999-9999-4999-8999-999999999999")("owner_ads_set", { p_what: "live", p_key: "", p_value: "true" }))).includes("forbidden"), "nobody but the owner changes the settings"); ok((await refused(() => rpcAs("99999999-9999-4999-8999-999999999999")("owner_ads_tables", { p_store: null, p_days: 30 }))).includes("forbidden"), "or reads the tables");
// clicks instead of a connection
await limits({ snapchat: { day: 60, month: 2500 }, meta: { day: 60, month: 2500 }, total: { day: 130, month: 5000 } }); await set("mode", "meta", "clicks"); now = START + 31 * DAY + 10 * HOUR; await synced(); answers = false; await sql("update public.market_price_evidence set seen_at = $1::timestamptz", [iso()]); await sql("update public.ads_settings set decided_on = null");
const say = async () => { await sql("select public.owner_channel_collect($1::timestamptz)", [iso()]); await deliver(bot); }, metaAsk = async () => { await onTick(ads); await say(); const m = waiting(/won with delivered orders/).at(-1)!; ok(m, "the winner is proposed for Meta again after a technical stop", await sql("select name, state, why from public.ad_campaigns where channel = 'meta'")); await tap(m, /Start it/); return (await sql("select * from public.ad_campaigns where channel = 'meta' and state = 'on'"))[0]!; };
const again = await metaAsk(); before = calls.filter((c) => /graph/.test(c)).length; await onTick(ads); await say();
const list = lastWith(/Set up an ad/)!; ok(list && /Website address, exactly: https:\/\//.test(list.text) && /spending limit/.test(list.text), "without write access the same plan is a list of clicks", list?.text); shot("15-clicks", "The same plan as a list of clicks", structuredClone(list)); const used = await sql("select * from public.ads_used($1::timestamptz)", [iso()]); ok(Number(used.find((u) => u.scope === "meta")!.day_usd) >= 17.5, "the money counts before Done is pressed", used); await tap(list, /Done/); await onTick(ads); ok((await sql("select have from public.ad_campaigns where id = $1::uuid", [again.id]))[0]!.have === "running", "after Done it counts as running, without a second list"); await rpc("ads_pause", { p_campaign: again.id, p_why: "price_changed" }); await onTick(ads); await say(); ok(lastWith(/Switch off an ad now/), "and a stop is a list of three clicks"); await tap(lastWith(/Switch off an ad now/)!, /Done/);

// ======== 5. Creatify: the same plan, handed to a Claude session, which can allow nothing
await set("mode", "meta", "creatify"); now += DAY; await synced(); await sql("update public.ads_settings set decided_on = null"); const c5 = await metaAsk(), noApi: AdsDeps = { ...ads, platforms: { snapchat: ads.platforms.snapchat! } }; await onTick(noApi); await say(); ok(!camps.get("x") && !(await sql("select 1 from public.ad_moves where campaign_id = $1::uuid and done_at is not null", [c5.id])).length, "the clock leaves a Creatify step for the session"); shot("18-creatify", "A plan waits for Creatify", lastWith(/Creatify/));
const plan1 = await creatifyPlan(noApi) as Row, make = plan1.steps[0]; ok(make?.kind === "create" && make.items[0].params.campaign.status === "PAUSED" && make.items[0].params.campaign.spend_cap === String(Math.round(Number(c5.cap_usd) * 100)), "the plan makes it paused, with its cap", plan1);
const done = (move: number, x: Row) => creatifyReport(noApi, { action: "done", move, ...x }) as Promise<Row>, ids5 = { campaign: "k1", set: "k2", ad: "k3" };
ok((await done(make.move, { ids: ids5, seen: { running: false, budget_usd: 10 } })).state !== "ok", "without the cap read back the step is not done"); ok((await done(make.move, { ids: ids5, seen: { running: false, cap_usd: 5000, budget_usd: 10 } })).state !== "ok", "nor with a cap above ours"); ok((await done(make.move, { ids: ids5, seen: { running: false, cap_usd: Number(c5.cap_usd), budget_usd: Number(c5.budget_usd) } })).state === "ok", "with the right cap and budget it is"); 
const go = ((await creatifyPlan(noApi)) as Row).steps[0]; ok(go?.kind === "start", "then the start", go); ok((await done(go.move, { seen: { running: true, cap_usd: Number(c5.cap_usd), budget_usd: Number(c5.budget_usd) } })).state === "ok", "the start is reported"); ok((await done(999999, { seen: {} })).state !== "ok", "a step nobody handed out is refused");
ok((await creatifyReport(noApi, { action: "read", channel: "meta", rows: [{ campaign: c5.id, day: riyadh(), spent: 3, shown: 900, running: true }] }) as Row).state === "ok", "the session brings the numbers"); now += 55 * HOUR; await synced(); await clock(); ok((await sql("select why from public.ad_campaigns where id = $1::uuid", [c5.id]))[0]!.why === "no_numbers", "two days without numbers: it stops", await sql("select state, why from public.ad_campaigns where id = $1::uuid", [c5.id])); await onTick(noApi); await say(); ok(/Switch off an ad now/.test([...chat.values()].map((m) => m.text).filter((t) => /Switch off|Switched off/.test(t)).at(-1) ?? ""), "and the stop is a list of clicks at once, not an approval that waits");

// ======== 6. TikTok, brand videos, lessons
ok((await sql("select 1 from public.ad_campaigns where channel = 'tiktok'")).length === 0, "nothing ever started on TikTok: it had no budget");
const lessonsMade = await sql("select * from public.ad_lessons order by week, video"), ideas = await sql("select * from public.ad_ideas order by week, nth"); ok(new Set(lessonsMade.map((l) => String(l.week))).size >= 4 && lessonsMade.some((l) => l.result === "won" && l.video === named("winner")) && lessonsMade.some((l) => l.result === "lost" && l.video === named("loser")) && lessonsMade.some((l) => l.result === "early"), "a lesson for each video, once a week", lessonsMade.map((l) => [l.week, l.video, l.result])); ok(ideas.length && ideas.every((i) => /^[a-z0-9-]+-(sa|ae|om|eg|iq)-(ad|reel)-[a-z]-v\d+$/.test(i.key)), "and the next videos, by file name", ideas); shot("19-lessons", "The week's lessons", lastWith(/What the videos taught us/));

const tables = await sql("select to_jsonb(t) as t from public.ads_table_rows($1::date, $2::date) t", [riyadh(START), riyadh(START + 31 * DAY)]);
const outFile = process.argv[process.argv.indexOf("--out") + 1]; if (process.argv.includes("--out") && outFile) writeFileSync(outFile, JSON.stringify({ shots, tables: tables.map((t) => t.t) }));
console.log(`ads-month-sim: ${checks} checks passed over ${hours} pretend hours, ${orders} orders, ${posted.length} posts, ${chat.size} messages.`);
console.log("most spent against the limits: " + Object.entries(peak).map(([k, v]) => `${k} $${v.toFixed(2)}`).join(", ") + `; card $${card.toFixed(2)}; credit left $${credit.toFixed(2)}`);
await db.end(); await api.end(); await admin.unsafe(`drop database if exists ${DB} with (force)`); await admin.end();
