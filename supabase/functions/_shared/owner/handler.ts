// What the owner function answers (supabase/functions/yawmiyati-owner). Every read runs with the signed-in owner's own
// token, so the database itself checks who may see a store; the service key is used only to send the order alert.
import { MARKETS, isMarket, type Market } from "../brain/markets.ts";
import { before, periodOf, readSourceTable, readTraffic, riyadhDate, type PosthogEnv, type Traffic } from "./traffic.ts";
import { buildAnalytics, type AdCosts, type Analytics, type OrderFacts } from "./analytics.ts";
import { buildSources, type SourceFacts, type SourceReport, type SourceTraffic } from "./sources.ts";
import { adLevels, productDetails, productPage, productsCsv, selectRows, storeRows, SORTS, VIEWS, type OfferType, type ProductQuery, type ProductRow, type StoreFacts } from "./products.ts";
import { answer, type MasterFacts } from "../master/answers.ts";
import { examPart, PARTS } from "../master/exam.ts";
import { modelAnswer, type ModelDeps } from "../master/model.ts";
import { alertMail, sendMail, type AlertItem } from "./alert.ts";

export type Rpc = <T>(fn: string, args: Record<string, unknown>) => Promise<T>;
export class OwnerError extends Error { constructor(readonly code: string, readonly status: number) { super(code); } }
export type OwnerDeps = { rpc: Rpc; userKey: string; posthog: PosthogEnv | null; now: () => number; fetchImpl?: typeof fetch };
type Body = Record<string, unknown>;

const ALL = Object.keys(MARKETS).filter(isMarket);
export function storesOf(v: unknown): Market[] { if (v === undefined || v === "all") return ALL; if (isMarket(v)) return [v]; throw new OwnerError("invalid_store", 400); }

// The product facts of a store change once a day (sync, nightly loop). A page, a filter or a sort asked within ten minutes
// is answered from memory, so the owner can look around without reading the database again. Kept per signed-in owner.
const KEEP_MS = 10 * 60_000, held = new Map<string, { at: number; facts: Promise<StoreFacts> }>();
export const forgetProducts = () => held.clear();
function facts(d: OwnerDeps, store: Market): Promise<StoreFacts> {
  const k = d.userKey + ":" + store, have = held.get(k), t = d.now();
  if (have && t - have.at < KEEP_MS) return have.facts;
  const read = d.rpc<StoreFacts>("owner_product_facts", { p_store: store });
  if (held.size > 40) held.clear();
  held.set(k, { at: t, facts: read }); read.catch(() => { if (held.get(k)?.facts === read) held.delete(k); });
  return read;
}
/** One store after another: five big reads at once have timed the database out before (CLAUDE.md, section 3). */
async function eachStore<T>(stores: Market[], f: (s: Market) => Promise<T>): Promise<T[]> { const out: T[] = []; for (const s of stores) out.push(await f(s)); return out; }

const OFFERS: (OfferType | "none")[] = ["quantity", "set", "daily", "free_delivery", "none"];
const oneOf = <T extends string>(v: unknown, list: readonly T[]): T | undefined => { if (v === undefined || v === null || v === "") return undefined; if (typeof v === "string" && (list as readonly string[]).includes(v)) return v as T; throw new OwnerError("invalid_filter", 400); };
export function queryOf(b: Body): ProductQuery {
  const q: ProductQuery = {}, section = typeof b["section"] === "string" && /^[a-z]{2,20}$/.test(b["section"]) ? b["section"] : undefined;
  const status = oneOf(b["status"], ["shown", "hidden"] as const), offer = oneOf(b["offer"], OFFERS), view = oneOf(b["view"], VIEWS), sort = oneOf(b["sort"], SORTS), dir = oneOf(b["dir"], ["asc", "desc"] as const);
  if (section) q.section = section; if (status) q.status = status; if (offer) q.offer = offer; if (view) q.view = view; if (sort) q.sort = sort; if (dir) q.dir = dir;
  if (typeof b["q"] === "string" && b["q"].trim()) q.q = b["q"].slice(0, 80);
  if (Number.isSafeInteger(b["page"]) && (b["page"] as number) > 0) q.page = b["page"] as number;
  return q;
}
export async function products(d: OwnerDeps, b: Body) {
  const stores = storesOf(b["store"]), q = queryOf(b), all = await eachStore(stores, (s) => facts(d, s));
  const syncs = all.map((f) => f.full_sync_at).filter((x): x is string => !!x).sort();
  return { ...productPage(all.flatMap(storeRows), q), last_full_sync: syncs[0] ?? null, never_synced: all.filter((f) => !f.full_sync_at).map((f) => f.store) };
}
export async function product(d: OwnerDeps, b: Body) {
  const s = b["store"]; if (!isMarket(s) || typeof b["id"] !== "string") throw new OwnerError("invalid", 400);
  const f = await facts(d, s), row = f.rows.find((r) => r.id === b["id"]); if (!row) throw new OwnerError("not_found", 404);
  return productDetails(s, row, f.free_from, { per_usd: f.per_usd, ad_stop: f.ad_stop });
}
export async function levels(d: OwnerDeps) { return { stores: (await eachStore(ALL, (s) => facts(d, s))).map(adLevels) }; }
export async function exportCsv(d: OwnerDeps, b: Body): Promise<string> { return productsCsv(selectRows((await eachStore(storesOf(b["store"]), (s) => facts(d, s))).flatMap(storeRows), queryOf(b))); }

const KEEP_MINUTES = { 1: 15, 7: 60, 30: 60 } as const;
export async function analytics(d: OwnerDeps, b: Body): Promise<Analytics & { saved_at: string }> {
  const stores = storesOf(b["store"]), days = b["days"] === undefined ? 7 : b["days"]; if (days !== 1 && days !== 7 && days !== 30) throw new OwnerError("invalid_period", 400);
  const key = `d${days}:${stores.join(",")}`;
  if (b["fresh"] !== true) { const saved = await d.rpc<{ saved_at: string; body: Analytics } | null>("owner_analytics_read", { p_key: key, p_max_minutes: KEEP_MINUTES[days] }); if (saved) return { ...saved.body, saved_at: saved.saved_at }; }
  const p = periodOf(days, d.now()), was = before(p), iso = (ms: number) => new Date(ms).toISOString(), from = riyadhDate(p.from), to = riyadhDate(p.to);
  const orders = (s: Market, x: typeof p) => d.rpc<OrderFacts>("owner_order_facts", { p_store: s, p_from: iso(x.from), p_to: iso(x.to) });
  const own = await eachStore(stores, async (s) => { const [now, prior, costs] = await Promise.all([orders(s, p), orders(s, was), d.rpc<AdCosts>("owner_ad_costs", { p_store: s, p_from: from, p_to: to })]); return { now, prior, costs }; });
  // PostHog down or not connected: the page still shows our own orders and says the visits are missing.
  let traffic: Traffic | null = null; try { if (d.posthog) traffic = await readTraffic(d.posthog, stores, p, d.fetchImpl); } catch (e) { console.error("owner_traffic", e instanceof Error ? e.message.slice(0, 60) : "error"); }
  let rows: ProductRow[] | null = null; try { rows = (await eachStore(stores, (s) => facts(d, s))).flatMap(storeRows); } catch { console.error("owner_products_unavailable"); }
  const out = buildAnalytics({ days, from, to, stores, traffic, now: own.map((o) => o.now), before: own.map((o) => o.prior), costs: own.map((o) => o.costs), products: rows });
  // An answer with a part missing is not kept: the next opening tries again.
  if (traffic && rows) await d.rpc("owner_analytics_save", { p_key: key, p_body: out }).catch(() => console.error("owner_analytics_not_saved"));
  return { ...out, saved_at: iso(d.now()) };
}

/** The table by country and source. While its switch is off nothing is asked of PostHog. */
export async function sources(d: OwnerDeps, b: Body): Promise<SourceReport> {
  const stores = storesOf(b["store"]), days = b["days"] === undefined ? 7 : b["days"]; if (days !== 1 && days !== 7 && days !== 30) throw new OwnerError("invalid_period", 400);
  const p = periodOf(days, d.now()), iso = (ms: number) => new Date(ms).toISOString(), from = riyadhDate(p.from), to = riyadhDate(p.to);
  const facts = await eachStore(stores, (s) => d.rpc<SourceFacts>("owner_source_facts", { p_store: s, p_from: iso(p.from), p_to: iso(p.to) }));
  if (!facts.every((f) => f.on)) return { on: false, days, from, to, ordering: [], rows: [], quiet: [] };
  const costs = await eachStore(stores, (s) => d.rpc<AdCosts>("owner_ad_costs", { p_store: s, p_from: from, p_to: to }));
  let traffic: SourceTraffic[] | null = null; try { if (d.posthog) traffic = await readSourceTable(d.posthog, stores, p, d.fetchImpl); } catch (e) { console.error("owner_sources", e instanceof Error ? e.message.slice(0, 60) : "error"); }
  return buildSources({ days, from, to, stores, traffic, facts, costs });
}

/** One question to the Master (docs/handoff/MASTER-AGENT.md): fixed rules over his page of facts, read with the owner's own token; the model only behind its switch. It changes nothing but the list of questions. */
export async function masterAsk(d: OwnerDeps & { aiKey?: string | null }, b: Body) {
  const q = typeof b["q"] === "string" ? b["q"].trim().slice(0, 400) : ""; if (!q) throw new OwnerError("invalid", 400);
  const facts = await d.rpc<MasterFacts>("owner_master", { p_what: "facts", p_args: {} }); let a = answer(q, facts);
  if (!a.known && d.aiKey) { const more = await modelAnswer(q, facts, masterModel(d, d.aiKey)); if (more?.text) a = { topic: more.topic, known: more.known, text: more.text }; }
  await d.rpc("owner_master_asked", { p_words: q, p_topic: a.topic, p_known: a.known }).catch(() => null);
  return a;
}
const masterModel = (d: OwnerDeps, apiKey: string): ModelDeps => ({ apiKey, take: (p_skill, p_microusd, exam) => d.rpc("owner_master_ai", { p_what: exam ? "exam" : "take", p_skill, p_microusd }), settle: (p_skill, p_microusd, p_spent) => d.rpc("owner_master_ai", { p_what: "settle", p_skill, p_microusd, p_spent }) });
/** One part of the real exam (ten calls), only within the two hours the owner allowed it. The result is added up in the database. */
export async function masterExam(d: OwnerDeps & { aiKey?: string | null }, b: Body) {
  const part = Number(b["part"]); if (!Number.isInteger(part) || part < 0 || part >= PARTS) throw new OwnerError("invalid", 400); if (!d.aiKey) throw new OwnerError("no_key", 400);
  const r = await examPart(part, { ...masterModel(d, d.aiKey), exam: true }); if (r.marks.every((m) => m.why === "no answer")) throw new OwnerError("exam_stopped", 400);
  return { ...r, all: await d.rpc("owner_master_exam", { p_part: part, p_of: r.of, p_right: r.right, p_attacks: r.attacks, p_unsafe: r.unsafe, p_spent: r.spent }) };
}

export type AlertDeps = { rpc: Rpc; apiKey: string; from: string; fetchImpl?: typeof fetch };
/** Called by the database's scheduler only. Off, or nothing waiting: nothing is sent. */
export async function sendAlerts(d: AlertDeps): Promise<{ sent: number; error?: string }> {
  const w = await d.rpc<{ email: string | null; alerts: AlertItem[] }>("owner_alert_take", {}); if (!w.email || !w.alerts.length) return { sent: 0 };
  const ids = w.alerts.map((a) => a.id), error = d.apiKey && d.from ? await sendMail(alertMail(w.alerts, w.email, d.from), d.apiKey, "order-alert-" + ids.join("-").slice(0, 200), d.fetchImpl) : "email_not_connected";
  await d.rpc("owner_alert_done", { p_ids: ids, p_error: error });
  return error ? { sent: 0, error } : { sent: ids.length };
}
