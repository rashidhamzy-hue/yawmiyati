// What the watcher does when something is due (docs/handoff/WATCH.md). It looks and reports; it never repairs, never orders, never updates.
import { MARKETS, type Market } from "../brain/markets.ts";
import { ORDER_REGIONS } from "../order/regions.ts";
import { quoteOrder } from "../order/price-order.ts";
import type { WooCreds } from "../order/woo-order.ts";
import { readOrderSite, type SiteRead } from "../learn/woo-site.ts";
import { hogql, type PosthogEnv } from "../owner/traffic.ts";

/** The version of tools/connector/yawmiyati-orders.php that belongs on every order site: the start of its SHA-256 (a test compares it with the file). */
export const ORDER_FILE = "9d5b4494ab041931";
export type Shown = { listing_id: string; slug: string; price_minor: number; sale_price_minor: number | null };
export type Job = { kind: "dry_order"; store: Market; free_from: number | null; products: Shown[] | null } | { kind: "order_site" | "site_daily" | "site_products" | "pages"; store: Market } | { kind: "usage" };
export type Result = { kind: string; store: Market; ok: boolean; why?: string; detail?: Record<string, unknown> };
export type LookDeps = {
  /** The shop's own address, as a visitor types it. */
  shop: string; orderUrl: string; anonKey: string; cronSecret: string; woo: (m: Market) => Promise<WooCreds | null>; fetch: typeof fetch; now: () => number;
  posthog: PosthogEnv | null; /** A Cloudflare key that may only read the account's figures. */ cloudflareKey: string | null; wait?: (ms: number) => Promise<void>;
  /** The database hides, brings back and closes the alarm from what an order site holds (woo_site_apply). */ applySite?: (m: Market, read: SiteRead) => Promise<void>;
};
// Well-formed and belonging to nobody we know: they reach only our own order function, are never written down and never called.
const DRY_PHONE: Record<Market, string> = { sa: "0532718496", ae: "0523718496", om: "92718496", eg: "01032718496", iq: "07732718496" };
const AGENT = "yawmiyati-watch/1";

/** One product: its page, its price there, then the order function with every real step up to the order site. */
async function tryOne(d: LookDeps, store: Market, p: Shown, freeFrom: number | null): Promise<{ ok: true; ms: number } | { ok: false; why: string; next: boolean }> {
  const shown = p.sale_price_minor !== null && p.sale_price_minor > 0 && p.sale_price_minor < p.price_minor ? p.sale_price_minor : p.price_minor, digits = MARKETS[store].minorDigits;
  let page = "";
  try {
    const r = await d.fetch(`${d.shop}/${store}/p/${encodeURIComponent(p.slug)}`, { headers: { "user-agent": AGENT, accept: "text/html" }, redirect: "error", signal: AbortSignal.timeout(20_000) });
    if (!r.ok) return { ok: false, why: "page", next: r.status < 500 }; page = await r.text();
  } catch { return { ok: false, why: "page", next: false }; }
  // Read as numbers: the page writes 199.00 as "199" and 7.900 as "7.9".
  if (![...page.matchAll(/"price":\s*"?(\d+(?:\.\d+)?)"?/g)].some((m) => Math.round(Number(m[1]) * 10 ** digits) === shown)) return { ok: false, why: "price", next: true };
  const region = ORDER_REGIONS[store][0]!.value;
  const q = quoteOrder(store, [{ kind: "item", listing_id: p.listing_id, quantity: 1 }], [{ ...p, sku: "x", list_price_minor: p.price_minor, quantity_offers: [] }], { free_delivery: freeFrom ? { threshold_minor: freeFrom } : null, bundles: [] }, region);
  if (!q.ok) return { ok: false, why: "price", next: true };
  const t0 = d.now(); let status = 0, said: Record<string, unknown> | null = null;
  try {
    const r = await d.fetch(d.orderUrl, { method: "POST", redirect: "error", signal: AbortSignal.timeout(45_000),
      headers: { "content-type": "application/json", apikey: d.anonKey, authorization: "Bearer " + d.anonKey, origin: d.shop, "user-agent": AGENT, "x-cron-secret": d.cronSecret },
      body: JSON.stringify({ market: store, event_id: crypto.randomUUID(), lines: [{ kind: "item", listing_id: p.listing_id, quantity: 1 }], destination: region, expected_total_minor: q.quote.total_minor,
        form: { name: "سلمى الهاشمي", phone: DRY_PHONE[store], city: region, address: "شارع الجامع، بناية ٥، الطابق الثاني", notes: "" } }) });
    status = r.status; said = await r.json().catch(() => null) as Record<string, unknown> | null;
  } catch { return { ok: false, why: "order_function", next: false }; }
  const s = said?.["status"];
  if (s === "dry_ok") return { ok: true, ms: d.now() - t0 };
  if (s === "dry_failed") return { ok: false, why: "order_site", next: false };
  if (s === "checkout_off") return { ok: false, why: said?.["why"] === "sync" ? "sync_closed" : "closed", next: false };
  if (s === "price_changed") return { ok: false, why: "price", next: true };
  if (s === "short" || s === "unavailable") return { ok: false, why: "stock", next: true };
  if (s === "refused" || s === "fix_form") return { ok: false, why: "refused", next: false };
  // "try again": the function runs, but what is behind it did not answer. Anything else: the function itself is broken.
  return { ok: false, why: s === "try_again" ? "database" : "order_function", next: false };
}
export async function dryOrder(d: LookDeps, j: Extract<Job, { kind: "dry_order" }>): Promise<Result> {
  if (!j.products?.length) return { kind: j.kind, store: j.store, ok: false, why: "empty" };
  let why = "";
  // A product that has just changed or sold out is not a fault: the next one is tried. Three in a row are.
  for (const p of j.products) { const r = await tryOne(d, j.store, p, j.free_from); if (r.ok) return { kind: j.kind, store: j.store, ok: true, detail: { ms: r.ms } }; why = r.why; if (!r.next) break; }
  return { kind: j.kind, store: j.store, ok: false, why };
}

/** One question to the order site: does it answer, may our key write, is our file there in the right version, can it search. */
export async function orderSite(d: LookDeps, store: Market, daily: boolean): Promise<{ look: Result; day: Result | null }> {
  const say = (ok: boolean, why?: string) => ({ kind: "order_site", store, ok, ...(why ? { why } : {}) }), fail = (why: string) => ({ look: say(false, why), day: daily ? { kind: "site_daily", store, ok: false, why } : null });
  const c = await d.woo(store); if (!c || !c.url.startsWith("https://")) return fail("not_linked");
  let status = 0, b: Record<string, unknown> | null = null;
  try {
    const r = await d.fetch(new URL("/wp-json/wc-ym/v1/look", c.url), { method: "POST", redirect: "error", signal: AbortSignal.timeout(daily ? 40_000 : 20_000),
      headers: { "content-type": "application/json", accept: "application/json", "user-agent": AGENT, authorization: "Basic " + btoa(c.key + ":" + c.secret) }, body: JSON.stringify(daily ? { daily: true } : {}) });
    status = r.status; b = await r.json().catch(() => null) as Record<string, unknown> | null;
  } catch { return fail("not_answering"); }
  if (status === 401 || status === 403) return fail("key_refused");
  if (status === 404 && b?.["code"] === "rest_no_route") return fail("file_missing");
  if (status !== 200 || !b || typeof b["file"] !== "string") return fail("not_answering");
  if (b["file"] !== ORDER_FILE) return fail("file_old");
  if (b["search"] !== true) return fail("search");
  if (!daily) return { look: say(true), day: null };
  const rows = (k: string) => (Array.isArray(b![k]) ? b![k] as Record<string, unknown>[] : []), soon = d.now() + 14 * 86_400_000;
  return { look: say(true), day: { kind: "site_daily", store, ok: true, detail: {
    updates: rows("updates").slice(0, 20).map((u) => String(u["what"] ?? "").slice(0, 60)).filter(Boolean).sort(),
    // A certificate nobody could read is told like one that ends: it is the same question for the owner.
    certificates: rows("certificates").flatMap((x) => { const at = Date.parse(String(x["ends"] ?? "")); return at > soon ? [] : [{ host: String(x["host"] ?? "").slice(0, 80), ends: Number.isFinite(at) ? new Date(at).toISOString().slice(0, 10) : null }]; }) } } };
}

/** The pages a customer may ask for: delivery and returns, privacy, terms. Each must open and say something, not only draw its frame. */
export const CUSTOMER_PAGES = ["shipping-returns", "privacy", "terms"] as const;
export async function customerPages(d: LookDeps, store: Market): Promise<Result> {
  for (const topic of CUSTOMER_PAGES) {
    const path = `/${store}/info/${topic}`; let page = "";
    try {
      const r = await d.fetch(d.shop + path, { headers: { "user-agent": AGENT, accept: "text/html" }, redirect: "error", signal: AbortSignal.timeout(20_000) });
      if (r.ok) page = await r.text();
    } catch { /* said below */ }
    const words = (/<main[\s\S]*<\/main>/.exec(page)?.[0] ?? "").replace(/<(script|style)[\s\S]*?<\/\1>/g, "").replace(/<[^>]+>/g, " ").match(/[\u0621-\u064a]{2,}/g) ?? [];
    if (!page.includes(path) || words.length < 60) return { kind: "pages", store, ok: false, why: topic };
  }
  return { kind: "pages", store, ok: true };
}

type Used = { item: string; used: number | null; how: "read" | "estimate" | "none"; note?: string };
/** Cloudflare's requests of today (all sites of the account share one limit) and PostHog's events of this month. */
export async function usage(d: LookDeps): Promise<Used[]> {
  const out: Used[] = [], day = new Date(d.now()).toISOString().slice(0, 10); let views: number | null = null;
  if (d.posthog) try {
    const r = (await hogql(d.posthog, "select countIf(timestamp >= toStartOfMonth(now())) as month, countIf(event = '$pageview' and timestamp >= toStartOfDay(now())) as views from events where timestamp >= toStartOfMonth(now()) - interval 1 day", d.fetch))[0];
    if (r) { out.push({ item: "visitor_events", used: Number(r["month"]) || 0, how: "read" }); views = Number(r["views"]) || 0; }
  } catch { /* said below: no figure this time */ }
  let requests: number | null = null;
  if (d.cloudflareKey) try {
    const ask = async (path: string, init: RequestInit = {}) => (await d.fetch("https://api.cloudflare.com/client/v4" + path, { ...init, redirect: "error", signal: AbortSignal.timeout(15_000), headers: { authorization: "Bearer " + d.cloudflareKey, "content-type": "application/json" } })).json() as Promise<Record<string, never>>;
    const id = String((((await ask("/accounts")) as unknown as { result: { id: string }[] }).result[0] as { id: string }).id);
    const g = await ask("/graphql", { method: "POST", body: JSON.stringify({ query: `query($a:String!,$d:Date!){viewer{accounts(filter:{accountTag:$a}){workersInvocationsAdaptive(limit:1000,filter:{date:$d}){sum{requests}}}}}`, variables: { a: id, d: day } }) }) as unknown as { data: { viewer: { accounts: { workersInvocationsAdaptive: { sum: { requests: number } }[] }[] } } };
    requests = g.data.viewer.accounts[0]!.workersInvocationsAdaptive.reduce((n, x) => n + x.sum.requests, 0);
  } catch { /* the estimate below */ }
  out.push(requests !== null ? { item: "site_requests", used: requests, how: "read" } : views !== null ? { item: "site_requests", used: views * 25, how: "estimate", note: "Page views today × 25. Visitors who refuse measuring and robots are not in it." } : { item: "site_requests", used: null, how: "none" });
  return out;
}

export async function look(d: LookDeps, jobs: readonly Job[]): Promise<{ results: Result[]; usage: Used[] }> {
  const daily = new Set(jobs.flatMap((j) => (j.kind === "site_daily" ? [j.store] : []))), sites = new Set(jobs.flatMap((j) => (j.kind === "site_daily" || j.kind === "order_site" ? [j.store] : [])));
  const dry = async () => { const out: Result[] = []; for (const j of jobs) if (j.kind === "dry_order") out.push(await dryOrder(d, j)); return out; }; // one after another: the database is shared with customers
  const texts = async () => { const out: Result[] = []; for (const j of jobs) if (j.kind === "pages") out.push(await customerPages(d, j.store)); return out; };
  // A site where something was missing is read again; what it holds is judged by the database, in the same words as at night. Unread: the next hour tries again.
  const again = async () => { for (const j of jobs) if (j.kind === "site_products" && d.applySite) try { const w = await d.woo(j.store); if (w) await d.applySite(j.store, await readOrderSite({ origin: w.url, key: w.key, secret: w.secret }, d.fetch)); } catch (e) { console.warn("site_products_unread", j.store, e instanceof Error ? e.message.slice(0, 80) : "error"); } };
  const [a, b, c, t] = await Promise.all([dry(), Promise.all([...sites].map((s) => orderSite(d, s, daily.has(s)))), jobs.some((j) => j.kind === "usage") ? usage(d).catch(() => []) : [], texts(), again()]);
  return { results: [...a, ...t, ...b.flatMap((x) => (x.day ? [x.look, x.day] : [x.look]))], usage: c };
}
