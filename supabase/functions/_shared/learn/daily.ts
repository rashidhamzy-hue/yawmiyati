// The brain's daily loop for one market. Every step is isolated: a failed step is written into the brief's notes and
// the loop goes on. The loop spends no AI money: it re-prices from the dated shop-price cache and works on counts.
// It never publishes, never approves, never switches a flag. What it may do by itself is hide a product whose
// finished orders are mostly refused (reversible in /admin) and file proposals for the owner.
import { savedRole, type SmartRole, type SmartWeak } from "../pricing/smart.ts";
import { readOnce } from "./read-once.ts";
import { adListsNight, customerRecordsNight, remindersNight } from "../customer/night.ts";
import { forgetOldCustomers } from "./forget-customers.ts";
import { chooseFlexible, savedLevel, type LevelAnswer, type LevelCase } from "../pricing/profit-level.ts";
import type { FlexibleReason, ProfitLevel } from "../pricing/offer-rules.ts";
import { minorToDecimal, minorToReportUsd, type Market, type MarketFacts } from "../brain/markets.ts";
import type { Db } from "../brain/db.ts";
import { decidePrice, reprice, usableEvidence, type CompetitorEvidence, type DatedEvidence } from "../brain/economics.ts";
import { decimalToMinor } from "../brain/markets.ts";
import { reviewLivePages } from "../brain/page-review.ts";
import { prefilter } from "../brain/selection.ts";
import { normalizeTaager, TAAGER_MAPPING, type TaagerCatalogRow } from "../brain/taager-normalize.ts";
import { planningBaseBps, reviseFromReviews } from "../brain/runner.ts";
import { fetchWooOrders, normalizeWooOrder, type WooOrderCreds } from "./woo-orders.ts";
import { readOrderSite } from "./woo-site.ts";
import { fetchDailyOfferStats, fetchDayFunnel, type PosthogEnv } from "./posthog.ts";
import { proposeDailyOffers, withPlanningCost, type DailyInputs } from "../brain/daily-offers.ts";
import { proposeOffers, type OfferListing, type OfferTrust } from "../brain/offers.ts";
import { rankBundles, type BundleInput } from "../brain/taager-bundles.ts";
import { EMPTY_COUNTS, productVerdict, type ProductCounts } from "./scorecard.ts";
import { buildBrief, type Brief, type BriefInput, type BriefProduct, type DailyOffersBrief } from "./brief.ts";
import { onTheseDays, seasonalPlans } from "./seasonal.ts";
import { parseCalendar } from "../calendar.ts";
import { loadMarket, loadMarketStrict, MARKET_FACTS_UNREADABLE, rulesBrief } from "../brain/taager-facts.ts";
import { refreshStaleResearch } from "./research-refresh.ts";
import { refreshResellerPrices } from "./reseller-prices.ts";
import { checkPages, integrityNote, type IntegrityRow, type PageIntegrity, type SqlIntegrity } from "./page-integrity.ts";
import { saveDealList } from "./after-sync.ts";
import { auditPrices, type AuditInput, type AuditResult } from "../brain/price-audit.ts";

export type DailyDeps = {
  db: Db; market: Market; now?: () => number; fetchImpl?: typeof fetch;
  woo: WooOrderCreds | null; posthog: PosthogEnv | null; phoneHashKey: string | null; dialingCode: string;
  /** The brain's AI key, used only to refresh stale shop prices inside the daily cap. Absent = that step is skipped. */
  anthropicKey?: string | null; timeBudgetMs?: number; /** The checks of the store run in a function call of their own (runDailyChecks): the caller starts it when this one is done. */ checksLater?: boolean;
  /** Tests only: how the checks wait for the rebuild. */ pause?: (ms: number) => Promise<void>;
  /** FIXTURE ONLY: orders to use instead of the WooCommerce connection. Set only by tests and the local fixture flag. */
  fixtureOrders?: unknown[] | null;
};
export type DailyResult = { day: string; brief: Brief; proposals: number; steps: Record<string, string> };
type Listing = { listing_id: string; sku: string; slug: string; title: string; category: string | null; image: string | null; price_minor: number; hidden_reason: string | null;
  cost_minor: number | null; floor_minor: number | null; pricing: Record<string, unknown>; has_video: boolean; synced_at: string | null; not_featured?: boolean };
type Window = { listing_id: string; slug: string; title: string; visible: boolean; hidden_reason: string | null; price_minor: number; cost_minor: number | null; floor_minor: number | null; cheapest_minor: number | null; median_minor: number | null; counts: ProductCounts };
const NEW_PER_DAY = 5, WINDOW_DAYS = 14;
/** Store-check findings that clear by themselves (nothing for the owner or Claude to do). Same list as /admin's StoreCheck. */
export const SELF_HEALING = new Set(["hidden_out_of_stock"]);
export const isSelfHealing = (problems: unknown): boolean => Array.isArray(problems) && problems.length > 0 && problems.every((k) => SELF_HEALING.has(String(k)));
const counts = (c: unknown): ProductCounts => ({ ...EMPTY_COUNTS, ...(c && typeof c === "object" ? c as Partial<ProductCounts> : {}) });

/** What a night step needs around it: where its result, its notes and its errors go. */
type Night = { steps: Record<string, string>; notes: string[]; attempt: <T>(name: string, fn: () => Promise<T>, fallback: T) => Promise<T>;
  /** A part that failed while the night could go on without it (session M1): its own red line, never hidden behind the step that used it. */ lost: (name: string, e: unknown) => void };
const nightOf = (): Night & { took: Record<string, number> } => {
  const steps: Record<string, string> = {}, notes: string[] = [];
  // What each step took, kept in the health record: the Saudi loop grew to 144 s unseen and ran past the function's 150 s
  // on 23 Dec 2026 (session 20).
  const took: Record<string, number> = {};
  const attempt = async <T>(name: string, fn: () => Promise<T>, fallback: T): Promise<T> => {
    const from = Date.now();
    try { const v = await fn(); steps[name] ??= "ok"; return v; } catch (e) { steps[name] = "failed: " + String(e).slice(0, 160); notes.push(`${name} failed (${String(e).slice(0, 120)}); the rest of the brief is unaffected.`); return fallback; }
    finally { took[name] = Date.now() - from; }
  };
  const lost = (name: string, e: unknown) => { steps[name] = "failed: " + String(e).slice(0, 160); };
  return { steps, notes, took, attempt, lost };
};
const nightLines = (steps: Record<string, string>, took: Record<string, number>) => Object.entries(steps).map(([name, v]) => ({ name: "nightly " + name, ok: !String(v).startsWith("failed"), detail: String(v).slice(0, 300), cost_microusd: 0, ms: took[name] ?? 0 }));
/** One call of the night may take 150 seconds. How long each half took is written beside its steps; above 100 seconds the owner is told once
 *  (`owner_channel_checks` reads the milliseconds, migration 20270128100000), long before a night is cut off (session 38, docs/handoff/LIGHT-NIGHT.md). */
export const NIGHT_LIMIT_S = 150, NIGHT_WARN_S = 100;
export const timeLine = (half: "work" | "checks", ms: number, took: Record<string, number>) => ({ name: "nightly time_" + half, ok: true, cost_microusd: 0, ms: Math.round(ms),
  detail: `${Math.round(ms / 1000)} of ${NIGHT_LIMIT_S} seconds${ms > NIGHT_WARN_S * 1000 ? ", close to the limit" : ""}; slowest: ${Object.entries(took).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, t]) => `${n} ${Math.round(t / 1000)}`).join(", ")}` });
/** Stands in the health record until the second call has written its lines: a call that never came back stays red. */
const CHECKS_OPEN = "failed: the store's checks have not come back";
/** A read that starts now and is awaited later, side by side with other steps; its error waits for whoever awaits it. */
const ahead = <T>(p: Promise<T>): (() => Promise<T>) => { const done = p.then((v) => ({ v }), (e: unknown) => ({ e })); return async () => { const x = await done; if ("e" in x) throw x.e; return x.v; }; };

/** The night starts with this store (brain_daily_next_store): what belongs to no single store is judged with it. */
const FIRST_STORE = "sa";

/** Steps 7c6 to 7h: the checks of the store, after prices and offers are settled. They change nothing on the store. */
async function storeChecks(d: Pick<DailyDeps, "db" | "market" | "fetchImpl" | "now">, { steps, notes, attempt, lost }: Night): Promise<void> {
  const f = d.fetchImpl ?? fetch;
  // Read ahead for step 7g: loading every main picture takes about 20 seconds, nearly all of it waiting for the network,
  // so it runs beside the other checks.
  const pageIntegrity = ahead((async () => {
    const rows = await d.db.rpc<IntegrityRow[]>("store_page_integrity_rows", { p_store: d.market });
    return await checkPages(Array.isArray(rows) ? rows : [], f, (d.now ?? Date.now)() + 20_000, d.now ?? Date.now);
  })());

  // 7c6. Background calls that died since yesterday (a timeout, a 5xx, a function out of resources): the scheduler
  //      only knows it SENT them, so their failures were invisible (session 8). The count is one for the whole database,
  //      so it is judged once a night, with the first store: before 30 Dec 2026 one old failure was told five times.
  if (d.market !== FIRST_STORE) steps.background_calls = "judged once a night, with Saudi Arabia";
  else await attempt("background_calls", async () => {
    const r = await d.db.rpc<{ calls?: number; failed?: number; by_status?: Record<string, number>; latest?: { at?: string; detail?: string } | null }>("background_call_failures", { p_hours: 24 });
    const failed = Number(r?.failed) || 0;
    steps.background_calls = failed ? `failed: ${failed} of ${Number(r?.calls) || 0}` : "ok";
    if (failed) notes.push(`${failed} background call(s) failed in the last 24 hours (${Object.entries(r?.by_status ?? {}).map(([k, n]) => `${n} x ${k}`).join(", ")}); latest: ${String(r?.latest?.detail ?? "").slice(0, 140)}`);
  }, undefined);

  // 7d. The store check (the rules, over every product on the store): its summary goes into the brief's notes.
  await attempt("store_check", async () => {
    const c = (await readOnce(d.db, d.market, ["store_check_core"], (e) => lost("shared_read_checks", e))).store_check_core as { products?: { problems?: string[] }[]; products_on_store?: number; counts?: Record<string, number>; sections?: { category: string; visible: number; thin: boolean }[] } | null;
    const all = Array.isArray(c?.products) ? c.products : [];
    // A product hidden only because Taager is out of stock needs nobody: it comes back by itself (7 Dec 2026).
    const selfHealing = all.filter((p) => isSelfHealing(p.problems)).length, flagged = all.length - selfHealing;
    const parts = Object.entries(c?.counts ?? {}).filter(([k]) => !SELF_HEALING.has(k)).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} ${k.replace(/_/g, " ")}`);
    const thin = (c?.sections ?? []).filter((x) => x.thin).map((x) => `${x.category} ${x.visible}`);
    notes.push((flagged ? `Store check: ${flagged} of ${c?.products_on_store ?? "?"} products need attention (${parts.join(", ")}).` : "Store check: every product passes.")
      + (selfHealing ? ` ${selfHealing} hidden while out of stock at Taager (back by itself).` : ""));
    if (thin.length) notes.push(`Thin sections (under 12 products): ${thin.join(", ")}.`);
    steps.store_check = `${flagged} flagged`;
  }, undefined);

  // 7e. Duplicates (session 13): pairs of shown products that look like one product and that no session has judged
  // to be different. One card per product: a session looks at each pair and retires one or records the verdict.
  await attempt("duplicates", async () => {
    // After the store check, not beside it: right after the night's work the small database gives both so little that the
    // Saudi store check passed its 55 seconds (29 and 30 Dec 2026: 14 s alone, 35 s beside this read).
    const rows = await d.db.rpc<TwinCandidate[]>("store_twin_candidates", { p_store: d.market });
    const pairs = Array.isArray(rows) ? rows : [];
    steps.duplicates = `${pairs.length} pairs`;
    const note = duplicateNote(pairs);
    if (note) notes.push(note);
  }, undefined);

  // 7f. Main pictures (session 13): a shown product whose first picture no session has approved against the standard
  // (docs/DESIGN-SYSTEM.md), and a product hidden for its picture that now has a new supplier photo to look at.
  await attempt("main_pictures", async () => {
    const c = await d.db.rpc<PictureCheck>("store_picture_check", { p_store: d.market });
    steps.main_pictures = `${Number(c?.unapproved) || 0} unapproved, ${Number(c?.hidden_for_picture) || 0} hidden`;
    const note = pictureNote(c ?? {});
    if (note) notes.push(note);
  }, undefined);

  // 7g. Integrity (session 13b): galleries and sections no session has looked at, a repeated photo, a page figure that
  // Taager's data does not give, a feminine form, a main picture that no longer loads. No model; about ten seconds.
  await attempt("integrity", async () => {
    const sql = (await d.db.rpc<SqlIntegrity>("store_integrity_check", { p_store: d.market })) ?? {};
    let pages: PageIntegrity | null = null;
    try { pages = await pageIntegrity(); } catch (e) { pages = null; lost("page_texts", e); }
    steps.integrity = `${Number(sql.galleries_unreviewed) || 0} galleries, ${Number(sql.sections_unreviewed) || 0} sections, ${Number(sql.gallery_repeats) || 0} repeats, `
      + (pages ? `${pages.invented_figures} figures, ${pages.feminine} feminine, ${pages.broken_pictures} broken of ${pages.pictures_checked} pictures` : "pages not read");
    const note = integrityNote(sql, pages);
    if (note) notes.push(note);
  }, undefined);

  // 7h. Amounts (session 14): every price, sale, crossed-out price, deal, set, free-delivery threshold and daily offer a
  // page shows must be a whole positive amount that makes sense (a deal cheaper than its pieces, a sale under the price).
  // Sentry YAWMIYATI-STOREFRONT-3/5 (8-11 Dec 2026): one amount the page could not show took the whole page down.
  await attempt("amounts", async () => {
    const c = await d.db.rpc<{ problems?: number; examples?: { kind: string; slug: string | null; value: string | null }[] }>("store_amount_check", { p_store: d.market });
    const n = Number(c?.problems) || 0;
    steps.amounts = `${n} problems`;
    if (n) notes.push(`Amounts: ${n} price(s) a page cannot show (${(c?.examples ?? []).slice(0, 3).map((e) => `${e.kind} ${e.slug ?? ""}`.trim()).join("; ")}). Fix the data before the next build.`);
  }, undefined);
}

/** The first call changed prices and offers, so the store's prepared copy is rebuilt at the next minute. The checks read that copy: they
 *  wait for it, 70 seconds at most. Side by side on 29 Dec 2026 the rebuild took 51 seconds and the store check found no time. */
async function shopRebuilt(d: Pick<DailyDeps, "db" | "market" | "pause">, lost: Night["lost"]): Promise<void> {
  const pause = d.pause ?? ((ms: number) => new Promise<void>((done) => setTimeout(done, ms)));
  for (let i = 0; i < 14; i++) {
    const open = await d.db.select<{ id: number }>("public_snapshot_changes", `select=id&or=(store_code.is.null,store_code.eq.${d.market})&limit=1`).catch((e) => { lost("rebuild_wait", e); return []; });
    if (!open.length) return;
    await pause(5_000);
  }
}

/**
 * The second half of the night, in a call of its own (29 Dec 2026: with Taager's offers Saudi Arabia no longer fits one
 * call of 150 seconds). It adds its lines to the health record and its notes to the brief that the first call saved.
 */
export async function runDailyChecks(d: Pick<DailyDeps, "db" | "market" | "fetchImpl" | "now" | "pause">, day: string): Promise<Record<string, string>> {
  const night = nightOf(), started = Date.now();
  await shopRebuilt(d, night.lost);
  await storeChecks(d, night);
  const { steps, notes, took } = night;
  const saved = (await d.db.select<{ brief: Brief }>("brain_briefs", `select=brief&store_code=eq.${d.market}&day=eq.${day}`))[0]?.brief;
  if (saved?.health && notes.length) await d.db.rpc("brain_brief_merge", { p_store: d.market, p_day: day, p_patch: { health: { ...saved.health, notes: [...(saved.health.notes ?? []), ...notes] } } });
  const row = (await d.db.select<{ id: number; results: ReturnType<typeof nightLines> }>("brain_health", `select=id,results&store_code=eq.${d.market}&trigger=eq.schedule&order=checked_at.desc&limit=1`))[0];
  if (row) {
    const results = [...row.results.filter((x) => x.name !== "nightly checks"), ...nightLines(steps, took), timeLine("checks", Date.now() - started, took)];
    await d.db.patch("brain_health", `id=eq.${row.id}`, { ok: results.every((x) => x.ok), results });
  }
  return steps;
}

export async function runDaily(d: DailyDeps): Promise<DailyResult> {
  const now = (d.now ?? Date.now)(), f = d.fetchImpl ?? fetch;
  // The real clock, for time limits only: the loop must finish and save its brief inside the function's lifetime, so the
  // review and rewrite steps stop in time and leave the rest to the hourly jobs (session 8: 25 reviews in a row could not fit).
  const loopStarted = Date.now();
  // Market figures after Taager's own information pages; falls back to the figures on file when none are stored.
  const night = nightOf(), { steps, notes, took, attempt, lost } = night;
  const read = await loadMarket(d.db, d.market, (e) => lost("dollar_rate", e));
  let m = read.m; const pageFacts = read.stored;
  const today = new Date(now).toISOString().slice(0, 10), yesterday = new Date(now - 86_400_000).toISOString().slice(0, 10);
  notes.push(...m.factsNotes);
  if (m.factsNotes.some((n) => n.startsWith(MARKET_FACTS_UNREADABLE))) steps.market_figures = "failed: " + m.factsNotes.find((n) => n.startsWith(MARKET_FACTS_UNREADABLE))!.slice(0, 200);
  const settings = (await d.db.select<{ daily_budget_microusd: number; delivery_rate_bps: number | null; stock_max_age_hours: number; autopilot_enabled?: boolean; research_model?: string; max_searches_per_product?: number; content_model?: string; propose_new_products?: boolean }>("brain_settings", `select=daily_budget_microusd,delivery_rate_bps,stock_max_age_hours,autopilot_enabled,research_model,content_model,max_searches_per_product,propose_new_products&store_code=eq.${d.market}`))[0]
    ?? { daily_budget_microusd: 0, delivery_rate_bps: null, stock_max_age_hours: 72 };
  // The owner's AI pause (7 Dec 2026). One switch: the scheduled smoke test's job switched off (brain_ai_paused()).
  // While it is off this loop makes NO paid call: no shopper review, no rewrite, no research refresh. Everything else
  // (sync check, re-prices by the rules, offers, audits, the brief) needs no AI and runs as usual. If the question itself
  // cannot be answered the loop behaves as paused: a missed review costs nothing, an unwanted one costs money.
  const aiPaused = await d.db.rpc<boolean>("brain_ai_paused", {}).then((v) => v === true, (e) => { lost("ai_pause", e); return true; });
  const aiKey = aiPaused ? null : d.anthropicKey ?? null;
  if (aiPaused && d.anthropicKey) { steps.ai = "paused"; notes.push("AI is paused (owner's switch): no page review, rewrite or shop-price refresh ran, and nothing was spent."); }
  const lastRun = await attempt("planning_rate", async () => (await d.db.select<{ summary: Record<string, unknown> }>("brain_runs", `select=summary&store_code=eq.${d.market}&order=created_at.desc&limit=1`))[0]?.summary ?? {}, {});
  const planning = planningBaseBps(settings, lastRun, m);

  // 1. Taager sync freshness (owner, 28 Dec 2026: ads pause after 24 hours in Iraq and 48 elsewhere, ordering stops after the limit, the pages stay).
  const lastSync = await attempt("sync_freshness", async () => (await d.db.select<{ synced_at: string }>("taager_catalog", `select=synced_at&market=eq.${d.market}&order=synced_at.desc&limit=1`))[0]?.synced_at ?? null, null);
  if (!lastSync) notes.push("No Taager catalogue has been imported for this market yet.");
  else if (now - Date.parse(lastSync) > settings.stock_max_age_hours * 3_600_000) notes.push(`The Taager sync is older than ${settings.stock_max_age_hours} hours: ordering is stopped until a sync is run. The pages stay open.`);
  else if (now - Date.parse(lastSync) >= (d.market === "iq" ? 24 : 48) * 3_600_000) notes.push(`The Taager sync is late: ads are paused and products that were nearly out are hidden. Ordering stops ${settings.stock_max_age_hours} hours after the last sync.`);

  // 2. Orders from the market's WooCommerce connector (placed, confirmed, shipped, delivered, refused, returned, unreachable).
  let ordersConnected = false, orderError: string | null = null;
  await attempt("orders", async () => {
    const state = (await d.db.select<{ synced_through: string }>("order_sync_state", `select=synced_through&store_code=eq.${d.market}`))[0];
    let raw: unknown[] | null = null, complete = true;
    if (d.fixtureOrders) { raw = d.fixtureOrders; steps.orders = "fixture"; }
    else if (d.woo) { const r = await fetchWooOrders(d.woo, state?.synced_through ?? "2026-01-01T00:00:00Z", f); raw = r.orders; complete = r.complete; }
    if (raw === null) { steps.orders = "not connected"; return; }
    ordersConnected = true;
    const rows = (await Promise.all(raw.map((o) => normalizeWooOrder(o, m, d.dialingCode, d.phoneHashKey)))).filter((x): x is NonNullable<typeof x> => !!x);
    for (let i = 0; i < rows.length; i += 200) await d.db.rpc("order_tracking_upsert", { p_store: d.market, p_rows: rows.slice(i, i + 200) });
    const through = rows.reduce((t, r) => (r.modified_at > t ? r.modified_at : t), state?.synced_through ?? "2026-01-01T00:00:00Z");
    await d.db.patch("order_sync_state", `store_code=eq.${d.market}`, { synced_through: through, last_run_at: new Date(now).toISOString(), last_error: null });
    const unknown = rows.filter((r) => r.status === "unknown").length;
    if (unknown) notes.push(`${unknown} orders carry a status name the brain does not know yet (kept as "unknown"): tell Claude the names so they can be mapped.`);
    if (!complete) notes.push("More orders changed than one run reads: the next run continues from where this one stopped.");
    if (!d.phoneHashKey) notes.push("BLACKLIST_HASH_KEY is not set: orders are stored without the phone hash, so the blacklist cannot count them.");
  }, undefined).then(() => { if (steps.orders?.startsWith("failed")) orderError = steps.orders; });
  if (orderError) await attempt("orders_error", () => d.db.patch("order_sync_state", `store_code=eq.${d.market}`, { last_run_at: new Date(now).toISOString(), last_error: orderError }), []);

  // 2b. The order site itself (7 Dec 2026): every product the store needs is on it (a missing one is hidden until it
  //     is, and comes back by itself), and exactly one active Taager order hook exists (duplicates are paused).
  if (!d.fixtureOrders) await attempt("order_site", async () => {
    if (!d.woo) { steps.order_site = "not connected"; return; }
    const site = await readOrderSite(d.woo, f);
    const r = await d.db.rpc<{ detail?: string; missing?: string[]; hidden?: number; back?: number; refused?: boolean }>("woo_site_apply",
      { p_store: d.market, p_skus: site.skus, p_hooks: site.hooks });
    const missing = Array.isArray(r?.missing) ? r!.missing.length : 0;
    const bad = missing > 0 || r?.refused === true || !site.hooks.ok;
    steps.order_site = (bad ? "failed: " : "") + [r?.detail ?? "", site.hooks.detail, Number(r?.back) ? `${r!.back} back on the store` : ""].filter(Boolean).join("; ");
    if (missing) notes.push(`Order site: ${missing} product(s) the store needs are not on the WooCommerce site, so they are hidden until they are: run "Taager add all" for this store.`);
    if (!site.hooks.ok) notes.push(`Order site: ${site.hooks.detail}.`);
    // On its own line: orders still travel without it, but the site itself no longer refuses a second one (docs/handoff/ORDER-NEVER-LOST.md, section 4).
    steps.order_lookup = site.finder ? "the site finds an order by our number" : "failed: the site cannot find an order by our number (tools/connector/yawmiyati-orders.php): tell Claude";
    if (site.hooks.paused_now.length) notes.push(`Order site: ${site.hooks.paused_now.length} duplicate Taager order hook(s) paused, so each order reaches Taager once.`);
  }, undefined);

  // 2c. Personal data of orders finished more than 180 days ago (28 Dec 2026). Off until the owner's switch is on: then nothing is due.
  if (!d.fixtureOrders && d.woo) await attempt("old_customer_data", async () => {
    const r = await forgetOldCustomers(d.db, d.woo, d.market, f);
    steps.old_customer_data = r.failed ? `failed: ${r.failed} of ${r.due} old orders keep their personal data until tomorrow (${r.why})` : r.due ? `personal data removed from ${r.cleared} old orders` : "nothing due";
  }, undefined);

  // 2d. The customer record (31 Dec 2026): a deletion that waited for an order, ticks older than 24 months, empty records. Our own
  // database only, no switch. A database that does not have the function yet (its migration is not applied) is not a failure.
  if (!d.fixtureOrders) await attempt("customer_records", async () => { steps.customer_records = await customerRecordsNight(d.db, d.market); }, undefined);
  if (!d.fixtureOrders) await attempt("ad_lists", async () => { steps.ad_lists = await adListsNight(d.db, d.market); }, undefined);
  if (!d.fixtureOrders) await attempt("customer_reminders", async () => { steps.customer_reminders = await remindersNight(d.db, d.market); }, undefined);

  // 3. Yesterday's visits and funnel from PostHog (counts per product and per source only), then the order roll-up.
  let searchGaps: { query: string; searches: number }[] = [];
  await attempt("analytics", async () => {
    if (!d.posthog) { steps.analytics = "not connected"; return; }
    const day = await fetchDayFunnel(d.posthog, d.market, yesterday, f);
    await d.db.rpc("scorecard_write_funnel", { p_store: d.market, p_day: yesterday, p_products: day.products, p_sources: day.sources, p_searches: day.empty_searches });
    searchGaps = day.empty_searches;
  }, undefined);
  await attempt("rollup", () => d.db.rpc("scorecard_rollup_orders", { p_store: d.market, p_from: new Date(now - 30 * 86_400_000).toISOString().slice(0, 10) }), null);

  // 4. Listings, their window counts and yesterday's.
  const listings = await attempt("listings", async () => ((await d.db.rpc<Listing[]>("brain_daily_listings", { p_store: d.market })) ?? []), [] as Listing[]);
  const win = await attempt("scorecards", async () => ((await d.db.rpc<Window[]>("scorecard_window", { p_store: d.market, p_days: WINDOW_DAYS })) ?? []).map((w) => ({ ...w, counts: counts(w.counts) })), [] as Window[]);
  const day1 = await attempt("yesterday", async () => ((await d.db.rpc<Window[]>("scorecard_window", { p_store: d.market, p_days: 1 })) ?? []).map((w) => ({ ...w, counts: counts(w.counts) })), [] as Window[]);
  const byId = new Map(listings.map((l) => [l.listing_id, l]));

  // 4b. Shop prices older than 14 days are refreshed first (oldest first, inside the daily cap), so the re-pricing below never works from old prices.
  const startedAt = Date.now();
  await attempt("research_refresh", async () => {
    const r = await refreshStaleResearch({ db: d.db, market: d.market, m, anthropicKey: aiKey, fetchImpl: f, now, deadline: startedAt + Math.floor((d.timeBudgetMs ?? 100_000) * 0.6),
      settings, listings: listings.map((l) => ({ sku: l.sku, hidden_reason: l.hidden_reason })) });
    steps.research_refresh = r.stopped === "done" || r.stopped === "nothing_stale" ? "ok" : r.stopped;
    if (r.note) notes.push(r.note);
  }, undefined);

  // 4c. Other Taager resellers' prices for the same SKUs (exact product, no AI, free): read before re-pricing.
  await attempt("reseller_prices", async () => {
    const r = await refreshResellerPrices({ db: d.db, market: d.market, m, skus: listings.map((l) => l.sku), fetchImpl: f, now });
    steps.reseller_prices = r.failed && !r.found ? "failed" : "ok";
  }, undefined);

  // 5. Re-price from Taager's current cost and the dated shop prices. Proposals only; the floor itself is enforced by the database.
  const repriceOut = await attempt("reprice", async () => {
    // The store's one first alignment (price_alignment_begin says whether tonight is the night): smart pricing is on from here, and every price goes to its place: down the whole way, up by at most the store's first step (price_rules).
    const align = (await d.db.rpc<boolean>("price_alignment_begin", { p_store: d.market }).catch((e) => { if (!/_404\b|PGRST202/.test(String(e))) lost("first_alignment", e); return false; })) === true;
    if (align) m = { ...m, ...(await loadMarketStrict(d.db, d.market)).m };
    const r = await proposeReprices(d.db, d.market, m, planning, listings, true, align);
    // Safe proposals go live by the rules (the same checks as the owner's button), before the offers are worked out.
    // A failure here leaves the proposals saved (the step still reports them) and says so in the brief.
    const rules = await applyRepriceRules(d.db, d.market).catch((e) => { steps.reprice_rules = "failed: " + String(e).slice(0, 120); return null; });
    if (rules?.enabled) steps.reprice_rules = `${Number(rules.applied) || 0} applied by the rules, ${Number(rules.refused) || 0} refused, ${Number(rules.left) || 0} left for review`;
    if (align && rules?.enabled && !rules.more) {
      const moved = (up: boolean) => r.rows.filter((x) => x.action === "change" && (Number(x.new_price_minor) > Number(x.old_price_minor)) === up).length, result = { up: moved(true), down: moved(false), applied: rules.applied, refused: rules.refused, no_price: r.pauses };
      await d.db.rpc("price_alignment_end", { p_store: d.market, p_result: result });
      steps.first_alignment = `done: ${result.up} prices up, ${result.down} down, ${result.applied} applied, ${result.refused} refused, ${result.no_price} without an allowed price`;
      notes.push(`The first alignment of this store ran tonight: ${result.up} prices went up and ${result.down} down. No price rose by more than the first step; what is left, and every later night, moves at most 5%.`);
    } else if (align) steps.first_alignment = "failed: not finished, it goes again tomorrow";
    // After the alignment the offers are worked out from the new prices the same night; on other nights one thing changes per product.
    return { changes: r.changes, pauses: r.pauses, examples: r.examples, applied: Number(rules?.applied) || 0, changed: align ? [] : r.changed };
  }, { changes: 0, pauses: 0, examples: [] as { title: string; reason: string }[], applied: 0, changed: [] as string[] });

  // 6. Products whose finished orders are mostly refused: hidden now (protects the delivery rate), shown in the brief.
  const pausedToday: { title: string; reason: string }[] = [];
  await attempt("pause_refused", async () => {
    for (const w of win) {
      const l = byId.get(w.listing_id);
      if (!l || !w.visible) continue;
      const v = productVerdict(w.counts, m, { planningDeliveryBps: planning, marginPct: null, doorTotalMinor: null, cheapestMinor: null, medianMinor: null });
      if (v.verdict !== "pause_high_refusal") continue;
      if (await d.db.rpc<boolean>("brain_pause_listing", { p_store: d.market, p_listing: w.listing_id, p_reason: v.why, p_kind: "refusals" })) pausedToday.push({ title: w.title, reason: v.why });
    }
  }, undefined);

  // 7. Three to five new products: newest and fastest-moving catalogue rows through the same shortlist rules, priced in the band.
  const add: BriefInput["add"] = [];
  await attempt("new_products", async () => {
    // The owner's per-store switch (5 Dec 2026: no new Saudi products until Saudi is 10/10).
    if (settings.propose_new_products === false) return;
    const rows = (await d.db.rpc<(TaagerCatalogRow & { stock_per_day?: number })[]>("brain_daily_candidates", { p_store: d.market, p_limit: 60 })) ?? [];
    if (!rows.length) return;
    const offers = rows.map((r) => normalizeTaager(d.market, m, r, now));
    const short = prefilter(offers, TAAGER_MAPPING, m, 20, { now }).filter((r) => r.stage === "shortlisted").sort((a, b) => b.prefilter_score - a.prefilter_score);
    const seenCat: Record<string, number> = {};
    for (const r of short) {
      if (add.length >= NEW_PER_DAY) break;
      const cat = r.category ?? "other";
      if ((seenCat[cat] ?? 0) >= 2) continue; // at most two per section a day: a spread, not five of one thing
      const o = offers.find((x) => x.product_id === r.product_id && x.variation_id === r.variation_id)!;
      const price = decidePrice({ inputs: r.economics as never, competitors: [], m, deliveryRateBps: planning });
      if (price.state !== "priced" || !o.sku) continue;
      seenCat[cat] = (seenCat[cat] ?? 0) + 1;
      const fresh = typeof o.meta["taager_created_at"] === "string" && now - Date.parse(String(o.meta["taager_created_at"])) < 30 * 86_400_000;
      const src = rows.find((x) => x.sku === o.sku);
      const moving = Number(src?.stock_per_day ?? 0);
      add.push({ sku: o.sku, product_id: o.product_id, title: o.title, margin_pct: price.margin_on_price_pct ?? null, profit_usd: Math.round(minorToReportUsd(price.profit_delivered_minor ?? 0, m) * 100) / 100,
        why: [fresh ? "new at Taager this month" : null, moving >= 3 ? `about ${Math.round(moving)} pieces a day leaving Taager's stock` : null, `section: ${cat}`, `${o.images.length} pictures${o.videos.length ? " and a video" : ""}`,
          `about ${price.margin_on_price_pct}% margin before shop research`].filter(Boolean).join("; ") + "." });
    }
  }, undefined);

  // 7a0. The market checks (store_market_verdicts): too dear goes last and is never promoted; back as soon as the price comes close.
  await attempt("market_verdicts", async () => { steps.market_verdicts = await d.db.rpc("store_market_apply", { p_store: d.market }); steps.quantity_prices = `${Number(await d.db.rpc("quantity_prices_clean", { p_store: d.market })) || 0} taken off because they save too little`; }, undefined);
  // 7a1. Taager's own bundles, ranked for the next publishing session. Nothing is published here.
  //      The deal list below reads the same costs and offers, so they are read together.
  let dealReads: Awaited<ReturnType<typeof readOnce>> | undefined;
  await attempt("taager_bundles", async () => {
    dealReads = await readOnce(d.db, d.market, ["brain_bundle_inputs", "brain_deal_inputs", "brain_daily_offer_inputs"], (e) => lost("shared_read", e));
    const rows = dealReads.brain_bundle_inputs as BundleInput[] | null;
    steps.taager_bundles = await d.db.rpc("brain_bundle_queue_save", { p_store: d.market, p_rows: rankBundles(Array.isArray(rows) ? rows : [], m, { now }) });
  }, undefined);

  // 7a. The deal list (brain/deal-list.ts): what to push today, best first. The daily offers below read it.
  await attempt("deal_list", async () => { const r = await saveDealList(d.db, d.market, m, now, dealReads); steps.deal_list = `${r.listed} of ${r.of} products`; }, undefined);

  // 7b. Daily offers: measure yesterday's, propose tomorrow's (8-12 from real economics; fewer when fewer are real, never padded).
  //     They go live at midnight in the market's own time zone: those passing every check by the rules, the rest after "Approve all".
  let dailyOffers: DailyOffersBrief | null = null;
  await attempt("daily_offers", async () => {
    const inp = (await readOnce(d.db, d.market, ["brain_daily_offer_inputs"], (e) => lost("shared_read_offers", e))).brain_daily_offer_inputs as (DailyInputs & { yesterday?: { day: string; starts_at: string; ends_at: string; slugs: string[] } }) | null;
    if (!inp?.target?.day) { steps.daily_offers = "not available"; return; }
    const y = inp.yesterday;
    if (y && Array.isArray(y.slugs) && y.slugs.length) {
      const seen = d.posthog ? await fetchDailyOfferStats(d.posthog, d.market, y.starts_at, y.ends_at, y.slugs, f).catch(() => null) : null;
      await d.db.rpc("daily_offer_stats_write", { p_store: d.market, p_day: y.day, p_views: seen?.views ?? 0, p_clicks: seen?.clicks ?? 0, p_add_to_cart: seen?.add_to_cart ?? 0 });
    }
    const proposals = proposeDailyOffers({ ...inp, facts: withPlanningCost(inp.facts, await auditPlanningBps(d.db, d.market, m), m), listings: Array.isArray(inp.listings) ? inp.listings : [] }, m);
    await d.db.rpc("brain_daily_offers_save", { p_store: d.market, p_day: inp.target.day, p_proposals: proposals });
    // Offers that pass every check go live by the rules (brain_settings.daily_offers_by_rules, on unless the owner
    // switched it off; 4 Dec: a day nobody approved showed one lonely offer). The rest wait for the owner.
    const auto = await d.db.rpc<{ enabled?: boolean; approved?: number }>("brain_daily_offers_autopilot", { p_store: d.market, p_day: inp.target.day });
    // Today too, when it has fewer offers than the home section needs.
    const top = inp.today ? await topUpDailyToday(d.db, d.market, m, inp.today).catch((e) => { lost("offers_today", e); return null; }) : null;
    if (top && top.saved) notes.push(`Daily offers: today had ${top.had}; ${top.saved} added, ${top.approved ?? 0} live for the day by the rules.`);
    const b = (await d.db.rpc<{ stats?: DailyOffersBrief["stats"]; waiting?: number; approved_tomorrow?: number; live_today?: number }>("brain_daily_offers_brief", { p_store: d.market })) ?? {};
    dailyOffers = { for_day: inp.target.day, proposed: proposals.length,
      waiting: Number(b.waiting) || 0, approved_tomorrow: Number(b.approved_tomorrow) || 0, live_today: Number(b.live_today) || 0,
      autopilot_approved: auto?.enabled === true ? Number(auto.approved) || 0 : null,
      note: proposals.length === 0 ? "No product can carry a real daily offer tomorrow at today's costs: the section stays hidden rather than padded." : proposals.length < 4 ? `Only ${proposals.length} real offers for tomorrow: the section shows just those.` : null,
      stats: Array.isArray(b.stats) ? b.stats.slice(0, 7) : [] };
  }, undefined);

  // 7c. Standing offers (the quantity ladder, our own sets, the store's free-delivery amount), worked out
  //     from today's products and costs with the same rules the owner page used. Those that pass every check go live by
  //     the rules (brain_settings.offers_by_rules); the rest wait for the owner. Every read re-checks them.
  await attempt("standing_offers", async () => { const r = await proposeStandingOffers(d.db, d.market, m, true, repriceOut.changed); steps.standing_offers = r.summary; if (r.note) notes.push(r.note); }, undefined);

  // 7d. The store's rank (owner, 1 Jan 2027, docs/handoff/PRODUCT-ORDER.md): which products show first, from today's prices and offers. The database holds every
  //     figure; here only the counts. Pictures nobody scored yet are named: they count as a 3 and greet no visitor until a session has looked at them.
  await attempt("rank", async () => {
    const r = (await d.db.rpc<{ products?: number; first_screen?: number; moved?: number; own_results?: string } | null>("store_rank_rebuild", { p_store: d.market })) ?? {};
    steps.rank = `${r.products ?? 0} products in order, ${r.first_screen ?? 0} good enough for a first screen, ${r.moved ?? 0} changed; our own results: ${r.own_results ?? "too early"}`;
    const waiting = (await d.db.rpc<unknown[] | null>("pictures_to_score", { p_store: d.market }))?.length ?? 0;
    if (waiting) notes.push(`${waiting} product picture(s) have no score yet (pictures_to_score('${d.market}')): they stand lower until a session has looked at them.`);
  }, undefined);

  // 7c2. The shopper's review: pages new or changed since their last review (at most 25 a day, about $0.02 each).
  //      A page that would mislead a shopper about what she receives is paused at once, with the reason for the owner.
  if (aiKey) await attempt("shopper_review", async () => {
    const model = (settings as { content_model?: string }).content_model ?? "claude-sonnet-5-5";
    const r = await reviewLivePages({ db: d.db, market: d.market, anthropicKey: aiKey!, model, fetchImpl: f, limit: 25, staleOnly: true, act: true, deadline: loopStarted + 70_000 });
    steps.shopper_review = `${r.reviewed} reviewed: ${r.ok} fine, ${r.fix} to fix, ${r.hide} misleading${r.paused.length ? ` (paused: ${r.paused.join(", ")})` : ""}${r.unpaused?.length ? ` (back on the store after a rewrite: ${r.unpaused.join(", ")})` : ""}${r.stopped ? ` (stopped: ${r.stopped})` : ""}`;
    if (r.fix + r.hide > 0) notes.push(`Shopper review: ${r.fix + r.hide} page(s) need work: ` + r.findings.slice(0, 5).map((x) => `${x.sku} (${x.problems.map((p) => p.kind).join(", ")})`).join("; ") + ".");
  }, undefined);

  // 7c3. What the review found goes back to the page writer: those pages are written again with the reviewer's
  //      findings and replace the live page only when the checker finds nothing (price and photos stay). At most 3 here
  //      (the hourly "revise" job does the rest, inside the function's time limit) and 2 rewrites per page; a page still wrong after both comes off the store (brain pause).
  //      The rewritten pages are reviewed again in the same run (3 Dec: they waited a whole day for their next review).
  if (aiKey) await attempt("page_revisions", async () => {
    const r = await reviseFromReviews({ db: d.db, market: d.market, woo: null, anthropicKey: aiKey!, fetchImpl: f }, { limit: 3, deadline: loopStarted + 95_000 });
    steps.page_revisions = `${r.revised.length} rewritten${r.still_flagged.length ? `, ${r.still_flagged.length} still flagged` : ""}${r.paused?.length ? `, ${r.paused.length} taken off the store after 2 rewrites (${r.paused.join(", ")})` : ""}${r.stopped ? ` (stopped: ${r.stopped})` : ""}`;
    if (r.revised.length) notes.push(`Pages rewritten after the shopper review: ${r.revised.join(", ")}.`);
    if (r.paused?.length) notes.push(`Taken off the store (still wrong after 2 rewrites): ${r.paused.join(", ")}.`);
    if (r.revised.length) {
      const model = (settings as { content_model?: string }).content_model ?? "claude-sonnet-5-5";
      const again = await reviewLivePages({ db: d.db, market: d.market, anthropicKey: aiKey!, model, fetchImpl: f, only: r.revised, staleOnly: true, act: true, deadline: loopStarted + 115_000 });
      steps.page_revisions += `; re-reviewed: ${again.ok} fine, ${again.fix + again.hide} still to fix${again.unpaused?.length ? ` (back on the store: ${again.unpaused.join(", ")})` : ""}`;
    }
  }, undefined);

  // 7c4. Supplier data that cannot be right (placeholder costs, no room at Taager's minimum, a cost far from its
  //      category): such a product is hidden until Taager's figures are sane again, and comes back by itself.
  await attempt("supplier_data", async () => {
    const r = await d.db.rpc<{ suspect?: number; hidden?: number; back?: number }>("supplier_data_apply", { p_store: d.market });
    steps.supplier_data = `${Number(r?.suspect) || 0} suspect rows in Taager's catalogue, ${Number(r?.hidden) || 0} hidden, ${Number(r?.back) || 0} back`;
    if (Number(r?.hidden) > 0) notes.push(`${r!.hidden} product(s) hidden because Taager's figures for them cannot be right (see the store check).`);
  }, undefined);

  // 7c5. The price audit: every live price against the rules that set it (cost, Taager's minimum and maximum, the
  //      15-50% band, the floor, the cheapest exact seller, every live deal). Saved; the store check below shows the
  //      flags per product, so a wrong price is in /admin the next morning.
  await attempt("price_audit", async () => {
    const r = await runPriceAudit(d.db, d.market, m, now, true, (e) => lost("shared_read_audit", e));
    const parts = Object.entries(r.counts).sort((a, b) => b[1]! - a[1]!).map(([k, n]) => `${n} ${k.replace(/_/g, " ")}`);
    steps.price_audit = `${r.flagged} flagged of ${r.products}`;
    notes.push(r.flagged ? `Price audit: ${r.flagged} of ${r.products} live prices break a rule (${parts.join(", ")}).` : `Price audit: all ${r.products} live prices pass every rule.`);
  }, undefined);

  // 7c6 to 7h. The checks of the store itself. At night they are a second call with its own 150 seconds.
  if (d.checksLater) steps.checks = CHECKS_OPEN; else await storeChecks(d, night);

  // 8. The brief.
  const spent = await attempt("spend", async () => Number(await d.db.rpc<number>("brain_spent_today", { p_store: d.market })) || 0, 0);
  const offersWaiting = await attempt("offers_waiting", async () => (await d.db.select<{ id: string }>("store_offers", `select=id&store_code=eq.${d.market}&status=eq.proposed&limit=500`)).length, 0);
  const sources = await attempt("sources", async () => (await d.db.select<{ source: string; medium: string; campaign: string; visits: number; product_views: number; add_to_cart: number; checkout_starts: number; orders: number; delivered: number; profit_delivered_minor: number }>(
    "source_scorecard_daily", `select=source,medium,campaign,visits,product_views,add_to_cart,checkout_starts,orders,delivered,profit_delivered_minor&store_code=eq.${d.market}&day=gte.${new Date(now - WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10)}&limit=3000`)), []);
  const merged = new Map<string, BriefInput["sources"][number]>();
  for (const s of sources) { const k = [s.source, s.medium, s.campaign].join("|"); const a = merged.get(k) ?? { source: s.source, medium: s.medium, campaign: s.campaign, visits: 0, product_views: 0, add_to_cart: 0, checkout_starts: 0, orders: 0, delivered: 0, profit_delivered_minor: 0 };
    for (const key of ["visits", "product_views", "add_to_cart", "checkout_starts", "orders", "delivered", "profit_delivered_minor"] as const) a[key] += Number(s[key]) || 0; merged.set(k, a); }
  const orderRows = await attempt("orders_total", async () => await d.db.select<{ status: string; profit_minor: number | null }>("order_tracking", `select=status,profit_minor&store_code=eq.${d.market}&placed_at=gte.${new Date(now - WINDOW_DAYS * 86_400_000).toISOString()}&limit=5000`), []);
  const n = (s: string) => orderRows.filter((o) => o.status === s).length;
  const toBrief = (w: Window): BriefProduct => { const l = byId.get(w.listing_id); return { ...w, has_video: l?.has_video ?? false, image: l?.image ?? null }; };
  const onStore: Record<string, number> = {};
  for (const l of listings) if (l.hidden_reason === null && l.category) onStore[l.category] = (onStore[l.category] ?? 0) + 1;
  // Before its database update, or when it cannot be read: the list on file.
  const days = parseCalendar(await d.db.select("calendar_dates", "select=key,starts,ends,expected,closed,says").catch((e) => { lost("calendar", e); return null; }));
  const brief = buildBrief({
    market: d.market, m, day: today, window_days: WINDOW_DAYS, planningDeliveryBps: planning, products: win.map(toBrief), yesterday: day1.map(toBrief), sources: [...merged.values()],
    orders: { placed: orderRows.length, delivered: n("delivered"), refused: n("refused"), returned: n("returned"), unreachable: n("unreachable"), cancelled: n("cancelled"), open: n("placed") + n("confirmed") + n("shipped"),
      unknown_status: n("unknown"), profit_delivered_minor: orderRows.filter((o) => o.status === "delivered").reduce((s, o) => s + (Number(o.profit_minor) || 0), 0) },
    sync: { last_sync_at: lastSync, max_age_hours: settings.stock_max_age_hours, orders_connected: ordersConnected, analytics_connected: !!d.posthog && steps.analytics === "ok", order_sync_error: orderError },
    reprice: repriceOut, paused_today: pausedToday, add, search_gaps: searchGaps, offers_waiting: offersWaiting,
    taager_rules: rulesBrief(d.market, pageFacts, new Date(now - 7 * 86_400_000).toISOString()),
    seasonal: seasonalPlans(now, d.market, onStore, onTheseDays(days)), spend_today_usd: Math.round(spent / 1e4) / 100, daily_cap_usd: Math.round(settings.daily_budget_microusd / 1e4) / 100, notes,
  });
  brief.daily_offers = dailyOffers;
  const proposals = [
    ...add.map((a) => ({ kind: "add_product", ref: a.sku, title: a.title, why: a.why, data: { product_id: a.product_id, margin_pct: a.margin_pct, profit_usd: a.profit_usd } })),
    ...brief.retire.map((r) => ({ kind: "retire_product", ref: r.listing_id, title: r.title, why: r.why, data: {} })),
  ];
  await d.db.rpc("brain_daily_save", { p_store: d.market, p_day: today, p_brief: brief, p_proposals: proposals });
  // 9. Autopilot, only when the owner switched it on for this market: the database approves what passes the same
  // never-a-loss checks as the owner's buttons, and the brief says exactly what it did. Product additions stay with the owner.
  if (settings.autopilot_enabled === true) await attempt("autopilot", async () => {
    const done = await d.db.rpc<Record<string, unknown>>("brain_autopilot_apply", { p_store: d.market });
    if (done && done.enabled === true) { brief.autopilot = { price_changes: Number(done.price_changes) || 0, retired: Number(done.retired) || 0, offers: Number(done.offers) || 0, left_for_owner: Number(done.left_for_owner) || 0, new_products_waiting: Number(done.new_products_waiting) || 0 };
      await d.db.rpc("brain_brief_merge", { p_store: d.market, p_day: today, p_patch: { autopilot: brief.autopilot } }); }
  }, undefined);
  // A step that fails here used to be one sentence inside the brief (the analytics read timed out every night in all
  // five stores and nobody saw it). Every run now leaves a health record for its store: one line per step, red when a
  // step failed, shown at the top of /admin (session 9).
  const stepLines = [...nightLines(steps, took), timeLine("work", Date.now() - loopStarted, took)];
  await d.db.insert("brain_health", { trigger: "schedule", store_code: d.market, ok: stepLines.every((x) => x.ok), results: stepLines, cost_microusd: 0 }).catch(() => {});
  return { day: today, brief, proposals: proposals.length, steps };
}

/** The delivery rate the nightly re-price plans with (`planningBaseBps`: the store's setting, else the latest build's
 *  measured Taager rate, else the market default). A failed read falls back to the market default. */
export async function auditPlanningBps(db: Pick<Db, "select">, market: string, m: MarketFacts): Promise<number> {
  try {
    const settings = (await db.select<{ delivery_rate_bps: number | null }>("brain_settings", `select=delivery_rate_bps&store_code=eq.${market}`))[0] ?? { delivery_rate_bps: null };
    const last = (await db.select<{ summary: Record<string, unknown> }>("brain_runs", `select=summary&store_code=eq.${market}&order=created_at.desc&limit=1`))[0]?.summary ?? {};
    return planningBaseBps(settings, last, m);
  } catch { return m.defaultDeliveryRateBps; }
}

/** The price audit over every live product, with the pricing rules themselves (brain/price-audit.ts). Saved unless `save` is false. */
/**
 * The cheapest similar store of each product, delivery included: the audit and the night's prices
 * read the same rows. Kept apart from a shop's evidence: it is never a PASS or a FAIL.
 */
export async function similarDoors(db: Pick<Db, "select">, market: string, m: MarketFacts, now: number): Promise<Map<string, number>> {
  const out = new Map<string, number>(); if (!m.rules) return out;
  const since = new Date(now - m.rules.days * 86_400_000).toISOString().slice(0, 10);
  for (let from = 0; ; from += 1000) {
    const rows = await db.select<{ sku: string; price_minor: number; delivery_minor: number }>("similar_store_prices", `select=sku,price_minor,delivery_minor&store_code=eq.${market}&checked_on=gt.${since}&order=sku,url&limit=1000&offset=${from}`);
    for (const r of rows) out.set(r.sku, Math.min(out.get(r.sku) ?? Infinity, Number(r.price_minor) + Number(r.delivery_minor)));
    if (rows.length < 1000) return out;
  }
}
export async function runPriceAudit(db: Db, market: Market, m: MarketFacts, now: number, save = true, readFailed?: (e: unknown) => void): Promise<AuditResult> {
  const inp = ((await readOnce(db, market, ["price_audit_input_core"], readFailed)).price_audit_input_core as Partial<AuditInput> | null) ?? {};
  const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? v as T[] : []);
  // The audit judges prices with the same delivery rate the re-price used to set them (14 Dec 2026: Egypt's audit
  // used the market default while the nightly re-price used the planning rate from the latest build, so two prices set
  // seconds earlier were flagged, and the flags came and went with every new build).
  const rate = typeof inp.delivery_rate_bps === "number" ? inp.delivery_rate_bps : await auditPlanningBps(db, market, m);
  const result = auditPrices({ listings: arr(inp.listings), offers: arr(inp.offers), daily_offers: arr(inp.daily_offers), evidence: arr(inp.evidence),
    similar: await similarDoors(db, market, m, now), delivery_rate_bps: rate }, m, now);
  if (save) await db.rpc("price_audit_save", { p_store: market, p_result: result });
  return result;
}

/**
 * Standing offers (the quantity ladder, our own sets, the store's free-delivery amount), worked out from
 * today's products and costs with the same never-a-loss rules as the owner page. Proposals only: each waits in the
 * owner's queue; a rejected one is not re-proposed at the same price. Used by the daily loop and the "offers" action.
 */
/** Below this many offers the day's home section is hidden (src/components/store/DailyOffers.tsx DAILY_HOME_MIN). */
export const DAILY_TOPUP_BELOW = 4;
/**
 * A thin TODAY is topped up the same day from the products that can still carry a real offer, under every rule of a
 * normal day; the rules then approve what passes (up to 12 for the day). 4 Dec 2026: Friday had one offer and the
 * home section disappeared.
 */
export async function topUpDailyToday(db: Db, market: Market, m: MarketFacts, today: string): Promise<{ had: number; proposed: number; saved: number; approved: number | null }> {
  const had = (await db.select<{ id: string }>("store_daily_offers", `select=id&store_code=eq.${market}&offer_day=eq.${today}&status=eq.approved`)).length;
  if (had >= DAILY_TOPUP_BELOW) return { had, proposed: 0, saved: 0, approved: null };
  const inp = await db.rpc<DailyInputs>("brain_daily_offer_inputs_day", { p_store: market, p_day: today });
  if (!inp?.target?.day) return { had, proposed: 0, saved: 0, approved: null };
  const proposals = proposeDailyOffers({ ...inp, facts: withPlanningCost(inp.facts, await auditPlanningBps(db, market, m), m), listings: Array.isArray(inp.listings) ? inp.listings : [] }, m);
  const saved = proposals.length ? Number((await db.rpc<{ saved?: number }>("brain_daily_offers_topup", { p_store: market, p_proposals: proposals }))?.saved) || 0 : 0;
  const auto = await db.rpc<{ enabled?: boolean; approved?: number }>("brain_daily_offers_autopilot", { p_store: market, p_day: today });
  return { had, proposed: proposals.length, saved, approved: auto?.enabled === true ? Number(auto.approved) || 0 : null };
}

export async function proposeStandingOffers(db: Db, market: Market, m: MarketFacts, save = true, changedTonight: readonly string[] = []): Promise<{ summary: string; rows: Record<string, unknown>[]; saved: number; taken_off?: number; note?: string }> {
  // Pairs our own orders showed nobody takes come off first, so the next best pair of that product takes their place now.
  const weak = save ? Number(await db.rpc<number>("brain_pairs_weak", { p_store: market })) || 0 : 0;
  const inp = await db.rpc<{ listings?: unknown; facts?: { taager_discounts_proven?: unknown }; thinnest?: { margin_bps?: unknown; title?: unknown } | null; trust?: Partial<OfferTrust>; weak_pairs?: unknown; pair_results?: unknown }>("brain_offer_inputs_core", { p_store: market });
  const offerListings = (Array.isArray(inp?.listings) ? inp.listings : []).filter((l): l is OfferListing => !!l && typeof l === "object"
    && typeof (l as OfferListing).listing_id === "string" && Number.isSafeInteger((l as OfferListing).price_minor) && Number.isSafeInteger((l as OfferListing).cost_minor));
  // The live offers the database keeps (approved, no problem): an owner-approved price keeps its pair.
  const state = await db.rpc<{ id?: string; kind?: string; status?: string; problem?: string | null; listing_id?: string | null; quantity?: number | null; price_minor?: number; slug?: string | null }[]>("store_offer_state", { p_store: market });
  const paired = new Set((Array.isArray(state) ? state : []).filter((o) => o.kind === "quantity" && o.status === "approved" && !o.problem && o.listing_id && (o.quantity === 2 || o.quantity === 3)).map((o) => o.listing_id!));
  const keepPairs = new Set((await db.select<{ listing_id: string }>("brain_listings", `select=listing_id&store_code=eq.${market}&pricing->>owner_price=eq.true&limit=1000`)).map((x) => x.listing_id).filter((x) => paired.has(x)));
  // Smart pricing (off: none of this runs): an offer knows its product's role, and a product whose price or role changed tonight keeps its offers as they are.
  const changed = new Set(m.smart ? changedTonight : []);
  if (m.smart) {
    const roles = new Map((await db.select<{ listing_id: string; smart: unknown }>("brain_listings", `select=listing_id,smart:pricing->smart&store_code=eq.${market}&pricing->smart=not.is.null&limit=5000`)).map((x) => [x.listing_id, savedRole({ smart: x.smart })]));
    for (const l of offerListings) l.role = roles.get(l.listing_id) ?? null;
  }
  const thin = inp?.thinnest && Number.isFinite(Number(inp.thinnest.margin_bps)) ? { margin_bps: Number(inp.thinnest.margin_bps), title: typeof inp.thinnest.title === "string" ? inp.thinnest.title : null } : null;
  const p = proposeOffers({ market: m, listings: offerListings, proven: inp?.facts?.taager_discounts_proven === true, trust: inp?.trust, keepPairs, changed, thinnest: thin,
    weakPairs: new Set(Array.isArray(inp?.weak_pairs) ? inp.weak_pairs.filter((x): x is string => typeof x === "string") : []), pairResults: inp?.pair_results && typeof inp.pair_results === "object" ? inp.pair_results as Record<string, number> : {} });
  const free = p.free_delivery, amount = (v: number) => `${minorToDecimal(v, m.minorDigits)} ${m.currency}`;
  // The amount is fixed (owner, 26 Dec 2026). What keeps too little of its price is named; the price step re-prices or hides it.
  const note = free?.under_share
    ? `Free delivery stays at ${amount(free.threshold_minor)}. «${free.thinnest_title ?? "one product"}» keeps only ${(free.thinnest_margin_bps! / 100).toFixed(1)}% of its price, under the 12.5% every order needs: the price step re-prices or hides it.` : undefined;
  const rows: Record<string, unknown>[] = [
    ...p.quantity.map((q) => ({ kind: "quantity", listing_id: q.listing_id, quantity: q.quantity, price_minor: q.price_minor })),
    ...p.bundles.map((b) => ({ kind: "bundle", slug: b.slug, title: b.title, price_minor: b.price_minor, meta: { theme: b.theme, tagline: b.tagline }, items: b.items.map((i) => ({ listing_id: i.listing_id, quantity: i.quantity })) })),
    ...(p.free_delivery ? [{ kind: "free_delivery", price_minor: p.free_delivery.threshold_minor }] : []),
  ];
  if (!save) return { summary: `${rows.length} worked out (dry run, nothing saved)`, rows, saved: 0, note };
  // Their addresses are read by themselves: `state` stops at the API's 1,000 rows, and Saudi Arabia has 3,000 offers (29 Dec 2026: every pair came
  // off and went back on each night, because none of them was in the part that arrived).
  // Themed sets, and pairs that are not among tonight's best, come off: never more pairs than pairs.ts allows.
  const live = (await db.rpc<{ id: string; title: string | null; theme: string | null; pieces: string[] }[]>("brain_live_sets", { p_store: market })) ?? [];
  const tonight = new Set(p.bundles.map((b) => b.slug)), slugs = new Map((live.length ? await db.select<{ id: string; slug: string | null }>("store_offers", `select=id,slug&store_code=eq.${market}&kind=eq.bundle&status=in.(approved,proposed)&limit=1000`) : []).map((o) => [o.id, o.slug ?? ""]));
  const off = (Array.isArray(live) ? live : []).filter((x) => x.theme !== "pair" || !tonight.has(slugs.get(x.id) ?? ""));
  const retired = off.length ? Number(await db.rpc<number>("brain_offers_retire", { p_store: market, p_ids: off.map((x) => x.id), p_why: "not among the store's pairs at Taager's second-product price" })) || 0 : 0;
  // The database follows the code switch, and a live quantity deal that is not a step of today's ladder comes off (4 and 5
  // pieces, products that are not featured, prices from before the ladder). An owner-approved pair stays.
  const steps = new Set(p.quantity.map((q) => `${q.listing_id}|${q.quantity}|${q.price_minor}`)), known = new Set(offerListings.map((l) => l.listing_id));
  const old = (Array.isArray(state) ? state : []).filter((o) => o.kind === "quantity" && o.status === "approved" && o.id && o.listing_id && known.has(o.listing_id) && !keepPairs.has(o.listing_id) && !changed.has(o.listing_id) && !steps.has(`${o.listing_id}|${o.quantity}|${o.price_minor}`));
  await db.rpc<number>("brain_ladder_night", { p_store: market, p_on: false, p_ids: old.map((o) => o.id) });
  let saved = 0;
  for (const chunk of offerChunks(changedOffers(rows, Array.isArray(state) ? state : []))) saved += Number((await db.rpc<{ saved?: number }>("brain_offers_save_core", { p_store: market, p_proposals: chunk }))?.saved) || 0;
  // Every proposal that is safe and earns the floor at full cost goes live by the rules (owner switch, on by default).
  // An unsafe one is refused by them; one waiting on its product's state (not shown, no cost yet) stays until that clears.
  // A live offer its own numbers no longer support (e.g. a price changed under it) is taken off by the same step.
  const rules = await db.rpc<{ enabled?: boolean; approved?: number; refused?: number; waiting_on_product?: number; taken_off?: number }>("brain_offers_apply_rules", { p_store: market });
  const takenOff = Number(rules?.taken_off) || 0;
  const approved = rules?.enabled ? `, ${Number(rules.approved) || 0} approved by the rules, ${Number(rules.refused) || 0} refused, ${Number(rules.waiting_on_product) || 0} waiting on their product${takenOff ? `, ${takenOff} live offer(s) taken off (their numbers no longer hold)` : ""}` : "";
  return { summary: `${rows.length} worked out, ${saved} new or changed${approved}${retired ? `, ${retired} old set(s) or pair(s) taken off` : ""}${weak ? `, ${weak} pair(s) nobody took replaced` : ""}`, rows, saved, taken_off: takenOff + retired + weak, note };
}

/**
 * The re-price rules in rounds: the database stops after about 5 seconds and says `more` (10 Dec 2026: 159 waiting
 * re-prices timed out in one statement), so the loop calls again until nothing is left, at most 12 rounds.
 */
export async function applyRepriceRules(db: Pick<DailyDeps["db"], "rpc">, market: string) {
  type Round = { enabled?: boolean; applied?: number; refused?: number; superseded?: number; left?: number; more?: boolean };
  const total = { enabled: false, applied: 0, refused: 0, superseded: 0, left: 0, more: false, rounds: 0 };
  for (let i = 0; i < 12; i++) {
    const r = await db.rpc<Round>("brain_reprice_apply_rules", { p_store: market });
    total.rounds++;
    if (!r?.enabled) return total;
    total.enabled = true;
    total.applied += Number(r.applied) || 0; total.refused += Number(r.refused) || 0; total.superseded += Number(r.superseded) || 0;
    total.left = Number(r.left) || 0; total.more = r.more === true;
    if (!total.more) break;
  }
  return total;
}

/**
 * The proposals worth saving: a quantity deal already live at the same price is left out, because saving it changes
 * nothing, neither itself nor a bigger deal of the same product. Each batch re-checks every offer of the store
 * (23 Dec 2026: Saudi's eight batches of unchanged deals took 40 s and the loop ran past the function's 150 s).
 */
export function changedOffers<T extends Record<string, unknown>>(rows: T[], state: { kind?: string; status?: string; listing_id?: string | null; quantity?: number | null; price_minor?: number }[]): T[] {
  const live = new Set(state.filter((o) => o.kind === "quantity" && o.status === "approved").map((o) => `${o.listing_id}|${o.quantity}|${o.price_minor}`));
  return rows.filter((r) => r.kind !== "quantity" || !live.has(`${r.listing_id}|${r.quantity}|${r.price_minor}`));
}

/**
 * Standing-offer proposals in batches the database accepts (brain_offers_save_core takes at most 400; 10 Dec 2026:
 * Saudi's 590 products made more and the whole step failed). A product's deals stay in one batch, because a new deal
 * for fewer pieces decides whether that product's live bigger deal is kept.
 */
export function offerChunks<T extends Record<string, unknown>>(rows: T[], size = 300): T[][] {
  const groups = new Map<string, T[]>();
  rows.forEach((r, i) => {
    const k = r.kind === "quantity" && typeof r.listing_id === "string" ? "q:" + r.listing_id : "x:" + i;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  });
  const out: T[][] = [];
  let cur: T[] = [];
  for (const g of groups.values()) {
    if (cur.length && cur.length + g.length > size) { out.push(cur); cur = []; }
    cur.push(...g);
  }
  if (cur.length) out.push(cur);
  return out;
}

/** Hidden only because of its price: another price can bring it back, so it keeps being priced. */
export const PRICE_REASONS: ReadonlySet<string> = new Set(["margin_below_floor", "below_supplier_cost", "under_supplier_minimum", "over_supplier_maximum", "margin_below_share"]);

/**
 * Price proposals for every live product from Taager's current cost and the saved shop prices (no AI, no search).
 * Used by the daily loop and by the scheduler-only action "reprice" (dry run returns the rows without saving).
 */
export async function proposeReprices(db: DailyDeps["db"], market: string, m: MarketFacts, planning: number, listingsIn?: Listing[], save = true, align = false) {
  const listings = listingsIn ?? ((await db.rpc<Listing[]>("brain_daily_listings", { p_store: market })) ?? []);
  const out: Record<string, unknown>[] = [];
  const res = { changes: 0, pauses: 0, examples: [] as { title: string; reason: string }[], rows: [] as Record<string, unknown>[], flexible: [] as { listing_id: string; reason: FlexibleReason }[],
    /** Smart pricing: the products whose price or role changed tonight. */ changed: [] as string[] };
  // A pack folded into its product's card (in_family) keeps being priced: its price is the card's "N for X".
  const live = listings.filter((l) => l.hidden_reason === null || l.hidden_reason === "in_family" || PRICE_REASONS.has(l.hidden_reason));
  if (!live.length) return res;
  const evidence = new Map<string, CompetitorEvidence[]>(), maxPrice = new Map<string, number>(), similar = await similarDoors(db, market, m, Date.now());
  for (let i = 0; i < live.length; i += 80) {
    const skus = live.slice(i, i + 80).map((l) => `"${l.sku.replace(/"/g, "")}"`).join(",");
    const rows = await db.select<DatedEvidence & { sku: string }>("market_price_evidence", `select=sku,retailer,url,price_minor,delivery_minor,match,confidence,credible,source,seen_at&store_code=eq.${market}&sku=in.(${skus})&limit=2000`);
    const bySku = new Map<string, (DatedEvidence & { sku: string })[]>();
    for (const r of rows) bySku.set(r.sku, [...(bySku.get(r.sku) ?? []), { ...r, confidence: Number(r.confidence) }]);
    // One rule for which rows count today (fresh reseller prices; a shop's live price replaces older research of it).
    for (const [sku, list] of bySku) evidence.set(sku, usableEvidence(list, Date.now(), m.rules?.days));
    // Taager's maximum selling price: a re-price never goes above it (3 Dec 2026 audit: the re-price step did not read it).
    const fin = await db.select<{ sku: string; financials: { maxPrice?: unknown; pricingRange?: { max?: unknown } } | null }>("taager_catalog", `select=sku,financials&market=eq.${market}&sku=in.(${skus})&limit=200`);
    for (const t of fin) { const v = decimalToMinor(t.financials?.pricingRange?.max ?? t.financials?.maxPrice, m.minorDigits); if (v && v > 0) maxPrice.set(t.sku, v); }
  }
  // The two profit levels (offer-rules.ts): the rule answers once per level, and at most 20% of the shown products get the
  // flexible one, only to stay listed or to come closer to a known shop price. The choice and its reason are saved.
  const ask = (l: Listing, level: ProfitLevel) => reprice({ inputs: { cost_minor: l.cost_minor, floor_minor: l.floor_minor, suggested_minor: null, max_minor: maxPrice.get(l.sku) ?? null }, competitors: evidence.get(l.sku) ?? [], m, deliveryRateBps: planning,
    current_price_minor: l.price_minor, exception_approved: !!l.pricing?.band_exception, not_featured: l.not_featured === true, owner_price: l.pricing?.owner_price === true, level, similar_door_minor: similar.get(l.sku) ?? null, ...(m.smart ? { role_before: savedRole(l.pricing), align } : {}) });
  const answer = (l: Listing, r: ReturnType<typeof reprice>): LevelAnswer => ({ action: r.action, price_minor: r.action === "pause" ? null : r.action === "change" && r.new_price_minor ? r.new_price_minor : l.price_minor });
  const cases: LevelCase[] = live.map((l) => { const n = ask(l, "normal"), f = ask(l, "flexible"), d = n.decision;
    return { id: l.listing_id, normal: answer(l, n), flexible: answer(l, f), delivery_fee_minor: m.shippingMinor, owner_price: l.pricing?.owner_price === true,
      market_door_minor: d.state === "priced" && d.competitor_basis === "exact" && d.competitor_cheapest_minor != null ? d.competitor_cheapest_minor : null }; });
  const flexible = new Map<string, FlexibleReason>(chooseFlexible(cases, live.filter((l) => l.hidden_reason === null || (PRICE_REASONS.has(l.hidden_reason) && l.hidden_reason !== "below_supplier_cost")).length).map((c) => [c.id, c.reason]));
  res.flexible = [...flexible].map(([listing_id, reason]) => ({ listing_id, reason }));
  // The mark follows the choice even when the price itself does not move (a product that left the level loses it).
  if (save && (flexible.size || live.some((l) => savedLevel(l.pricing) === "flexible")))
    await db.rpc("brain_profit_levels_save", { p_store: market, p_rows: res.flexible });
  const roles: { listing_id: string; role: SmartRole; weak?: SmartWeak; out?: string }[] = [];
  for (const l of live) {
    const level: ProfitLevel = flexible.has(l.listing_id) ? "flexible" : "normal";
    const r = ask(l, level);
    if (level === "flexible" && r.decision.state === "priced") r.decision = { ...r.decision, profit_level: { level, reason: flexible.get(l.listing_id)! } };
    if (m.smart && r.decision.state === "priced" && r.decision.smart) {
      const { role, weak } = r.decision.smart;
      roles.push({ listing_id: l.listing_id, role, ...(weak ? { weak } : {}) });
      if (r.action === "change" || role !== savedRole(l.pricing)) res.changed.push(l.listing_id);
    } else if (m.smart && r.action === "pause") roles.push({ listing_id: l.listing_id, role: savedRole(l.pricing) ?? "normal", out: r.decision.blocked_reason ?? "no_price_allowed" }); // hidden until a price is allowed again
    // An owner-approved price that still earns is left exactly as it is, style included.
    if (l.pricing?.owner_price === true && r.action === "keep") continue;
    // No shop evidence for this product: keep a price that still earns the floor rather than drift to Taager's default.
    // A price that breaks a hard rule (Taager's limits, the 15-50% band) moves all the same (session 13b: two Egypt
    // products published without a shop price sat above the 50% ceiling every night).
    if (r.action === "change" && !(evidence.get(l.sku)?.length) && !r.forced) continue;
    if (r.action === "keep") continue;
    out.push({ listing_id: l.listing_id, action: r.action, new_price_minor: r.new_price_minor ?? null, reason: r.reason, pricing: r.decision.state === "priced" ? r.decision : {} });
    res.rows.push({ sku: l.sku, title: l.title, action: r.action, old_price_minor: l.price_minor, new_price_minor: r.new_price_minor ?? null, reason: r.reason,
      competitor: r.decision.state === "priced" ? { basis: r.decision.competitor_basis, cheapest_minor: r.decision.competitor_cheapest_minor, retailer: r.decision.competitor_cheapest_retailer } : null,
      below_band_option_minor: r.decision.below_band_option?.price_minor ?? null });
    if (r.action === "pause") res.pauses++; else res.changes++;
    if (res.examples.length < 6) res.examples.push({ title: l.title, reason: r.reason });
  }
  if (save) for (let i = 0; i < out.length; i += 200) await db.rpc("brain_reprice_save", { p_store: market, p_rows: out.slice(i, i + 200) });
  // The database refuses roles while a store's switch is off. `weak` is never featured (store_market_apply), `out` is hidden (brain_listing_state_base).
  if (save && m.smart && roles.length) await db.rpc("brain_smart_roles_save", { p_store: market, p_rows: roles });
  return res;
}

export type TwinCandidate = { listing_a: string; listing_b: string; title_a?: string | null; title_b?: string | null; same_picture?: boolean };
/** The brief's line about possible duplicates: how many, and the first three pairs by title. Empty when there are none. */
export function duplicateNote(pairs: TwinCandidate[]): string {
  if (!pairs.length) return "";
  const show = pairs.slice(0, 3).map((p) => `«${String(p.title_a ?? p.listing_a).slice(0, 60)}» / «${String(p.title_b ?? p.listing_b).slice(0, 60)}»`).join("; ");
  return `Possible duplicates: ${pairs.length} pair(s) of shown products look like one product (${show}${pairs.length > 3 ? "; …" : ""}). Look at each pair side by side: retire one, or record that they differ (store_duplicate_reviews).`;
}

export type PictureCheck = { shown?: number; unapproved?: number; unapproved_examples?: { title?: string }[]; hidden_for_picture?: number; hidden_with_new_photo?: { title?: string; new_photos?: number }[] };
/** The brief's line about main pictures. Empty when every shown main picture is approved and no hidden product has a new photo. */
export function pictureNote(c: PictureCheck): string {
  const un = Number(c.unapproved) || 0, back = Array.isArray(c.hidden_with_new_photo) ? c.hidden_with_new_photo : [];
  const parts: string[] = [];
  if (un) parts.push(`${un} of ${Number(c.shown) || 0} shown products have a main picture no session has approved against the standard (for example ${(c.unapproved_examples ?? []).slice(0, 2).map((e) => `«${String(e.title ?? "").slice(0, 50)}»`).join(", ")})`);
  if (back.length) parts.push(`${back.length} product(s) hidden for their main picture have a new supplier photo to look at (${back.slice(0, 2).map((e) => `«${String(e.title ?? "").slice(0, 50)}»`).join(", ")})`);
  return parts.length ? `Main pictures: ${parts.join("; ")}.` : "";
}
