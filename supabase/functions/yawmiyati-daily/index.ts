// Yawmiyati Brain — daily loop endpoint (one market per call).
// Called every morning by the database scheduler (pg_cron → brain_daily_kick → this function, header x-cron-secret)
// or by the owner from /admin ("Run the daily loop now", owner JWT). Deployed with JWT verification off because the
// scheduler has no user; the function authenticates every request itself and answers 401 otherwise.
// Secrets (Supabase Edge Function secrets, never in the browser or the repository):
//   CRON_SECRET                         shared with the scheduler through Supabase Vault
//   The market's WooCommerce key comes from Vault (one-click link); absent = "not connected"
//   POSTHOG_PERSONAL_API_KEY, POSTHOG_PROJECT_ID, POSTHOG_HOST (default https://us.posthog.com)
//   ANTHROPIC_API_KEY                   the brain's key: refreshes shop prices older than 14 days, inside the market's daily cap (absent = skipped)
//   BLACKLIST_HASH_KEY                  key of the one-way phone hash (32+ random characters, never changed once orders exist)
// Two more actions share this endpoint because they too run without a signed-in user:
//   advance   one step of one running build (scheduler every minute, or right after a build is started). The build runs on
//             the server; /admin only shows progress. A step that moved the build forward calls the next one at once.
//   model_trial  writes the latest build's pages again with another model, stores them, publishes nothing.
//   site_probe  a read-only look at the store's order site: newest products, bin, webhooks, health (scheduler secret only).
//   order_status  reads the statuses of orders that changed on the store's order site (scheduler secret only). DARK:
//             nothing schedules it, and it answers "checkout_off" while order submission is off (docs/handoff/ORDER-STATUS.md).
//   after_sync  the work after one store's Taager sync: prices, offers, deal list, daily offers (scheduler secret only).
//   audit     the price audit of every live product (scheduler secret only; see scripts/price-audit.ts).
//   smoke     the live smoke test: one cheap real AI call per kind of answer (deploy workflow, scheduler, owner button).
// It never publishes or switches a flag. It spends AI money only to refresh stale shop prices, inside the daily cap.
// It approves by itself only when the owner switched autopilot on for the market (database function brain_autopilot_apply).
import { BRAND_OWNER_ORIGINS } from "../_shared/brand.ts";
import { vaultWoo } from "../_shared/woo-credentials.ts";
import { createDb } from "../_shared/brain/db.ts";
import { isMarket, type Market } from "../_shared/brain/markets.ts";
import { planningBaseBps } from "../_shared/brain/runner.ts";
import { proposeDailyOffers, withPlanningCost, type DailyInputs } from "../_shared/brain/daily-offers.ts";
import { reviewLivePages } from "../_shared/brain/page-review.ts";
import { auditPlanningBps, proposeReprices, proposeStandingOffers, runDaily, runDailyChecks, runPriceAudit, topUpDailyToday } from "../_shared/learn/daily.ts";
import { auditTable } from "../_shared/brain/price-audit.ts";
import { refreshResellerPrices } from "../_shared/learn/reseller-prices.ts";
import { contentTrial, reviseFromReviews, step, waitingForBatches } from "../_shared/brain/runner.ts";
import { probeOrderSite } from "../_shared/learn/woo-site.ts";
import { syncOrderStatuses } from "../_shared/order/order-status.ts";
import { knownModel } from "../_shared/brain/anthropic.ts";
import { runSmoke } from "../_shared/brain/smoke.ts";
import { recheckLivePictures } from "../_shared/brain/picture-recheck.ts";
import { afterSync } from "../_shared/learn/after-sync.ts";
import { loadMarket, loadMarketStrict } from "../_shared/brain/taager-facts.ts";
import { FIXTURE_WOO_ORDERS } from "../_shared/learn/fixtures/woo-orders.ts";
import { fixturesAllowed } from "../_shared/learn/fixtures/flag.ts";

const DIAL: Record<Market, string> = { sa: "+966", ae: "+971", om: "+968", eg: "+20", iq: "+964" };
const ALLOWED_ORIGINS = new Set([
  "https://yawmiyati-storefront-staging.rashid-hamzy.workers.dev",
  ...BRAND_OWNER_ORIGINS,
  ...(Deno.env.get("BRAIN_ALLOWED_ORIGINS") ?? "").split(",").map((x) => x.trim()).filter(Boolean),
]);
const cors = (origin: string | null): Record<string, string> => (origin && ALLOWED_ORIGINS.has(origin)
  ? { "access-control-allow-origin": origin, "access-control-allow-headers": "authorization, apikey, content-type", "access-control-allow-methods": "POST, OPTIONS", vary: "Origin" } : {});
let ORIGIN: string | null = null;
const json = (data: unknown, status: number) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...cors(ORIGIN) } });
/** Constant-time comparison of two secrets. */
function same(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}
async function isMember(url: string, anon: string, jwt: string, store: string): Promise<boolean> {
  if (!/^Bearer\s+\S+/i.test(jwt)) return false;
  const res = await fetch(url.replace(/\/$/, "") + "/rest/v1/rpc/brain_is_member", { method: "POST", headers: { apikey: anon, authorization: jwt, "content-type": "application/json" }, body: JSON.stringify({ p_store: store }), signal: AbortSignal.timeout(8000) });
  return res.ok && (await res.json()) === true;
}
Deno.serve(async (req) => {
  ORIGIN = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(ORIGIN) });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), anon = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !service || !anon) return json({ error: "server_not_configured" }, 500);
  let body: { store?: string; action?: string; run_id?: string; hop?: number; trigger?: string };
  try { body = await req.json(); } catch { return json({ error: "invalid_json" }, 400); }
  if (!isMarket(body.store)) return json({ error: "invalid_store" }, 400);
  const store = body.store;
  const cronSecret = Deno.env.get("CRON_SECRET") ?? "", given = req.headers.get("x-cron-secret") ?? "";
  const byCron = cronSecret.length >= 24 && same(cronSecret, given);
  if (!byCron && !(await isMember(url, anon, req.headers.get("authorization") ?? "", store))) return json({ error: "unauthorized" }, 401);
  const db = createDb(url, service);
  // When this call started: batches stop in time to answer instead of running the function out of resources.
  const started = Date.now();
  try {
    if (byCron && body.action !== "advance" && body.action !== "smoke") {
      const on = (await db.select<{ daily_loop_enabled: boolean }>("brain_settings", `select=daily_loop_enabled&store_code=eq.${store}`))[0]?.daily_loop_enabled;
      if (on === false) return json({ skipped: "daily loop is switched off for this market" }, 200);
    }
    const vw = await vaultWoo(url, service, store);
    const wooUrl = vw?.url, wooKey = vw?.key, wooSecret = vw?.secret;
    const anthropicKey = Deno.env.get("ANTHROPIC_API_KEY") ?? null;
    if (body.action === "advance") {
      if (!body.run_id || !/^[0-9a-f-]{36}$/i.test(body.run_id)) return json({ error: "run_id_required" }, 400);
      const before = (await db.select<{ store_code: string; stage: string; status: string; cursor: Record<string, unknown> }>("brain_runs", `select=store_code,stage,status,cursor&id=eq.${body.run_id}`))[0];
      if (!before || before.store_code !== store) return json({ error: "run_not_found" }, 404);
      const run = await step({ db, market: store, woo: wooUrl && wooKey && wooSecret ? { origin: wooUrl, key: wooKey, secret: wooSecret } : null, anthropicKey }, body.run_id);
      // Carry on at once while the build moves and is not just waiting for the AI to finish a batch; the scheduler is the
      // safety net. A new request per step keeps every step inside its own time and CPU limits.
      const moved = run.stage !== before.stage || JSON.stringify(run.cursor) !== JSON.stringify(before.cursor);
      const hop = Number(body.hop ?? 0) || 0;
      if (run.status === "running" && moved && !waitingForBatches(run) && hop < 80 && cronSecret.length >= 24) {
        const next = fetch(url.replace(/\/$/, "") + "/functions/v1/yawmiyati-daily", { method: "POST", headers: { "content-type": "application/json", "x-cron-secret": cronSecret },
          body: JSON.stringify({ store, action: "advance", run_id: body.run_id, hop: hop + 1 }), signal: AbortSignal.timeout(150_000) }).then((r) => r.body?.cancel()).catch(() => {});
        (globalThis as { EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void } }).EdgeRuntime?.waitUntil?.(next);
      }
      return json({ run: { id: run.id, stage: run.stage, status: run.status, progress: run.progress }, moved }, 200);
    }
    if (body.action === "site_probe") {
      // Scheduler secret only, read-only: what the order site holds and when it last got a product (learn/woo-site.ts).
      if (!byCron) return json({ error: "unauthorized" }, 401);
      if (!wooUrl || !wooKey || !wooSecret) return json({ error: "order_site_not_linked" }, 200);
      const skus = (body as { skus?: unknown }).skus;
      const wanted = Array.isArray(skus) ? skus.filter((x): x is string => typeof x === "string" && /^[\w-]{3,60}$/.test(x)).slice(0, 100) : [];
      return json({ store, at: new Date().toISOString(), ...(await probeOrderSite({ origin: wooUrl, key: wooKey, secret: wooSecret }, wanted)) }, 200);
    }
    if (body.action === "order_status") {
      // Scheduler secret only. Reports each changed order's status to the database, which decides what it does.
      if (!byCron) return json({ error: "unauthorized" }, 401);
      const result = await syncOrderStatuses({ market: store, rpc: (fn, args) => db.rpc(fn, args),
        woo: wooUrl && wooKey && wooSecret ? { origin: wooUrl, key: wooKey, secret: wooSecret } : null,
        cursor: {
          read: async () => (await db.select<{ status_synced_through: string | null }>("order_sync_state", `select=status_synced_through&store_code=eq.${store}`))[0]?.status_synced_through ?? null,
          write: async (through) => { await db.patch("order_sync_state", `store_code=eq.${store}`, { status_synced_through: through }); },
        } });
      return json({ store, at: new Date().toISOString(), ...result }, 200);
    }
    if (body.action === "model_trial") {
      // Same real products, one model, nothing published: for reading two models' pages side by side (docs/AI-COSTS.md).
      const model = String((body as { model?: string }).model ?? "");
      if (!knownModel(model)) return json({ error: "unknown or unpriced model" }, 400);
      const trial = await contentTrial({ db, market: store, woo: null, anthropicKey }, model, Number((body as { count?: number }).count ?? 5), 1_000_000);
      await db.insert("brain_model_trials", { store_code: store, kind: "content", model, source_run: trial.source_run, pages: trial.pages, cost_microusd: trial.cost_microusd });
      return json({ model, pages: trial.pages.length, cost_microusd: trial.cost_microusd }, 200);
    }
    if (body.action === "pictures") {
      // Scheduler secret only: re-checks the main picture of every product already on the store (picture-recheck.ts).
      if (!byCron) return json({ error: "unauthorized" }, 401);
      if (!anthropicKey) return json({ error: "missing secret ANTHROPIC_API_KEY" }, 400);
      const settings = (await db.select<{ research_model: string }>("brain_settings", `select=research_model&store_code=eq.${store}`))[0];
      const only = Array.isArray((body as { skus?: unknown }).skus) ? ((body as { skus: unknown[] }).skus.filter((x) => typeof x === "string") as string[]).slice(0, 200) : undefined;
      return json(await recheckLivePictures({ db, market: store, anthropicKey, model: settings?.research_model ?? "claude-haiku-5-5", limit: 120, only }), 200);
    }
    if (body.action === "offers") {
      // Scheduler secret only: the daily loop's standing-offer step on its own (proposals for the owner, nothing approved).
      if (!byCron) return json({ error: "unauthorized" }, 401);
      const dry = (body as { dry?: unknown }).dry === true;
      const r = await proposeStandingOffers(db, store, (await loadMarketStrict(db, store)).m, !dry);
      return json({ summary: r.summary, saved: r.saved, kinds: r.rows.reduce((k: Record<string, number>, x) => ({ ...k, [String(x.kind)]: (k[String(x.kind)] ?? 0) + 1 }), {}), ...(dry ? { rows: r.rows } : {}) }, 200);
    }
    if (body.action === "review") {
      // Scheduler secret only: the shopper's review of live product pages (all, or the given SKUs). "act" pauses a page
      // a shopper would be misled by; without it nothing on the store changes.
      if (!byCron) return json({ error: "unauthorized" }, 401);
      if (!anthropicKey) return json({ error: "missing secret ANTHROPIC_API_KEY" }, 400);
      const b = body as { skus?: unknown; act?: unknown; stale_only?: unknown; limit?: unknown };
      // The review needs judgement (what a piece IS, whether a photo shows it): the page writer's model, not the research one.
      const settings = (await db.select<{ content_model: string }>("brain_settings", `select=content_model&store_code=eq.${store}`))[0];
      const only = Array.isArray(b.skus) ? (b.skus.filter((x) => typeof x === "string") as string[]).slice(0, 200) : undefined;
      const limit = typeof b.limit === "number" && b.limit >= 1 && b.limit <= 200 ? Math.floor(b.limit) : 60;
      return json(await reviewLivePages({ db, market: store, anthropicKey, model: settings?.content_model ?? "claude-sonnet-5-5", only, limit,
        staleOnly: b.stale_only === true, act: b.act === true, deadline: started + 110_000 }), 200);
    }
    if (body.action === "revise") {
      // Scheduler secret only: rewrite live pages whose latest review found a problem, with the reviewer's findings
      // (runner.ts reviseFromReviews). A rewrite replaces the page only when the checker finds nothing; price and photos stay.
      if (!byCron) return json({ error: "unauthorized" }, 401);
      if (!anthropicKey) return json({ error: "missing secret ANTHROPIC_API_KEY" }, 400);
      const b = body as { skus?: unknown; limit?: unknown };
      const only = Array.isArray(b.skus) ? (b.skus.filter((x) => typeof x === "string") as string[]).slice(0, 200) : undefined;
      const limit = typeof b.limit === "number" && b.limit >= 1 && b.limit <= 40 ? Math.floor(b.limit) : 3;
      const r = await reviseFromReviews({ db, market: store, woo: null, anthropicKey }, { only, limit, deadline: started + 80_000 });
      // The rewritten pages are reviewed again at once, so a fixed page comes back (or gets its next rewrite) the same hour.
      if (r.revised.length && (body as { review?: unknown }).review !== false) {
        const settings = (await db.select<{ content_model: string }>("brain_settings", `select=content_model&store_code=eq.${store}`))[0];
        const again = await reviewLivePages({ db, market: store, anthropicKey, model: settings?.content_model ?? "claude-sonnet-5-5", only: r.revised, staleOnly: true, act: true, deadline: started + 125_000 });
        return json({ ...r, review: { ok: again.ok, fix: again.fix, hide: again.hide, unpaused: again.unpaused ?? [], failed: again.failed, cost_microusd: again.cost_microusd } }, 200);
      }
      return json(r, 200);
    }
    if (body.action === "daily_offers") {
      // Scheduler secret only: tomorrow's daily offers worked out again from today's costs (proposals; dry run saves nothing).
      if (!byCron) return json({ error: "unauthorized" }, 401);
      const dry = (body as { dry?: unknown }).dry === true;
      const { m } = await loadMarketStrict(db, store);
      const inp = await db.rpc<DailyInputs>("brain_daily_offer_inputs", { p_store: store });
      if (!inp?.target?.day) return json({ error: "not available" }, 200);
      const proposals = proposeDailyOffers({ ...inp, facts: withPlanningCost(inp.facts, await auditPlanningBps(db, store, m), m), listings: Array.isArray(inp.listings) ? inp.listings : [] }, m);
      if (dry) return json({ day: inp.target.day, proposed: proposals.length, saved: false, rows: proposals }, 200);
      await db.rpc("brain_daily_offers_save", { p_store: store, p_day: inp.target.day, p_proposals: proposals });
      // The same as the daily loop: offers that pass every check go live by the rules (5 Dec: run on its own, ten
      // good offers waited as proposals).
      const auto = await db.rpc<{ enabled?: boolean; approved?: number }>("brain_daily_offers_autopilot", { p_store: store, p_day: inp.target.day });
      return json({ day: inp.target.day, proposed: proposals.length, saved: true, approved: auto?.enabled === true ? Number(auto.approved) || 0 : null, rows: proposals }, 200);
    }
    if (body.action === "daily_topup") {
      // Scheduler secret only: today's daily offers topped up when fewer than the home section needs (learn/daily.ts).
      if (!byCron) return json({ error: "unauthorized" }, 401);
      const { m } = await loadMarketStrict(db, store);
      const inp = await db.rpc<DailyInputs>("brain_daily_offer_inputs", { p_store: store });
      if (!inp?.today) return json({ error: "not available" }, 200);
      return json(await topUpDailyToday(db, store, m, inp.today), 200);
    }
    if (body.action === "after_sync") {
      // Scheduler only (taager_after_sync_tick): one store, one finished import.
      if (!byCron) return json({ error: "unauthorized" }, 401);
      const batch = (body as { batch?: unknown }).batch;
      if (typeof batch !== "string" || !/^[0-9a-f-]{36}$/i.test(batch)) return json({ error: "batch_required" }, 400);
      return json(await afterSync(db, store, (await loadMarketStrict(db, store)).m, batch), 200);
    }
    if (body.action === "reprice") {
      // Scheduler secret only: the daily loop's price step on its own (proposals for the owner; dry run saves nothing).
      if (!byCron) return json({ error: "unauthorized" }, 401);
      const dry = (body as { dry?: unknown }).dry === true;
      const { m } = await loadMarketStrict(db, store);
      const settings = (await db.select<{ delivery_rate_bps: number | null }>("brain_settings", `select=delivery_rate_bps&store_code=eq.${store}`))[0] ?? { delivery_rate_bps: null };
      const lastRun = (await db.select<{ summary: Record<string, unknown> }>("brain_runs", `select=summary&store_code=eq.${store}&order=created_at.desc&limit=1`))[0]?.summary ?? {};
      const skus = ((await db.rpc<{ sku: string }[]>("brain_daily_listings", { p_store: store })) ?? []).map((l) => l.sku);
      const resellers = await refreshResellerPrices({ db, market: store, m, skus }).catch(() => null);
      const r = await proposeReprices(db, store, m, planningBaseBps(settings as never, lastRun, m), undefined, !dry);
      return json({ changes: r.changes, pauses: r.pauses, saved: !dry, resellers, rows: r.rows }, 200);
    }
    if (body.action === "audit") {
      // Scheduler secret only: the price audit on its own (brain/price-audit.ts). Saved unless dry; the answer carries the
      // counts, the flagged rows and, on request, every row.
      if (!byCron) return json({ error: "unauthorized" }, 401);
      const b = body as { dry?: unknown; rows?: unknown };
      const { m } = await loadMarketStrict(db, store);
      const r = await runPriceAudit(db, store, m, Date.now(), b.dry !== true);
      return json({ audited_at: r.audited_at, products: r.products, flagged: r.flagged, counts: r.counts, dearer_at_lowest_allowed: r.dearer_at_lowest_allowed, no_exact_seller: r.no_exact_seller, saved: b.dry !== true,
        sets: r.sets, rows: b.rows === "all" ? r.rows : b.rows === "none" ? [] : r.rows.filter((x) => x.flags.length),
        ...(b.rows === "table" ? { table: auditTable(r, m) } : {}),
      }, 200);
    }
    if (body.action === "smoke") {
      const trigger = byCron ? (body.trigger === "deploy" ? "deploy" : "schedule") : "owner";
      if (!anthropicKey) { await db.insert("brain_health", { trigger, ok: false, results: [{ name: "research", ok: false, detail: "The AI key (ANTHROPIC_API_KEY) is not set on the server", cost_microusd: 0, ms: 0 }], cost_microusd: 0 }); return json({ ok: false, error: "missing secret ANTHROPIC_API_KEY" }, 200); }
      const budget = await db.rpc<{ remaining_microusd?: number } | null>("brain_budget_state_core", {}).catch(() => null);
      if (budget && typeof budget.remaining_microusd === "number" && budget.remaining_microusd < 100_000) return json({ ok: true, skipped: "the monthly AI budget is used up; the test spends nothing" }, 200);
      // The owner's AI pause covers the owner's own button too (7 Dec 2026); a deploy already skips it (#415).
      if (trigger === "owner" && await db.rpc<boolean>("brain_ai_paused", {}).then((v) => v === true, () => true)) return json({ ok: true, skipped: "AI is paused until the credit is back; the test spends nothing" }, 200);
      const settings = (await db.select<{ research_model: string; content_model: string }>("brain_settings", `select=research_model,content_model&store_code=eq.${store}`))[0];
      const sample = (await db.select<{ detail: { media?: { url?: string }[] } | null; listing: { picture?: string } | null }>("taager_catalog", `select=detail,listing&market=eq.${store}&limit=5`).catch(() => []));
      const pics = [...new Set(JSON.stringify(sample).match(/[0-9a-f]{8}-[0-9a-f-]{27}\.(?:jpe?g|png|webp)/g) ?? [])];
      const result = await runSmoke({ db, m: (await loadMarket(db, store)).m, anthropicKey, researchModel: settings?.research_model ?? "claude-haiku-5-5", contentModel: settings?.content_model ?? "claude-haiku-5-5" }, pics);
      await db.insert("brain_health", { trigger, ok: result.ok, results: result.checks, cost_microusd: result.cost_microusd });
      return json(result, 200);
    }
    if (body.action === "checks") {
      // The night's second call: started by "run" below when the brief is saved.
      if (!byCron) return json({ error: "unauthorized" }, 401);
      const day = String((body as { day?: unknown }).day ?? "");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return json({ error: "day_required" }, 400);
      return json({ day, steps: await runDailyChecks({ db, market: store }, day) }, 200);
    }
    const phKey = Deno.env.get("POSTHOG_PERSONAL_API_KEY"), phProject = Deno.env.get("POSTHOG_PROJECT_ID");
    // The scheduler's run leaves the store's checks to a second call, so each half has its own 150 seconds; the owner's button waits for both.
    const checksLater = byCron && cronSecret.length >= 24;
    const result = await runDaily({
      checksLater,
      db, market: store, dialingCode: DIAL[store], anthropicKey,
      woo: wooUrl && wooKey && wooSecret ? { origin: wooUrl, key: wooKey, secret: wooSecret } : null,
      posthog: phKey && phProject ? { host: Deno.env.get("POSTHOG_HOST") ?? "https://us.posthog.com", projectId: phProject, apiKey: phKey } : null,
      phoneHashKey: (Deno.env.get("BLACKLIST_HASH_KEY") ?? "").length >= 32 ? Deno.env.get("BLACKLIST_HASH_KEY")! : null,
      fixtureOrders: fixturesAllowed(Deno.env.get("YAWMIYATI_FIXTURES"), req.url, Deno.env.get("DENO_DEPLOYMENT_ID")) ? FIXTURE_WOO_ORDERS : null,
    });
    if (checksLater) {
      const next = fetch(url.replace(/\/$/, "") + "/functions/v1/yawmiyati-daily", { method: "POST", headers: { "content-type": "application/json", "x-cron-secret": cronSecret },
        body: JSON.stringify({ store, action: "checks", day: result.day }), signal: AbortSignal.timeout(150_000) }).then((r) => r.body?.cancel()).catch(() => {});
      (globalThis as { EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void } }).EdgeRuntime?.waitUntil?.(next);
    }
    return json({ day: result.day, proposals: result.proposals, steps: result.steps, to_approve: result.brief.to_approve, headline: result.brief.headline }, 200);
  } catch (e) {
    return json({ error: String(e).slice(0, 400) }, 500);
  }
});
