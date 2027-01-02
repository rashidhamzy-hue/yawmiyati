// What the owner's Analytics page asks PostHog (docs/handoff/ADMIN-PAGES-2026-12-27.md). Counts by group only: no query
// returns a person, a visit, an address or a phone. Staging visits are left out and visitors who refuse cookies are
// counted in memory-only mode, exactly as in the store's nightly figures (_shared/learn/posthog.ts).
// The key stays in the function's secrets. This file does not import learn/posthog.ts on purpose: a change there deploys
// the nightly loop.
import { isMarket, type Market } from "../brain/markets.ts";
import type { SourceTraffic } from "./sources.ts";

export type PosthogEnv = { host: string; projectId: string; apiKey: string };
/** `from` and `to` in UTC milliseconds; the period before is the same length, `days` earlier. */
export type Period = { days: 1 | 7 | 30; from: number; to: number };
const HOUR = 3600_000, DAY = 24 * HOUR;
/** Every store's day starts at midnight in Riyadh, so one page never mixes four clocks. */
const RIYADH = 3 * HOUR;
export function periodOf(days: 1 | 7 | 30, now: number): Period {
  const midnight = Math.floor((now + RIYADH) / DAY) * DAY - RIYADH;
  return { days, from: midnight - (days - 1) * DAY, to: now };
}
export const before = (p: Period): Period => ({ days: p.days, from: p.from - p.days * DAY, to: p.to - p.days * DAY });
export const riyadhDate = (ms: number) => new Date(ms + RIYADH).toISOString().slice(0, 10);

const secs = (ms: number) => { const s = Math.floor(ms / 1000); if (!Number.isSafeInteger(s) || s <= 0) throw Error("invalid_period"); return s; };
const at = (p: Period) => `timestamp >= toDateTime(${secs(p.from)}) and timestamp < toDateTime(${secs(p.to)})`;
/** A shop run on somebody's own computer (an address that begins with 127.) is a test, never a visitor: 328 made-up events of 1 January 2027 stand in the data. */
export const REAL_VISIT = "not startsWith(ifNull(toString(properties.$host), ''), '127.')";
const where = (stores: readonly Market[]) => { if (!stores.length || !stores.every(isMarket)) throw Error("invalid_store"); return `properties.market in (${stores.map((s) => `'${s}'`).join(", ")}) and properties.staging = false and ${REAL_VISIT}`; };
const STEPS = "('$pageview','product_viewed','add_to_cart','checkout_started','order_submitted')";

/** Totals of the period and of the one before, and how many visits reached each step. */
export const totalsQuery = (s: readonly Market[], p: Period) => `select if(timestamp >= toDateTime(${secs(p.from)}), 'now', 'before') as period, uniq(distinct_id) as visitors, uniq(properties.$session_id) as visits,
 countIf(event = 'product_viewed') as product_views, countIf(event = 'add_to_cart') as added, countIf(event = 'checkout_started') as forms,
 uniqIf(properties.$session_id, event = 'product_viewed') as visits_product, uniqIf(properties.$session_id, event = 'add_to_cart') as visits_added, uniqIf(properties.$session_id, event = 'checkout_started') as visits_form
from events where ((${at(p)}) or (${at(before(p))})) and ${where(s)} and event in ${STEPS} group by period`;
/** Visitors of each store on one day, for the owner's morning message. */
export const visitorsQuery = (s: readonly Market[], p: Period) => `select properties.market as market, uniq(distinct_id) as visitors from events where ${at(p)} and ${where(s)} and event in ${STEPS} group by market`;
/** Visits and orders by where the visit came from, down to the ad's name. */
export const sourcesQuery = (s: readonly Market[], p: Period) => `select properties.market as market, ifNull(toString(properties.ym_last_source), 'direct') as source, ifNull(toString(properties.ym_last_medium), '') as medium, ifNull(toString(properties.ym_last_campaign), '') as campaign,
 ifNull(toString(properties.ym_last_content), '') as ad, ifNull(toString(properties.ym_paid_click), '') as paid_click, uniq(properties.$session_id) as visits, countIf(event = 'order_submitted') as orders
from events where ${at(p)} and ${where(s)} and event in ${STEPS} group by market, source, medium, campaign, ad, paid_click order by visits desc limit 500`;
/** The owner's table by country and source (sources.ts). One person who came from two places counts once in each. */
export const sourceTableQuery = (s: readonly Market[], p: Period) => `select properties.market as market, ifNull(toString(properties.ym_last_source), 'direct') as source, ifNull(toString(properties.ym_last_medium), '') as medium, ifNull(toString(properties.ym_paid_click), '') as paid_click,
 uniq(distinct_id) as visitors, countIf(event = 'product_viewed') as product_views, countIf(event = 'checkout_started') as forms
from events where ${at(p)} and ${where(s)} and event in ${STEPS} group by market, source, medium, paid_click order by visitors desc limit 1000`;
const place = (field: string, name: string) => (s: readonly Market[], p: Period) => `select ifNull(toString(properties.${field}), '') as ${name}, uniq(properties.$session_id) as visits
from events where ${at(p)} and ${where(s)} and event = '$pageview' group by ${name} order by visits desc limit 12`;
export const countriesQuery = place("$geoip_country_name", "name"), citiesQuery = place("$geoip_city_name", "name"), devicesQuery = place("$device_type", "name");
export const hoursQuery = (s: readonly Market[], p: Period) => `select toHour(timestamp + toIntervalHour(3)) as hour, uniq(properties.$session_id) as visits
from events where ${at(p)} and ${where(s)} and event = '$pageview' group by hour order by hour limit 24`;
/** A visitor whose first page in the 90 days before the period is older than the period came back. */
export const returningQuery = (s: readonly Market[], p: Period) => `select countIf(first < toDateTime(${secs(p.from)})) as returning, countIf(first >= toDateTime(${secs(p.from)})) as new from (
 select distinct_id, min(timestamp) as first, max(timestamp) as last from events where timestamp >= toDateTime(${secs(p.from - 90 * DAY)}) and timestamp < toDateTime(${secs(p.to)}) and ${where(s)} and event = '$pageview' group by distinct_id)
where last >= toDateTime(${secs(p.from)})`;
export const productsQuery = (s: readonly Market[], p: Period) => `select properties.market as market, properties.slug as slug, countIf(event = 'product_viewed') as views, countIf(event = 'add_to_cart') as added
from events where ${at(p)} and ${where(s)} and event in ('product_viewed','add_to_cart') and properties.slug is not null group by market, slug order by views desc limit 1000`;
/** Words are counted by visit, so one shopper typing a word three times counts once. */
export const searchesQuery = (s: readonly Market[], p: Period) => `select lower(trim(toString(properties.query))) as query, uniqIf(properties.$session_id, event = 'search_typed') as searches, uniqIf(properties.$session_id, event = 'search_no_results') as nothing
from events where ${at(p)} and ${where(s)} and event in ('search_typed','search_no_results') group by query order by searches desc limit 200`;

/** The page each visit began on, and whether it went on to a second page. Grouped by page: no visit and no person leaves the query. */
export const entryQuery = (s: readonly Market[], p: Period) => `select market, kind, slug, count() as visits, countIf(pages > 1) as went_on from (
 select properties.$session_id as visit, argMin(toString(properties.market), timestamp) as market, argMin(toString(properties.page_type), timestamp) as kind, argMin(ifNull(toString(properties.page_slug), ''), timestamp) as slug, uniq(concat(toString(properties.page_type), '/', ifNull(toString(properties.page_slug), ''))) as pages
 from events where ${at(p)} and ${where(s)} and event = '$pageview' group by visit)
group by market, kind, slug order by visits desc limit 500`;

type Row = Record<string, unknown>;
export async function hogql(env: PosthogEnv, query: string, f: typeof fetch): Promise<Row[]> {
  const host = new URL(env.host);
  if (host.protocol !== "https:" || !/^\d+$/.test(env.projectId)) throw Error("posthog_not_configured");
  const res = await f(new URL(`/api/projects/${env.projectId}/query/`, host), { method: "POST", redirect: "error", signal: AbortSignal.timeout(30_000),
    headers: { authorization: "Bearer " + env.apiKey, "content-type": "application/json" }, body: JSON.stringify({ query: { kind: "HogQLQuery", query } }) });
  if (!res.ok) throw Error("posthog_http_" + res.status);
  const body = await res.json() as { columns?: unknown; results?: unknown };
  if (!Array.isArray(body.columns) || !Array.isArray(body.results)) throw Error("posthog_bad_payload");
  const names = body.columns.map(String);
  return (body.results as unknown[][]).map((row) => Object.fromEntries(names.map((c, i) => [c, row[i]])));
}
const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : typeof v === "string" && /^\d+$/.test(v) ? Number(v) : 0);
const text = (v: unknown, max: number) => String(v ?? "").replace(/[^\p{L}\p{N} ._\-|+&'()]/gu, "").trim().slice(0, max);
const slugOk = (v: unknown): v is string => typeof v === "string" && /^[a-z0-9][a-z0-9-]{1,159}$/.test(v);
/** A long number in the search box could be somebody's phone: such a search is never shown. */
const personal = (q: string) => (q.match(/\p{N}/gu)?.length ?? 0) >= 6;

export type Totals = { visitors: number; visits: number; product_views: number; added: number; forms: number; visits_product: number; visits_added: number; visits_form: number };
export type SourceVisits = { market: Market; source: string; medium: string; campaign: string; ad: string; paid_click: string; visits: number; orders: number };
export type Named = { name: string; visits: number };
export type EntryPage = { market: Market; kind: "home" | "category" | "product" | "search" | "info" | "help"; slug: string; visits: number; went_on: number };
const ENTRY: readonly string[] = ["home", "category", "product", "search", "info", "help"];
export type Traffic = {
  /** Null: it could not be read; everything else still stands. */
  entries?: EntryPage[] | null;
  now: Totals; before: Totals; sources: SourceVisits[]; countries: Named[]; cities: Named[]; devices: Named[]; hours: { hour: number; visits: number }[]; returning: { new: number; returning: number };
  products: { market: Market; slug: string; views: number; added: number }[]; searches: { query: string; searches: number; nothing: number }[];
};
const totals = (r: Row | undefined): Totals => ({ visitors: n(r?.["visitors"]), visits: n(r?.["visits"]), product_views: n(r?.["product_views"]), added: n(r?.["added"]), forms: n(r?.["forms"]), visits_product: n(r?.["visits_product"]), visits_added: n(r?.["visits_added"]), visits_form: n(r?.["visits_form"]) });

/** Everything the page needs of one period. Three questions at a time: PostHog refuses more at once. */
export async function readTraffic(env: PosthogEnv, stores: readonly Market[], p: Period, f: typeof fetch = fetch): Promise<Traffic> {
  const queries = [totalsQuery, sourcesQuery, countriesQuery, citiesQuery, devicesQuery, hoursQuery, returningQuery, productsQuery, searchesQuery].map((q) => q(stores, p)), out: Row[][] = [];
  for (let i = 0; i < queries.length; i += 3) out.push(...await Promise.all(queries.slice(i, i + 3).map((q) => hogql(env, q, f))));
  const entries = await hogql(env, entryQuery(stores, p), f).then((rows) => rows.flatMap((r): EntryPage[] => { const slug = String(r["slug"] ?? ""); return isMarket(r["market"]) && ENTRY.includes(String(r["kind"])) && (slug === "" || slugOk(slug)) ? [{ market: r["market"], kind: r["kind"] as EntryPage["kind"], slug, visits: n(r["visits"]), went_on: n(r["went_on"]) }] : []; }), () => null);
  const [sum, src, countries, cities, devices, hours, back, products, searches] = out as [Row[], Row[], Row[], Row[], Row[], Row[], Row[], Row[], Row[]];
  const named = (rows: Row[]): Named[] => rows.map((r) => ({ name: text(r["name"], 60) || "Not known", visits: n(r["visits"]) })).filter((r) => r.visits > 0);
  return {
    entries, now: totals(sum.find((r) => r["period"] === "now")), before: totals(sum.find((r) => r["period"] === "before")),
    sources: src.flatMap((r): SourceVisits[] => (isMarket(r["market"]) ? [{ market: r["market"], source: text(r["source"], 60).toLowerCase() || "direct", medium: text(r["medium"], 40).toLowerCase(), campaign: text(r["campaign"], 80), ad: text(r["ad"], 80), paid_click: text(r["paid_click"], 12), visits: n(r["visits"]), orders: n(r["orders"]) }] : [])),
    countries: named(countries), cities: named(cities), devices: named(devices),
    hours: hours.map((r) => ({ hour: n(r["hour"]), visits: n(r["visits"]) })).filter((h) => h.hour < 24), returning: { new: n(back[0]?.["new"]), returning: n(back[0]?.["returning"]) },
    products: products.flatMap((r) => (isMarket(r["market"]) && slugOk(r["slug"]) ? [{ market: r["market"], slug: r["slug"], views: n(r["views"]), added: n(r["added"]) }] : [])),
    searches: searches.map((r) => ({ query: text(r["query"], 60), searches: n(r["searches"]), nothing: n(r["nothing"]) })).filter((r) => r.query.length >= 2 && !personal(r.query)),
  };
}
export async function readSourceTable(env: PosthogEnv, stores: readonly Market[], p: Period, f: typeof fetch = fetch): Promise<SourceTraffic[]> {
  return (await hogql(env, sourceTableQuery(stores, p), f)).flatMap((r) => (isMarket(r["market"]) ? [{ market: r["market"], source: text(r["source"], 60).toLowerCase() || "direct", medium: text(r["medium"], 40).toLowerCase(), paid_click: text(r["paid_click"], 12), visitors: n(r["visitors"]), product_views: n(r["product_views"]), forms: n(r["forms"]) }] : []));
}

/** Opened order forms by campaign and Riyadh day, for the ads that run now. Only people who accepted cookies are counted. */
export async function readAdForms(env: PosthogEnv, campaigns: readonly string[], from: string, f: typeof fetch = fetch): Promise<{ campaign: string; day: string; forms: number }[]> {
  const names = campaigns.filter((c) => /^[a-z0-9][a-z0-9-]{1,119}$/.test(c)).slice(0, 200); if (!names.length || !/^\d{4}-\d{2}-\d{2}$/.test(from)) return [];
  const rows = await hogql(env, `select toString(properties.ym_last_campaign) as campaign, toString(toDate(toTimeZone(timestamp, 'Asia/Riyadh'))) as day, uniq(properties.$session_id) as forms from events where event = 'checkout_started' and timestamp >= toDateTime('${from} 00:00:00', 'Asia/Riyadh') and campaign in (${names.map((c) => `'${c}'`).join(", ")}) group by campaign, day limit 2000`, f);
  return rows.map((r) => ({ campaign: String(r["campaign"] ?? ""), day: String(r["day"] ?? "").slice(0, 10), forms: n(r["forms"]) })).filter((r) => names.includes(r.campaign) && /^\d{4}-\d{2}-\d{2}$/.test(r.day));
}
