// The Yawmiyati Brain run engine. Each call to `step` advances one run as far as
// its time budget allows and saves where it stopped, so the dashboard can drive a
// long run in short, visible steps. Paid AI calls pass a daily budget gate first,
// and every call's exact cost is written to brain_cost_ledger.
import { loadMarket } from "./taager-facts.ts";
import { minorToDecimal, type Market, type MarketFacts } from "./markets.ts";
import { normalizeWoo, type OfferRow } from "./woo-normalize.ts";
import { normalizeTaager, TAAGER_MAPPING, type TaagerCatalogRow } from "./taager-normalize.ts";
import { capabilityReport, offerKind, type FieldMapping } from "./catalog-analysis.ts";
import { audiencePrompt, parseAudience, prefilterRank, prefilterScan, finalScore, selectFinal, merchandise, type PrefilterRow, type StoreCategory } from "./selection.ts";
import { decidePrice, freeDeliveryThreshold, isTaagerSeller, marketReference, type PriceDecision } from "./economics.ts";
import { quantityOffersDual, salePlan, taagerFacts, titleOverlap, type StockPoint, type TaagerRank } from "./taager-economics.ts";
import { dearerTier } from "./supplier-sanity.ts";
import { orderPictures, parsePictureVerdicts, picturePrompt } from "./bundles.ts";
import { isSessionBatch, isSessionRun, SESSION_GIVE_UP_MS, sessionBatchEnded, sessionBatchResults, sessionCreateBatch } from "./session.ts";
import { batchId, batchResults, callClaude, createBatch, estimateMax, extractJson, getBatch, jsonAnswer, messageParams, parseBatchId, readMessage, type BatchLine, type BatchRequest, type CallResult, type Metered } from "./anthropic.ts";
import { pageFacts, settleReview, type ReviewProblem } from "./page-review.ts";
import { WRITER_RULES_VERSION, contentPrompt, contentSourceText, evidenceRows, mappingPrompt, parseContent, parseMapping, parseResearch, researchPrompt, type SetPiece } from "./prompts.ts";
import type { Db } from "./db.ts";
import { mediaUrl } from "./media-url.ts";

export type WooCreds = { origin: string; key: string; secret: string };
export type Deps = {
  db: Db; market: Market; woo: WooCreds | null; anthropicKey: string | null;
  fetchImpl?: typeof fetch; timeBudgetMs?: number; now?: () => number; concurrency?: number;
};
type Run = { id: string; store_code: string; stage: string; status: string; cursor: Record<string, unknown>; progress: Record<string, unknown>; summary: Record<string, unknown> };
type Settings = { daily_budget_microusd: number; research_model: string; content_model: string; shortlist_size: number; selection_size: number; max_searches_per_product: number; delivery_rate_bps: number | null; field_mapping: FieldMapping; use_batches?: boolean };
type Analysis = { product_id: number; variation_id: number; title: string; family_key: string | null; offer_kind: string; category: StoreCategory | null; stage: string;
  prefilter_score: number | null; score: number | null; economics: Record<string, unknown>; research: Record<string, unknown> | null; decision: PriceDecision | null;
  content: Record<string, unknown> | null; flags: string[]; reasons: string[]; cost_microusd: number };

const OFFER_COLS = "provider,product_id,variation_id,parent_id,product_type,status,sku,title,currency,price_minor,regular_price_minor,sale_price_minor,stock_status,stock_quantity,categories,attributes,images,videos,meta,description,short_description,raw";
const key = (a: { product_id: number; variation_id: number }) => `${a.product_id}:${a.variation_id}`;

// ---------------- WooCommerce ----------------
export async function wooGet(creds: WooCreds, path: string, f: typeof fetch = fetch) {
  const origin = new URL(creds.origin);
  if (origin.protocol !== "https:") throw Error("woo_origin_must_be_https");
  const url = new URL("/wp-json/wc/v3/" + path, origin);
  const res = await f(url, { headers: { authorization: "Basic " + btoa(creds.key + ":" + creds.secret), accept: "application/json" }, redirect: "follow", signal: AbortSignal.timeout(30_000) });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw Error(`woo_${res.status}: ${JSON.stringify(body)?.slice(0, 200)}`);
  return { body, totalPages: Number(res.headers.get("x-wp-totalpages") ?? "0") || null, total: Number(res.headers.get("x-wp-total") ?? "0") || null };
}

// ---------------- helpers ----------------
type Source = "taager_api" | "taager_woo";
const runSource = (run: Run): Source => ((run.summary as { source?: Source }).source === "taager_api" ? "taager_api" : "taager_woo");

/** Every offer of a build, or only those of `ids`. The raw payload is read for WooCommerce products only (the audit counts their
 *  linked products); Taager rows never held those fields, and one Saudi build moved about 17 MB more with it (22 Dec 2026). */
async function loadOffers(db: Db, store: string, runId: string, source: Source, ids?: Iterable<number>): Promise<OfferRow[]> {
  const out: OfferRow[] = [];
  const cols = source === "taager_woo" ? OFFER_COLS : OFFER_COLS.replace(",raw", "");
  const some = ids ? `&product_id=in.(${[...ids].join(",")})` : "";
  for (let offset = 0; offset < 100_000; offset += 1000) {
    const page = await db.select<OfferRow>("supplier_offers", `select=${cols}&store_code=eq.${store}&last_run_id=eq.${runId}${some}&order=product_id,variation_id&limit=1000&offset=${offset}`);
    out.push(...page.map((o) => ({ ...o, raw: o.raw ?? {}, store_code: store, provider: o.provider ?? "taager_woo", revision: "" })));
    if (page.length < 1000) break;
  }
  return out;
}
async function loadOffersByKeys(db: Db, store: string, keys: { product_id: number; variation_id: number }[], provider: Source = "taager_woo") {
  if (!keys.length) return new Map<string, OfferRow>();
  // Without the raw supplier payload (about 20 kB a product): pricing 250 researched products with it would not fit an
  // edge function's CPU budget at a 100-product build. Nothing after the audit reads it. In pages of 150 ids.
  const ids = [...new Set(keys.map((k) => k.product_id))];
  const out = new Map<string, OfferRow>();
  for (let i = 0; i < ids.length; i += 150) {
    const rows = await db.select<OfferRow>("supplier_offers", `select=${OFFER_COLS.replace(",raw", "")}&store_code=eq.${store}&provider=eq.${provider}&product_id=in.(${ids.slice(i, i + 150).join(",")})&limit=2000`);
    for (const r of rows) out.set(key(r), { ...r, raw: {} } as OfferRow);
  }
  return out;
}
async function spentToday(db: Db, store: string) { return Number(await db.rpc<number>("brain_spent_today", { p_store: store })) || 0; }

async function recordCost(db: Db, run: Run, step: "field_mapping" | "research" | "content" | "pictures" | "other", item: string | null, m: Metered) {
  await db.insert("brain_cost_ledger", { run_id: run.id, store_code: run.store_code, step, item_ref: item, model: m.model, ...(m.batch ? { batch: true } : {}),
    input_tokens: m.input_tokens, output_tokens: m.output_tokens, cache_read_tokens: m.cache_read_tokens, cache_write_tokens: m.cache_write_tokens,
    web_searches: m.web_searches, cost_microusd: m.cost_microusd });
}

async function pool<T>(items: T[], n: number, fn: (x: T) => Promise<void>) {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.min(n, queue.length) }, async () => { while (queue.length) await fn(queue.shift()!); }));
}

// ---------------- stages ----------------
// Preferred source: the owner's Taager merchant sync (exact cost / minimum / maximum, tiers, bundles).
async function stageIngestTaager(d: Deps, run: Run, m: MarketFacts, deadline: number) {
  const c = run.cursor as { offset?: number; ingested?: number; after?: string };
  c.ingested ??= 0;
  // Keyset pages of 100 by SKU (the primary key): each read is a few milliseconds and never re-reads earlier rows, unlike an
  // OFFSET that grows with the catalogue. At most 6 pages (600 products) per request, then the cursor is saved.
  for (let pages = 0; pages < 6 && Date.now() < deadline; pages++) {
    const after = c.after ? `&sku=gt.${encodeURIComponent(c.after)}` : "";
    const page = await d.db.select<TaagerCatalogRow>("taager_catalog", `select=market,sku,product_id,variant_id,item_type,name,listing,detail,alternatives,synced_at,price_changed_at&market=eq.${run.store_code}${after}&order=sku.asc&limit=100`);
    if (page.length) {
      const now = Date.now();
      const rows = page.map((r) => normalizeTaager(run.store_code, m, r, now));
      // A set's pieces arrive as SKUs only: add each piece's own Taager name so the writer knows what she receives.
      const pieceSkus = [...new Set(rows.flatMap((r) => (Array.isArray(r.meta.taager_bundle_items) ? r.meta.taager_bundle_items as { sku?: string }[] : []).map((b) => b.sku).filter((x): x is string => !!x)))];
      if (pieceSkus.length) {
        // …and the piece's own description: from its name alone the writer once turned Taager's "Magic Flying Ball"
        // (a light-up ball that flies back to the hand) into «كرة طائرة», a volleyball (2 Dec 2026).
        const pieces = await d.db.select<{ sku: string; name: string; listing: unknown; detail: unknown }>("taager_catalog", `select=sku,name,listing,detail&market=eq.${run.store_code}&sku=in.(${pieceSkus.map((x) => encodeURIComponent(x)).join(",")})&limit=500`);
        const bySku = new Map(pieces.map((x) => [x.sku, { name: x.name, about: pieceAbout(x) }]));
        for (const r of rows) if (Array.isArray(r.meta.taager_bundle_items)) r.meta.taager_bundle_items = (r.meta.taager_bundle_items as { sku: string }[]).map((b) => ({ ...b, name: bySku.get(b.sku)?.name ?? null, about: bySku.get(b.sku)?.about ?? null }));
      }
      await d.db.upsert("supplier_offers", rows.map((r) => ({ ...r, last_run_id: run.id, last_seen_at: new Date().toISOString() })), "store_code,provider,product_id,variation_id");
      c.ingested += rows.length;
      c.after = page[page.length - 1].sku;
    }
    if (page.length < 100) { run.stage = "audit"; break; }
  }
  run.progress.ingested = c.ingested;
  run.progress.woo_total_products = null;
  run.progress.taager_catalog_products = c.ingested;
  run.cursor = c;
}

async function stageIngest(d: Deps, run: Run, m: MarketFacts, deadline: number) {
  if (!(run.summary as { source?: string }).source) {
    const any = await d.db.select<{ sku: string }>("taager_catalog", `select=sku&market=eq.${run.store_code}&limit=1`);
    run.summary.source = any.length ? "taager_api" : "taager_woo";
  }
  if (runSource(run) === "taager_api") return stageIngestTaager(d, run, m, deadline);
  if (!d.woo) throw Error("missing_woo_credentials");
  const f = d.fetchImpl ?? fetch;
  const c = run.cursor as { page?: number; totalPages?: number | null; pendingVariable?: number[]; ingested?: number };
  c.page ??= 1; c.pendingVariable ??= []; c.ingested ??= 0;
  while (Date.now() < deadline) {
    if (c.pendingVariable.length) {
      const pid = c.pendingVariable[0];
      const parent = (await d.db.select<{ raw: Record<string, unknown> }>("supplier_offers", `select=raw&store_code=eq.${run.store_code}&product_id=eq.${pid}&variation_id=eq.0`))[0]?.raw;
      for (let vp = 1; vp <= 20; vp++) {
        const { body, totalPages } = await wooGet(d.woo, `products/${pid}/variations?per_page=100&page=${vp}`, f);
        const rows = await Promise.all((Array.isArray(body) ? body : []).map((v) => normalizeWoo(run.store_code, m, v, parent ?? { id: pid })));
        if (rows.length) await d.db.upsert("supplier_offers", rows.map((r) => ({ ...r, last_run_id: run.id, last_seen_at: new Date().toISOString() })), "store_code,provider,product_id,variation_id");
        c.ingested += rows.length;
        if (!totalPages || vp >= totalPages) break;
      }
      c.pendingVariable.shift();
      continue;
    }
    if (c.totalPages && c.page > c.totalPages) { run.stage = "audit"; break; }
    const { body, totalPages, total } = await wooGet(d.woo, `products?per_page=100&page=${c.page}&orderby=id&order=asc`, f);
    const list = Array.isArray(body) ? body : [];
    if (!list.length) { run.stage = "audit"; break; }
    c.totalPages = totalPages ?? c.totalPages ?? null;
    run.progress.woo_total_products = total ?? run.progress.woo_total_products ?? null;
    const rows = await Promise.all(list.map((p) => normalizeWoo(run.store_code, m, p)));
    await d.db.upsert("supplier_offers", rows.map((r) => ({ ...r, last_run_id: run.id, last_seen_at: new Date().toISOString() })), "store_code,provider,product_id,variation_id");
    c.pendingVariable.push(...rows.filter((r) => r.product_type === "variable").map((r) => r.product_id));
    c.ingested += rows.length;
    c.page++;
    if (!totalPages && list.length < 100) c.totalPages = c.page - 1;
  }
  run.progress.ingested = c.ingested;
  run.progress.pages_read = (c.page ?? 1) - 1;
  run.cursor = c;
}

async function stageAudit(d: Deps, run: Run, m: MarketFacts, settings: Settings) {
  // A build for chosen products is audited on those products alone; the whole catalogue is read only when none is there.
  const only = runSource(run) === "taager_api" ? buildProducts(run.summary) : null;
  let offers = only ? await loadOffers(d.db, run.store_code, run.id, "taager_api", only) : [];
  if (!offers.length) offers = await loadOffers(d.db, run.store_code, run.id, runSource(run));
  if (!offers.length) throw Error("no_products_ingested");
  const report = capabilityReport(offers, m);
  const fromTaager = runSource(run) === "taager_api";
  let mapping: FieldMapping = fromTaager ? TAAGER_MAPPING : settings.field_mapping?.confidence === "owner" ? settings.field_mapping : report.field_mapping;
  if (!fromTaager && mapping.confidence !== "owner" && d.anthropicKey) {
    const est = estimateMax(settings.research_model, 6000, 600, 0);
    if ((await spentToday(d.db, run.store_code)) + est <= settings.daily_budget_microusd) {
      try {
        const prompt = mappingPrompt(report.meta_keys, offers.filter((o) => Object.keys(o.meta).length).slice(0, 3));
        const res = await callClaude({ apiKey: d.anthropicKey, model: settings.research_model, maxTokens: 2000, fetchImpl: d.fetchImpl, ...prompt });
        await recordCost(d.db, run, "field_mapping", null, res.metered);
        const ai = parseMapping(extractJson(res.text), new Set(Object.keys(report.key_stats)));
        if (ai && (ai.ai_confidence ?? 0) >= 0.6) {
          const numericOk = (k: string | null | undefined) => !k || (report.key_stats[k]?.numericShare ?? 0) >= 0.8;
          const merged: FieldMapping = { ...mapping, confidence: "ai", notes: [...(mapping.notes ?? []), "AI: " + (ai.explanation ?? "")] };
          for (const f of ["cost_key", "floor_key", "suggested_key", "profit_key", "quantity_key"] as const) if (ai[f] && numericOk(ai[f])) merged[f] = ai[f];
          for (const f of ["components_key", "taager_sku_key"] as const) if (ai[f]) merged[f] = ai[f];
          merged.cost_source = merged.cost_key ? "meta" : null;
          merged.floor_source = merged.floor_key ? "meta" : ai.woo_price_is === "floor" && (ai.ai_confidence ?? 0) >= 0.75 ? "woo_regular_price" : null;
          if (merged.floor_source === "woo_regular_price") merged.notes!.push("Taager minimum taken from WooCommerce regular price (AI-inferred; owner should confirm).");
          mapping = merged;
        }
      } catch (e) { mapping = { ...mapping, notes: [...(mapping.notes ?? []), "AI mapping failed: " + String(e).slice(0, 120)] }; }
    }
  }
  const { key_stats: _ks, ...publicReport } = report;
  await d.db.upsert("supplier_capability_reports", { run_id: run.id, store_code: run.store_code, report: { ...publicReport, field_mapping: mapping } }, "run_id");
  if (!fromTaager && settings.field_mapping?.confidence !== "owner") await d.db.patch("brain_settings", `store_code=eq.${run.store_code}`, { field_mapping: mapping, updated_at: new Date().toISOString() });
  run.summary.capability = { offers: report.totals.offers, products: report.totals.products, variations: report.totals.variations, offers_with_video: report.media.offers_with_video, offer_kinds: report.offer_kinds, mapping };
  run.stage = "prefilter";
}

// The prefilter runs in two phases so that no single request exceeds the edge function's ~2 s CPU budget on a full catalogue
// (4,161 Saudi products failed at 2,003 ms on 29 Nov): "scan" scores batches of offers and saves them; "rank" then picks the
// shortlist from the saved candidates only (light rows, no product payloads).
const PREFILTER_BATCH = 700;
/** Names compared for "the same product": case, spacing, Arabic letter forms and a trailing size in brackets ignored
 *  (the supplier's listing title often drops the size Taager's name carries). */
export const sameName = (t: string) => t.replace(/\s*\([^()]*\)\s*$/, "").normalize("NFKC").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").toLowerCase().replace(/\s+/g, " ").trim();
const PREFILTER_COLS = OFFER_COLS.replace(",raw", "");
async function stagePrefilter(d: Deps, run: Run, m: MarketFacts, settings: Settings) {
  const mapping = (run.summary.capability as { mapping?: FieldMapping } | undefined)?.mapping ?? settings.field_mapping;
  const c = run.cursor as { pf?: { phase: "scan" | "rank"; offset: number; rates: number[] } };
  c.pf ??= { phase: "scan", offset: 0, rates: [] };
  const now = (d.now ?? Date.now)();
  if (c.pf.phase === "scan") {
    const page = await d.db.select<OfferRow>("supplier_offers", `select=${PREFILTER_COLS}&store_code=eq.${run.store_code}&last_run_id=eq.${run.id}&order=product_id,variation_id&limit=${PREFILTER_BATCH}&offset=${c.pf.offset}`);
    const offers = page.map((o) => ({ ...o, raw: {}, store_code: run.store_code, provider: o.provider ?? "taager_woo", revision: "" })) as OfferRow[];
    if (!offers.length && c.pf.offset === 0) throw Error("no_products_ingested");
    const skus = offers.map((o) => o.sku).filter((x): x is string => !!x);
    const rows = prefilterScan(offers, mapping, m, { stockHistory: await loadStockHistory(d, run.store_code, skus), taagerRanks: await loadTaagerRanks(d, run.store_code), now });
    for (let i = 0; i < rows.length; i += 350) {
      await d.db.upsert("brain_product_analysis", rows.slice(i, i + 350).map((r) => ({ run_id: run.id, store_code: run.store_code, ...r, updated_at: new Date().toISOString() })), "run_id,product_id,variation_id");
    }
    for (const o of offers) { const r = o.meta["taager_success_rate_bps"]; if (typeof r === "number" && r > 0 && r <= 10000) c.pf.rates.push(r); }
    c.pf.offset += page.length;
    run.progress.prefiltered = c.pf.offset;
    if (page.length < PREFILTER_BATCH) c.pf.phase = "rank";
    run.cursor = c;
    return; // one batch per request
  }
  // rank: every analysed row of this run, without product payloads.
  const all: PrefilterRow[] = [];
  for (let offset = 0; offset < 100_000; offset += 1000) {
    const page = await d.db.select<PrefilterRow>("brain_product_analysis", `select=product_id,variation_id,title,family_key,offer_kind,category,stage,prefilter_score,economics,reasons,flags&run_id=eq.${run.id}&order=product_id,variation_id&limit=1000&offset=${offset}`);
    all.push(...page);
    if (page.length < 1000) break;
  }
  const before = new Map(all.map((r) => [`${r.product_id}:${r.variation_id}`, r.stage]));
  // A build for chosen products only (the day's approved additions): everything else leaves BEFORE the shortlist is cut.
  // Until session 6 the cut came first, so the chosen products (rarely the catalogue's top-ranked) were cut with the
  // rest and the build ended with nothing: the owner's approved additions of 30 Nov never reached research.
  const only = buildProducts(run.summary);
  if (only) for (const r of all) if (r.stage === "shortlisted" && !only.has(r.product_id)) { r.stage = "excluded"; r.reasons.push("not_in_this_batch"); }
  // A product already on this store (any state) is never researched again by a build: rewrites and price changes have
  // their own paths. Builds of 28 Nov-3 Dec spent research on products the store already had.
  const listed = new Set((await d.db.select<{ taager_product_id: number; taager_variant_id: number }>("brain_listings", `select=taager_product_id,taager_variant_id&store_code=eq.${run.store_code}&limit=10000`))
    .map((l) => `${l.taager_product_id}:${l.taager_variant_id}`));
  for (const r of all) if (r.stage === "shortlisted" && listed.has(`${r.product_id}:${r.variation_id}`)) { r.stage = "excluded"; r.reasons.push("already_on_store"); }
  // The same product under another Taager SKU (same Taager name): one card per product (5 Dec 2026: two "transparent
  // 5-tier storage cabinets" at 239 and 259).
  const onStoreSkus = (await d.db.select<{ sku: string }>("brain_listings", `select=sku&store_code=eq.${run.store_code}&limit=10000`)).map((l) => l.sku).filter(Boolean);
  const names = new Set<string>();
  for (let i = 0; i < onStoreSkus.length; i += 150) {
    const skus = onStoreSkus.slice(i, i + 150).map((s) => `"${s.replace(/"/g, "")}"`).join(",");
    for (const t of await d.db.select<{ name: string | null }>("taager_catalog", `select=name&market=eq.${run.store_code}&sku=in.(${skus})&limit=200`)) if (t.name) names.add(sameName(t.name));
    for (const o of await d.db.select<{ title: string | null }>("supplier_offers", `select=title&store_code=eq.${run.store_code}&sku=in.(${skus})&limit=400`)) if (o.title) names.add(sameName(o.title));
  }
  for (const r of all) if (r.stage === "shortlisted" && r.title && names.has(sameName(r.title))) { r.stage = "excluded"; r.reasons.push("same_product_on_store"); }
  // Two SKUs with the same Taager name in one build: only the best-ranked one goes on (10 Dec 2026: three such pairs reached
  // the Saudi store).
  const inBuild = new Set<string>();
  for (const r of all.filter((x) => x.stage === "shortlisted" && x.title).sort((a, b) => Number(b.prefilter_score ?? 0) - Number(a.prefilter_score ?? 0))) {
    const k = sameName(r.title);
    if (inBuild.has(k)) { r.stage = "excluded"; r.reasons.push("same_product_in_build"); } else inBuild.add(k);
  }
  const rows = prefilterRank(all, settings.shortlist_size);
  // Whole rows: an upsert is an INSERT … ON CONFLICT, so the required columns must be present even for an update.
  const changed = rows.filter((r) => before.get(`${r.product_id}:${r.variation_id}`) !== r.stage);
  for (let i = 0; i < changed.length; i += 500) {
    await d.db.upsert("brain_product_analysis", changed.slice(i, i + 500).map((r) => ({ run_id: run.id, store_code: run.store_code, ...r, updated_at: new Date().toISOString() })), "run_id,product_id,variation_id");
  }
  const by = (s: string) => rows.filter((r) => r.stage === s).length;
  const rates = [...c.pf.rates].sort((a, b) => a - b), mid = rates.length >> 1;
  run.summary.prefilter = { evaluated: rows.length, shortlisted: by("shortlisted"), excluded: by("excluded"), killed: by("killed"),
    taager_success_median_bps: rates.length < 20 ? null : rates.length % 2 ? rates[mid] : Math.round((rates[mid - 1] + rates[mid]) / 2),
    top_exclusion_reasons: Object.entries(rows.flatMap((r) => r.stage === "excluded" ? r.reasons.filter((x) => !x.startsWith("spread")) : []).reduce((a, x) => ((a[x] = (a[x] ?? 0) + 1), a), {} as Record<string, number>)).sort((a, b) => b[1] - a[1]).slice(0, 8) };
  delete c.pf;
  run.cursor = c;
  run.stage = by("shortlisted") ? "research" : "review";
  if (!by("shortlisted")) run.status = "awaiting_review";
}

/**
 * Stock readings of the last 14 days for the given SKUs (written by every Taager import). Missing table or rows = no signal.
 * Only the batch's own SKUs are read: reading the whole market's history for every batch grew with every sync.
 */
async function loadStockHistory(d: Deps, store: string, skus: string[]): Promise<Map<string, StockPoint[]>> {
  const out = new Map<string, StockPoint[]>();
  try {
    const since = new Date((d.now ?? Date.now)() - 14 * 86_400_000).toISOString();
    for (let i = 0; i < skus.length; i += 120) {
      const part = skus.slice(i, i + 120).map((x) => `"${x.replace(/"/g, "")}"`).join(",");
      const rows = await d.db.select<{ sku: string; observed_at: string; stock_low: number }>("taager_stock_history", `select=sku,observed_at,stock_low&market=eq.${store}&sku=in.(${encodeURIComponent(part)})&observed_at=gte.${since}&order=sku.asc,observed_at.asc&limit=5000`);
      for (const r of rows) out.set(r.sku, [...(out.get(r.sku) ?? []), { at: r.observed_at, low: r.stock_low }]);
    }
  } catch { /* demand signals are optional */ }
  return out;
}
/** Taager's best-seller and featured lists for the market (sync v6). Missing table or rows = no signal. */
async function loadTaagerRanks(d: Deps, store: string): Promise<Map<string, TaagerRank>> {
  const out = new Map<string, TaagerRank>();
  try {
    for (const r of await d.db.select<{ sku: string; section: string; rank: number }>("taager_sections", `select=sku,section,rank&market=eq.${store}&limit=2000`)) {
      const cur = out.get(r.sku) ?? { best_seller_rank: null, featured: false };
      if (r.section === "best_seller") cur.best_seller_rank = r.rank; else if (r.section === "featured") cur.featured = true;
      out.set(r.sku, cur);
    }
  } catch { /* demand signals are optional */ }
  return out;
}
/** The owner's per-market switch: true only after G1 proved Taager applies its quantity / add-on prices to our orders. */
async function discountsProven(d: Deps, store: string): Promise<boolean> {
  try { return (await d.db.select<{ taager_discounts_proven: boolean }>("store_commerce_facts", `select=taager_discounts_proven&store_code=eq.${store}&limit=1`))[0]?.taager_discounts_proven === true; }
  catch { return false; }
}

/** What this build has already sent to the AI and not yet been billed for (batches in flight). */
const reservedOf = (run: Run) => Math.max(0, Number((run.summary as { reserved_microusd?: number }).reserved_microusd ?? 0) || 0);
/**
 * Micro-dollars that may still be committed right now: what is left of the market's daily cap and of the one monthly
 * budget for all five stores (brain + assistant + every running build's reservation). The monthly budget is hard.
 */
export async function budgetRoom(d: Deps, run: Run, settings: Settings): Promise<{ room: number; limit: "day" | "month" }> {
  // Session mode: the AI work is answered on the owner's Max plan, nothing is billed.
  if (isSessionRun(run)) return { room: Number.MAX_SAFE_INTEGER, limit: "day" };
  const day = settings.daily_budget_microusd - (await spentToday(d.db, run.store_code)) - reservedOf(run);
  let month = Infinity;
  try {
    const b = await d.db.rpc<{ remaining_microusd?: number } | null>("brain_budget_state_core", {});
    if (b && typeof b.remaining_microusd === "number") month = b.remaining_microusd;
  } catch { /* a database without the monthly budget yet: the daily cap still holds */ }
  return month < day ? { room: month, limit: "month" } : { room: day, limit: "day" };
}
async function budgetOk(d: Deps, run: Run, settings: Settings, estimate: number) {
  const b = await budgetRoom(d, run, settings);
  if (b.room >= estimate) { delete run.summary.budget_stop; return true; }
  run.summary.budget_stop = b.limit;
  return false;
}

/** Shop prices are reused for this long before a product is researched (and paid for) again, unless Taager's price moved since. */
export const RESEARCH_MAX_AGE_DAYS = 30;

/** Fresh cached research per SKU: at most 30 days old and not older than Taager's last price change for that product. */
async function freshResearch(d: Deps, store: string, offers: OfferRow[], now: number): Promise<Map<string, Record<string, unknown>>> {
  const fresh = new Map<string, Record<string, unknown>>();
  const bySku = new Map(offers.filter((o) => o.sku).map((o) => [o.sku as string, o]));
  if (!bySku.size) return fresh;
  try {
    const since = new Date(now - RESEARCH_MAX_AGE_DAYS * 86_400_000).toISOString();
    const skus = [...bySku.keys()];
    for (let i = 0; i < skus.length; i += 80) {
      const part = skus.slice(i, i + 80);
      const rows = await d.db.select<{ sku: string; research: Record<string, unknown>; researched_at?: string }>("market_research_cache",
        `select=sku,research,researched_at&store_code=eq.${store}&sku=in.(${part.map((x) => `"${x.replace(/"/g, "")}"`).join(",")})&researched_at=gte.${since}&limit=${part.length}`);
      for (const r of rows) {
        const moved = bySku.get(r.sku)?.meta?.["taager_price_changed_at"];
        if (typeof moved === "string" && r.researched_at && Date.parse(moved) > Date.parse(r.researched_at)) continue; // Taager's price moved: look again
        fresh.set(r.sku, r.research);
      }
    }
  } catch { /* no cache table yet: research everything */ }
  return fresh;
}

/** Turn one research answer into the saved research, the price evidence and the 30-day cache. */
async function finishResearch(d: Deps, run: Run, m: MarketFacts, a: Analysis, o: OfferRow, res: CallResult, now: number): Promise<Record<string, unknown>> {
  const cost = res.metered.cost_microusd;
  const at = new Date(now).toISOString();
  const parsed = parseResearch(extractJson(res.text), m, res.searchedUrls, at);
  const research = { ...parsed, searches: res.metered.web_searches, cost_microusd: cost, researched_at: at };
  if (o.sku) {
    try {
      const ref = marketReference(parsed.listings);
      const ev = evidenceRows(run.store_code, o.sku, parsed, at);
      if (ev.length) await d.db.upsert("market_price_evidence", ev, "store_code,sku,url");
      await d.db.upsert("market_research_cache", [{ store_code: run.store_code, sku: o.sku, research, researched_at: at, cost_microusd: cost, web_searches: res.metered.web_searches,
        basis: ref.basis, shops: ref.count, shops_ignored: ref.ignored, median_minor: ref.median_minor, cheapest_minor: ref.cheapest_minor, cheapest_retailer: ref.cheapest_retailer }], "store_code,sku");
    } catch { /* the cache is a saving, never a blocker */ }
  }
  return research;
}

async function stageResearch(d: Deps, run: Run, m: MarketFacts, settings: Settings, deadline: number) {
  if (!d.anthropicKey) throw Error("missing_anthropic_key");
  const conc = d.concurrency ?? 4;
  const now = (d.now ?? Date.now)();
  while (Date.now() < deadline - 60_000) {
    const batch = await d.db.select<Analysis>("brain_product_analysis", `select=*&run_id=eq.${run.id}&stage=eq.shortlisted&order=prefilter_score.desc&limit=${conc}`);
    if (!batch.length) { run.stage = "decide"; return; }
    const offers = await loadOffersByKeys(d.db, run.store_code, batch, runSource(run));
    // Dated cache first: a product researched within 30 days costs nothing again (idempotent re-runs, cheap daily loop).
    const fresh = await freshResearch(d, run.store_code, [...offers.values()], now);
    const paid = batch.filter((a) => { const sku = offers.get(key(a))?.sku; return !(sku && fresh.has(sku)); });
    const est = estimateMax(settings.research_model, 3400, 2200, settings.max_searches_per_product) * paid.length;
    if (paid.length && !(await budgetOk(d, run, settings, est))) { run.status = "paused_budget"; return; }
    await pool(batch, conc, async (a) => {
      const o = offers.get(key(a));
      let research: Record<string, unknown>, cost = 0;
      const cached = o?.sku ? fresh.get(o.sku) : undefined;
      try {
        if (!o) throw Error("offer_missing");
        if (cached) research = { ...cached, from_cache: true, cost_microusd: 0 };
        else {
          const res = await callClaude({ apiKey: d.anthropicKey!, model: settings.research_model, maxTokens: 8000, cacheSystem: "5m",
            webSearch: { maxUses: settings.max_searches_per_product, country: m.country }, fetchImpl: d.fetchImpl, ...researchPrompt(o, m) });
          await recordCost(d.db, run, "research", key(a), res.metered);
          cost = res.metered.cost_microusd;
          research = await finishResearch(d, run, m, a, o, res, now);
        }
      } catch (e) { research = { error: String(e).slice(0, 300), listings: [], demand_signals: [] }; }
      await d.db.patch("brain_product_analysis", `run_id=eq.${run.id}&product_id=eq.${a.product_id}&variation_id=eq.${a.variation_id}`,
        { research, stage: "researched", cost_microusd: Number(a.cost_microusd ?? 0) + cost, updated_at: new Date().toISOString() });
    });
    run.progress.researched = Number(run.progress.researched ?? 0) + batch.length;
    run.progress.research_from_cache = Number(run.progress.research_from_cache ?? 0) + (batch.length - paid.length);
  }
}

/** Taager's measured confirmation×delivery rate is blended 50/50 with the planning rate (sample sizes are not published). */
/**
 * Market planning rate from Taager's own figures: the median of confirmed × delivered across products that have
 * data in this catalogue read. Needs at least 20 such products; otherwise null (use the owner setting or market default).
 * Confirmed × delivered is the cautious reading (delivered orders out of placed orders); G1 test orders confirm it.
 */
export function taagerMarketSuccessBps(offers: OfferRow[]): number | null {
  const rates = offers.map((o) => o.meta["taager_success_rate_bps"]).filter((r): r is number => typeof r === "number" && r > 0 && r <= 10000).sort((a, b) => a - b);
  if (rates.length < 20) return null;
  const mid = rates.length >> 1;
  return rates.length % 2 ? rates[mid] : Math.round((rates[mid - 1] + rates[mid]) / 2);
}

/** Owner setting first, then Taager's market median from this run's catalogue, then the market default. */
export function planningBaseBps(settings: { delivery_rate_bps?: number | null }, summary: Record<string, unknown>, m: MarketFacts): number {
  if (typeof settings.delivery_rate_bps === "number") return settings.delivery_rate_bps;
  const fromTaager = (summary.prefilter as { taager_success_median_bps?: unknown } | undefined)?.taager_success_median_bps;
  return typeof fromTaager === "number" && fromTaager > 0 ? fromTaager : m.defaultDeliveryRateBps;
}

/** A product's own Taager figure is blended half-and-half with the market base (Taager gives no order counts). */
export function plannedSuccessBps(o: OfferRow | undefined, base: number): number {
  const measured = o?.meta["taager_success_rate_bps"];
  if (typeof measured !== "number" || measured <= 0 || measured > 10000) return base;
  return Math.round((measured + base) / 2);
}

async function stageDecide(d: Deps, run: Run, m: MarketFacts, settings: Settings) {
  // Everything researched so far in this build, earlier waves included, so a later wave is judged against the same field.
  const rows = (await d.db.select<Analysis>("brain_product_analysis", `select=*&run_id=eq.${run.id}&stage=in.(researched,selected,not_selected)&limit=1000`))
    .map((a) => ({ ...a, reasons: (a.reasons ?? []).filter((x) => !/^(blocked:|not_selected:)/.test(x) && !((a.decision as PriceDecision | null)?.notes ?? []).includes(x)) }));
  const offers = await loadOffersByKeys(d.db, run.store_code, rows, runSource(run));
  const proven = await discountsProven(d, run.store_code);
  const now = (d.now ?? Date.now)();
  const scored = rows.map((a) => {
    const research = (a.research ?? {}) as { listings?: { retailer: string; url: string; price_minor: number; match: "exact" | "similar"; confidence: number; delivery_minor?: number | null; credible?: boolean }[]; demand_signals?: unknown[]; risks?: string[] };
    const listings = (research.listings ?? []).filter((l) => !isTaagerSeller(l));
    const decision = decidePrice({ inputs: a.economics as { cost_minor: number | null; floor_minor: number | null; suggested_minor: number | null; max_minor?: number | null }, competitors: listings, m,
      deliveryRateBps: plannedSuccessBps(offers.get(key(a)), planningBaseBps(settings, run.summary, m)) });
    // Taager's own quantity prices and sale: both figures on every offer; full cost rules until the market is proven.
    if (decision.state === "priced" && decision.price_minor) {
      const econ = a.economics as { cost_minor: number; floor_minor: number | null };
      const facts = taagerFacts(offers.get(key(a))?.meta);
      const dual = quantityOffersDual(decision.price_minor, { cost_minor: econ.cost_minor, floor_minor: econ.floor_minor }, facts, m, proven);
      if (dearerTier(econ.cost_minor, facts.tiers)) decision.quantity_offers = []; // single pieces only (owner, 23 Dec 2026)
      else if (dual.length) decision.quantity_offers = dual;
      const sale = salePlan({ price_minor: decision.price_minor, inputs: { cost_minor: econ.cost_minor, floor_minor: econ.floor_minor }, sale: facts.sale, positioning: decision.positioning, m, now, proven });
      if (sale) { (decision as PriceDecision & { taager_sale?: unknown }).taager_sale = sale; decision.notes.push("Taager sale running: " + sale.reason); }
    }
    const retailers = new Set(listings.filter((l) => l.confidence >= 0.5).map((l) => l.retailer)).size;
    const demand = (a.economics as { demand?: { factor?: number } }).demand?.factor;
    const score = finalScore(decision, { retailers_found: retailers, exact_matches: listings.filter((l) => l.match === "exact").length, demand_signals: (research.demand_signals ?? []).length, risks: research.risks ?? [] }, offers.get(key(a))?.images.length ?? 0, typeof demand === "number" ? demand : 1);
    return { a, decision, score };
  });
  // Money rules for what may be selected (owner review, 29 Nov): never below Taager's minimum or above its maximum until G1
  // proves Taager accepts it; never a price that blocks sales; never the same product twice under two Taager ids.
  const why = new Map<string, string>();
  for (const x of scored) {
    const dd = x.decision as PriceDecision & { taager_position?: string; price_blocks_sales?: boolean };
    if (dd.state !== "priced") continue;
    if (dd.taager_position === "below_minimum") why.set(key(x.a), "not_selected:market_below_taager_minimum");
    else if (dd.taager_position === "above_maximum") why.set(key(x.a), "not_selected:above_taager_maximum");
    else if (dd.price_blocks_sales) why.set(key(x.a), "not_selected:price_blocks_sales");
  }
  const keptForDup: { k: string; cost: unknown; floor: unknown; cat: unknown; title: string }[] = [];
  for (const x of [...scored].sort((p, q) => q.score - p.score)) {
    if (x.decision.state !== "priced" || why.has(key(x.a))) continue;
    const e = x.a.economics as { cost_minor?: unknown; floor_minor?: unknown };
    const twin = keptForDup.find((k) => k.cost === e.cost_minor && k.floor === e.floor_minor && k.cat === x.a.category && titleOverlap(k.title, x.a.title) >= 0.4);
    if (twin) why.set(key(x.a), "not_selected:same_product_as:" + twin.k);
    else keptForDup.push({ k: key(x.a), cost: e.cost_minor, floor: e.floor_minor, cat: x.a.category, title: x.a.title });
  }
  const chosen = selectFinal(scored.map((x) => ({ product_id: x.a.product_id, variation_id: x.a.variation_id, family_key: x.a.family_key ?? key(x.a), category: x.a.category, score: x.score, blocked: x.decision.state !== "priced" || why.has(key(x.a)) })), settings.selection_size,
    { sectionCap: !buildProducts(run.summary) });
  const chosenKeys = new Set(chosen.map(key));
  const updates = scored.map((x) => ({ run_id: run.id, store_code: run.store_code, product_id: x.a.product_id, variation_id: x.a.variation_id, title: x.a.title, offer_kind: x.a.offer_kind,
    stage: chosenKeys.has(key(x.a)) ? "selected" : "not_selected", score: x.score, decision: x.decision,
    reasons: [...x.a.reasons, ...(x.decision.state === "blocked" ? ["blocked:" + x.decision.blocked_reason] : []), ...(why.has(key(x.a)) ? [why.get(key(x.a))!] : []), ...(x.decision.notes ?? [])], updated_at: new Date().toISOString() }));
  for (let i = 0; i < updates.length; i += 500) await d.db.upsert("brain_product_analysis", updates.slice(i, i + 500), "run_id,product_id,variation_id");
  const sel = scored.filter((x) => chosenKeys.has(key(x.a)) && x.decision.state === "priced");
  const threshold = freeDeliveryThreshold(sel.map((x) => ({ price_minor: x.decision.price_minor!, profit_delivered_minor: x.decision.profit_delivered_minor! })), m);
  run.summary.decision = {
    researched: rows.length, selected: chosen.length, blocked: scored.filter((x) => x.decision.state === "blocked").length,
    needs_owner_review: sel.filter((x) => x.decision.needs_owner_review).length,
    band_exceptions: sel.filter((x) => x.decision.band_exception).length,
    delivery_included: sel.filter((x) => x.decision.delivery_included).length,
    price_blocks_sales: sel.filter((x) => x.decision.price_blocks_sales).length,
    avg_margin_pct: sel.length ? Math.round((sel.reduce((s, x) => s + (x.decision.margin_on_price_pct ?? 0), 0) / sel.length) * 10) / 10 : null,
    positioning: sel.reduce((acc, x) => ((acc[x.decision.positioning ?? "unknown"] = (acc[x.decision.positioning ?? "unknown"] ?? 0) + 1), acc), {} as Record<string, number>),
    free_delivery: threshold ? { ...threshold, threshold: minorToDecimal(threshold.threshold_minor, m.minorDigits) + " " + m.currency } : null,
    avg_expected_profit_usd: sel.length ? Math.round((sel.reduce((s, x) => s + (x.decision.expected_profit_usd ?? 0), 0) / sel.length) * 100) / 100 : null,
  };
  // Short of the build's target with candidates still unresearched: buy one more (smaller) wave of research, at most four.
  const target = buildTarget(run.summary), wave = Number((run.cursor as { wave?: number }).wave ?? 0);
  if (settings.use_batches === true && target && chosen.length < target && wave > 0 && wave < 4) {
    const left = await d.db.select<{ product_id: number }>("brain_product_analysis", `select=product_id&run_id=eq.${run.id}&stage=eq.shortlisted&limit=1`);
    if (left.length) { run.stage = "research"; return; }
  }
  // Candidates that were never needed stay out of this build (their research was not bought).
  if (settings.use_batches === true) await d.db.patch("brain_product_analysis", `run_id=eq.${run.id}&stage=eq.shortlisted`, { stage: "excluded", updated_at: new Date().toISOString() });
  run.stage = chosen.length ? "content" : "review";
  if (!chosen.length) run.status = "awaiting_review";
}

/** The latest earlier page for the same product in this store that still passes today's rules against today's facts. */
async function reusablePage(d: Deps, run: Run, a: Analysis, market: Market, sourceText: string, setPieces: SetPiece[] = []): Promise<Record<string, unknown> | null> {
  try {
    const rows = await d.db.select<{ run_id: string; content: Record<string, unknown> | null; updated_at: string }>("brain_product_analysis",
      `select=run_id,content,updated_at&store_code=eq.${run.store_code}&product_id=eq.${a.product_id}&variation_id=eq.${a.variation_id}&stage=eq.selected&order=updated_at.desc&limit=5`);
    for (const r of rows) {
      if (r.run_id === run.id || !r.content || typeof r.content.title !== "string" || r.content.error) continue;
      const again = parseContent(r.content, { market, sourceText, setPieces });
      if (again.issues.includes("needs_fix")) continue;
      return { ...r.content, issues: again.issues, reused_from_run: r.run_id };
    }
  } catch { /* nothing to reuse */ }
  return null;
}

/** Everything the page writer is given for one product, and the text its numbers and claims are checked against. */
/** The pieces of a supplier set (Taager bundleItems), for the set rule of the page checker. Empty for a single product. */
/** A set piece's own description from its Taager row (the first text found), trimmed for the writer. */
export function pieceAbout(x: { listing?: unknown; detail?: unknown }): string | null {
  const g = (v: unknown, ...path: string[]): unknown => path.reduce<unknown>((acc, k) => (acc && typeof acc === "object" ? (acc as Record<string, unknown>)[k] : undefined), v);
  for (const v of [g(x.detail, "product", "description"), g(x.detail, "description"), g(x.listing, "description"), g(x.detail, "variant", "description")])
    if (typeof v === "string" && v.trim()) return v.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 600);
  return null;
}
function setPiecesOf(o: OfferRow): SetPiece[] {
  const items = o.meta["taager_bundle_items"];
  return Array.isArray(items) ? items.flatMap((b) => (b && typeof b === "object" && typeof (b as SetPiece).sku === "string" && Number.isInteger((b as SetPiece).quantity)
    ? [{ sku: (b as SetPiece).sku, quantity: (b as SetPiece).quantity, name: typeof (b as SetPiece).name === "string" ? (b as SetPiece).name : null,
        about: typeof (b as SetPiece).about === "string" ? (b as SetPiece).about : null }] : [])) : [];
}
function contentInputs(run: Run, settings: Settings, m: MarketFacts, a: Analysis, o: OfferRow) {
  const mapping = (run.summary.capability as { mapping?: FieldMapping } | undefined)?.mapping ?? settings.field_mapping;
  const k = offerKind(o, mapping);
  const price = a.decision?.price_minor ? minorToDecimal(a.decision.price_minor, m.minorDigits) + " " + m.currency : "set by store";
  const research = a.research as { summary?: string; facts?: { kind: string; fact: string; cited?: boolean }[]; buyer_questions?: string[] } | null;
  // Only facts whose source page was really opened during research reach the writer.
  const facts = (research?.facts ?? []).filter((f) => f.cited === true).map((f) => ({ kind: f.kind, fact: f.fact }));
  const ctx = { category: a.category, piecesVerified: k.kind === "verified_multipack" ? k.pieces : null, priceText: price,
    deliveryText: `${minorToDecimal(m.shippingMinor, m.minorDigits)} ${m.currency} per order, paid on delivery`, returnsText: "the store's own returns line",
    research: research?.summary ?? "", facts, buyerQuestions: research?.buyer_questions ?? [] };
  const setPieces = setPiecesOf(o);
  // The pieces' own descriptions are source text too: the one-line "what" of each piece is checked against them.
  const pieceText = setPieces.map((p) => p.about ?? "").filter(Boolean).join(" ");
  return { ctx, facts, sourceText: contentSourceText(o, ctx) + (pieceText ? " " + pieceText : ""), setPieces };
}
/** Taager picture ids of an offer (at most 12), for the picture rule. */
const pictureIds = (o: OfferRow) => o.images.map((i) => /^https:\/\/media\.taager\.com\/([0-9a-f-]{36}\.(?:jpe?g|png|webp))$/.exec(i.src)?.[1]).filter((x): x is string => !!x).slice(0, 12);

// ---------------- batched research and page writing (half the token price; nobody waits for these) ----------------
type Pending = { id: string; keys: string[]; est: number; at: number };
type BatchCursor = { batches: Pending[]; round?: 1 | 2 };
const RESEARCH_PER_BATCH = 15, PAGES_PER_BATCH = 20, BATCH_GIVE_UP_MS = 26 * 3_600_000;
/** True while a build only waits for the AI to finish a batch: nothing to do until the next scheduled look. */
export function waitingForBatches(run: { cursor: Record<string, unknown> }): boolean {
  const c = run.cursor as { rb?: BatchCursor; cb?: BatchCursor };
  return !!(c.rb?.batches.length || c.cb?.batches.length);
}
/** The session's reason for refusing a product, from its answer line (session mode only). */
export function sessionRefusal(line: BatchLine | undefined): string | null {
  const msg = (line?.result.error as { error?: { message?: unknown } } | undefined)?.error?.message;
  return line?.result.type === "errored" && typeof msg === "string" && msg.startsWith("session: ") && msg !== "session: no answer" ? msg.slice(9, 300) : null;
}
/** Submits a batch to the API, or to the database for a Claude session (session mode). */
const makeBatch = (d: Deps, run: Run, requests: BatchRequest[], now: number) =>
  isSessionRun(run) ? sessionCreateBatch(d.db, run, requests, now) : createBatch(d.anthropicKey!, requests, d.fetchImpl);
const release = (run: Run, est: number) => { run.summary.reserved_microusd = Math.max(0, reservedOf(run) - est); };
const patchRow = (d: Deps, run: Run, a: { product_id: number; variation_id: number }, body: Record<string, unknown>) =>
  d.db.patch("brain_product_analysis", `run_id=eq.${run.id}&product_id=eq.${a.product_id}&variation_id=eq.${a.variation_id}`, { ...body, updated_at: new Date().toISOString() });
async function rowsByKeys(d: Deps, run: Run, keys: string[]): Promise<Analysis[]> {
  const ids = [...new Set(keys.map((k) => Number(k.split(":")[0])))].filter((n) => Number.isSafeInteger(n));
  if (!ids.length) return [];
  const rows = await d.db.select<Analysis>("brain_product_analysis", `select=*&run_id=eq.${run.id}&product_id=in.(${ids.join(",")})&limit=${ids.length * 20}`);
  const want = new Set(keys);
  return rows.filter((r) => want.has(key(r)));
}
/** Ended batches (or ones the AI never finished in 26 hours), at most two per call so one request stays light. */
async function endedBatches(d: Deps, cur: BatchCursor, deadline: number, now: number, model = ""): Promise<{ b: Pending; lines: BatchLine[] }[]> {
  const out: { b: Pending; lines: BatchLine[] }[] = [];
  for (const b of cur.batches) {
    if (out.length >= 2 || Date.now() > deadline - 20_000) break;
    if (isSessionBatch(b.id)) {
      if (await sessionBatchEnded(d.db, b.id)) out.push({ b, lines: await sessionBatchResults(d.db, b.id, model) });
      else if (now - b.at > SESSION_GIVE_UP_MS) out.push({ b, lines: await sessionBatchResults(d.db, b.id, model) });
      continue;
    }
    const st = await getBatch(d.anthropicKey!, b.id, d.fetchImpl);
    if (st.processing_status === "ended") out.push({ b, lines: await batchResults(d.anthropicKey!, b.id, d.fetchImpl) });
    else if (now - b.at > BATCH_GIVE_UP_MS) out.push({ b, lines: [] });
  }
  return out;
}

/** Drops shortlisted products a woman would not buy in this store, before research is paid for. Each row is screened once. */
async function screenAudience(d: Deps, run: Run, settings: Settings, rows: Analysis[]): Promise<Analysis[]> {
  const todo = rows.filter((a) => !(a.economics as { audience?: string } | null)?.audience);
  // Session mode: the session picked the products (build.product_ids) for this store's shoppers; no API call.
  if (!todo.length || !d.anthropicKey || isSessionRun(run)) return rows;
  // Budgets stay hard: no room, no screen (the word list has already run).
  if ((await budgetRoom(d, run, settings)).room < estimateMax(settings.research_model, 4000, 1500, 0) * Math.ceil(todo.length / 100)) return rows;
  const dropped = new Set<string>(), failed: string[] = [];
  for (let i = 0; i < todo.length; i += 100) {
    const chunk = todo.slice(i, i + 100);
    let drop: Map<number, string>;
    try {
      const res = await callClaude({ apiKey: d.anthropicKey, model: settings.research_model, maxTokens: 4000, fetchImpl: d.fetchImpl, ...audiencePrompt(chunk.map((a) => a.title)) });
      await recordCost(d.db, run, "other", null, res.metered);
      drop = parseAudience(extractJson(res.text), chunk.length);
    } catch (e) {
      // The word list already ran, so a failed screen never blocks the build; but it is counted and shown with the
      // build (session 8: it failed without a trace, and research was then paid for products the screen would have dropped).
      failed.push(`${chunk.length} products: ${String(e instanceof Error ? e.message : e).slice(0, 120)}`);
      continue;
    }
    await pool(chunk.map((a, j) => [a, j] as const), 6, async ([a, j]) => {
      const why = drop.get(j);
      if (why) { dropped.add(key(a)); await patchRow(d, run, a, { stage: "excluded", reasons: [...(a.reasons ?? []), "not_for_audience:ai:" + why], economics: { ...(a.economics ?? {}), audience: "drop" } }); }
      else await patchRow(d, run, a, { economics: { ...(a.economics ?? {}), audience: "ok" } });
    });
  }
  if (dropped.size) run.summary.audience_dropped = Number(run.summary.audience_dropped ?? 0) + dropped.size;
  if (failed.length) run.summary.audience_screen_failed = [...((run.summary.audience_screen_failed as string[] | undefined) ?? []), ...failed].slice(-10);
  return rows.filter((a) => !dropped.has(key(a)));
}
type PrePictures = { order: string[]; dropped: string[]; needs_owner_look: boolean; main_ok: boolean; verdicts: unknown[] };
/** The lead-photo verdict taken before research (screenPhotos), if this candidate has one. */
export const prePictures = (a: { economics?: Record<string, unknown> | null }): PrePictures | null => {
  const p = (a.economics as { pictures?: Partial<PrePictures> } | null | undefined)?.pictures;
  return p && typeof p.main_ok === "boolean" && Array.isArray(p.order) && Array.isArray(p.verdicts) ? p as PrePictures : null;
};
/**
 * The lead photo is judged BEFORE anything is paid for the product (3 Dec 2026: a fashion / organise build paid to
 * research and write 22 pages; 14 had no photo fit to lead and could not be published). One small vision call per
 * candidate on the research model (about a tenth of a cent), best candidates first, only as many as this wave needs:
 * a candidate with no photo that shows the whole product leaves the shortlist with the reason "no_lead_photo"; the
 * verdict is kept on the row and the page step reuses it instead of looking again. A call that fails never blocks a
 * candidate (it is judged with its page, as before).
 */
async function screenPhotos(d: Deps, run: Run, settings: Settings, rows: Analysis[], offers: Map<string, OfferRow>, want: number, deadline: number): Promise<{ ok: Analysis[]; more: boolean }> {
  const ok: Analysis[] = [], queue = [...rows];
  const each = estimateMax(settings.research_model, 3500, 700, 0);
  const seen = (run.summary.photo_screen ?? { checked: 0, no_lead_photo: 0, cost_microusd: 0 }) as { checked: number; no_lead_photo: number; cost_microusd: number };
  // Session mode: the photos are judged with the page (the "x" request of the page batch), never by a direct API call.
  let more = false, judge = !!d.anthropicKey && !isSessionRun(run);
  while (queue.length && ok.length < want) {
    const chunk = queue.splice(0, 6);
    const todo = judge ? chunk.filter((a) => !prePictures(a) && offers.get(key(a)) && pictureIds(offers.get(key(a))!).length >= 1) : [];
    if (todo.length) {
      if (Date.now() > deadline - 45_000) { more = true; break; }
      // Budgets stay hard: no room, no screen (the candidates are then judged with their pages, as before).
      if ((await budgetRoom(d, run, settings)).room < each * todo.length) judge = false;
      else await pool(todo, 6, async (a) => {
        const pics = pictureIds(offers.get(key(a))!);
        try {
          const res = await callClaude({ apiKey: d.anthropicKey!, model: settings.research_model, maxTokens: 2000, fetchImpl: d.fetchImpl, timeoutMs: 60_000,
            images: pics.map((id) => mediaUrl(id)), ...picturePrompt(pics, a.title) });
          await recordCost(d.db, run, "pictures", key(a), res.metered);
          seen.cost_microusd += res.metered.cost_microusd;
          const verdicts = parsePictureVerdicts(extractJson(res.text), pics);
          if (!verdicts) return;
          const pictures = { ...orderPictures(verdicts), verdicts };
          a.economics = { ...(a.economics ?? {}), pictures };
          seen.checked++;
          if (pictures.main_ok) await patchRow(d, run, a, { economics: a.economics, cost_microusd: Number(a.cost_microusd ?? 0) + res.metered.cost_microusd });
          else { seen.no_lead_photo++; await patchRow(d, run, a, { economics: a.economics, stage: "excluded", reasons: [...(a.reasons ?? []), "no_lead_photo"], cost_microusd: Number(a.cost_microusd ?? 0) + res.metered.cost_microusd }); }
        } catch { /* judged with its page instead */ }
      });
    }
    for (const a of chunk) if (prePictures(a)?.main_ok !== false) ok.push(a);
  }
  run.summary.photo_screen = seen;
  return { ok, more };
}

async function stageResearchBatch(d: Deps, run: Run, m: MarketFacts, settings: Settings, deadline: number) {
  if (!d.anthropicKey && !isSessionRun(run)) throw Error("missing_anthropic_key");
  const now = (d.now ?? Date.now)();
  const c = run.cursor as { rb?: BatchCursor };
  const search = { maxUses: settings.max_searches_per_product, country: m.country };
  if (!c.rb) {
    let rows = await d.db.select<Analysis>("brain_product_analysis", `select=*&run_id=eq.${run.id}&stage=eq.shortlisted&order=prefilter_score.desc&limit=400`);
    rows = await screenAudience(d, run, settings, rows);
    // A wave that has just come back is priced before any more research is bought.
    const decideNext = (run.cursor as { decide_next?: boolean }).decide_next === true;
    delete (run.cursor as { decide_next?: boolean }).decide_next;
    if (!rows.length || decideNext) { run.stage = "decide"; delete run.progress.waiting; return; }
    const offers = await loadOffersByKeys(d.db, run.store_code, rows, runSource(run));
    // Photos first: only candidates with a photo fit to lead go on to research (cached or paid) and to a page.
    const photo = await screenPhotos(d, run, settings, rows, offers, researchWave(buildTarget(run.summary), Number((run.cursor as { wave?: number }).wave ?? 0) + 1), deadline);
    if (photo.more) { run.progress.photos_checked = (run.summary.photo_screen as { checked?: number } | undefined)?.checked ?? 0; return; } // the next call carries on looking
    rows = photo.ok;
    if (!rows.length) { run.stage = "decide"; delete run.progress.waiting; return; }
    const fresh = await freshResearch(d, run.store_code, [...offers.values()], now);
    const paid: Analysis[] = [];
    let cached = 0;
    await pool(rows, 6, async (a) => {
      const o = offers.get(key(a));
      const hit = o?.sku ? fresh.get(o.sku) : undefined;
      if (!o) await patchRow(d, run, a, { research: { error: "offer_missing", listings: [], demand_signals: [] }, stage: "researched" });
      else if (hit) { cached++; await patchRow(d, run, a, { research: { ...hit, from_cache: true, cost_microusd: 0 }, stage: "researched" }); }
      else paid.push(a);
    });
    run.progress.researched = Number(run.progress.researched ?? 0) + cached;
    run.progress.research_from_cache = Number(run.progress.research_from_cache ?? 0) + cached;
    if (!paid.length) return; // next call moves on to pricing
    paid.sort((x, y) => Number(y.prefilter_score ?? 0) - Number(x.prefilter_score ?? 0));
    const each = estimateMax(settings.research_model, 3400, 2200, search.maxUses, 9000, true);
    const { room, limit } = await budgetRoom(d, run, settings);
    // Research in waves, best candidates first: a build pays for more research only when pricing left it short of its target.
    const wave = Number((run.cursor as { wave?: number }).wave ?? 0) + 1;
    const take = paid.slice(0, Math.max(0, Math.min(researchWave(buildTarget(run.summary), wave), Math.floor(room / each))));
    if (!take.length) { run.status = "paused_budget"; run.summary.budget_stop = limit; return; }
    delete run.summary.budget_stop;
    const batches: Pending[] = [];
    for (let i = 0; i < take.length; i += RESEARCH_PER_BATCH) {
      const part = take.slice(i, i + RESEARCH_PER_BATCH);
      const requests: BatchRequest[] = part.map((a) => ({ custom_id: batchId("r", a.product_id, a.variation_id),
        params: messageParams({ model: settings.research_model, maxTokens: 8000, webSearch: search, cacheSystem: "1h", ...researchPrompt(offers.get(key(a))!, m) }) }));
      const made = await makeBatch(d, run, requests, now);
      batches.push({ id: made.id, keys: part.map(key), est: each * part.length, at: now });
      // Saved after every submission, so a request that dies here never submits (and pays for) the same products twice.
      run.summary.reserved_microusd = reservedOf(run) + each * part.length;
      c.rb = { batches }; run.cursor = c;
      await d.db.patch("brain_runs", `id=eq.${run.id}`, { cursor: run.cursor, summary: run.summary });
    }
    (run.cursor as { wave?: number }).wave = wave;
    run.progress.waiting = { for: "research", products: take.length, since: new Date(now).toISOString() };
    return;
  }
  for (const { b, lines } of await endedBatches(d, c.rb, deadline, now, settings.research_model)) {
    const rows = await rowsByKeys(d, run, b.keys);
    const offers = await loadOffersByKeys(d.db, run.store_code, rows, runSource(run));
    const byKey = new Map(lines.map((l) => { const id = parseBatchId(l.custom_id); return [id ? `${id.product_id}:${id.variation_id}` : "", l] as const; }));
    await pool(rows.filter((a) => a.stage === "shortlisted"), 4, async (a) => {
      const o = offers.get(key(a)), line = byKey.get(key(a));
      // Session mode: a product the session refused (off-audience, a branded replica, photos that show another item)
      // leaves the build with the session's reason; it is never priced from "no shop found".
      const refusal = sessionRefusal(line);
      if (refusal) { await patchRow(d, run, a, { stage: "excluded", reasons: [...(a.reasons ?? []), "session_refused: " + refusal] }); return; }
      let research: Record<string, unknown>, cost = 0;
      try {
        if (!o) throw Error("offer_missing");
        if (!line || line.result.type !== "succeeded" || !line.result.message) throw Error("batch_" + (line?.result.type ?? "no_result") + batchErrorDetail(line?.result.error));
        let res = readMessage(settings.research_model, line.result.message, { batch: true });
        await recordCost(d.db, run, "research", key(a), res.metered);
        cost = res.metered.cost_microusd;
        if (res.stop_reason === "pause_turn" && !isSessionRun(run)) {
          // The search turn paused before the answer: finish it with one direct call that continues from the paused turn.
          const more = await callClaude({ apiKey: d.anthropicKey!, model: settings.research_model, maxTokens: 8000, webSearch: search, fetchImpl: d.fetchImpl,
            ...researchPrompt(o, m), resume: [{ role: "assistant", content: line.result.message.content }] });
          await recordCost(d.db, run, "research", key(a), more.metered);
          cost += more.metered.cost_microusd;
          res = { ...more, searchedUrls: [...res.searchedUrls, ...more.searchedUrls], metered: { ...more.metered, web_searches: res.metered.web_searches + more.metered.web_searches, cost_microusd: cost } };
        }
        research = await finishResearch(d, run, m, a, o, res, now);
        research.cost_microusd = cost;
      } catch (e) { research = { error: String(e).slice(0, 300), listings: [], demand_signals: [], ...(cost ? { cost_microusd: cost } : {}) }; }
      await patchRow(d, run, a, { research, stage: "researched", cost_microusd: Number(a.cost_microusd ?? 0) + cost });
    });
    run.progress.researched = Number(run.progress.researched ?? 0) + b.keys.length;
    // A batch whose every request the API refused is not "no shop found": stop the build with the API's reason
    // (6 Dec 2026: four stores were priced as if no shop sold anything because the search location was refused).
    const refused = lines.length > 0 && lines.every((l) => l.result.type === "errored");
    if (refused) {
      run.status = "failed";
      (run as Run & { error?: string }).error = "Research was refused for every product in a batch" + batchErrorDetail(lines[0]?.result.error) + ". Nothing was priced from it; start the build again once fixed.";
      return;
    }
    c.rb.batches = c.rb.batches.filter((x) => x.id !== b.id);
    release(run, b.est);
  }
  if (!c.rb.batches.length) { delete c.rb; delete run.progress.waiting; (c as { decide_next?: boolean }).decide_next = true; }
  run.cursor = c;
}

/** The API's own words for a refused batch request, short: ": tools.0...: Country code OM is not supported." */
function batchErrorDetail(error: unknown): string {
  const e = error as { error?: { message?: unknown }; message?: unknown } | null | undefined;
  const msg = typeof e?.error?.message === "string" ? e.error.message : typeof e?.message === "string" ? e.message : "";
  return msg ? ": " + msg.slice(0, 200) : "";
}

async function stageContentBatch(d: Deps, run: Run, m: MarketFacts, settings: Settings, deadline: number) {
  if (!d.anthropicKey && !isSessionRun(run)) throw Error("missing_anthropic_key");
  const now = (d.now ?? Date.now)();
  const c = run.cursor as { cb?: BatchCursor };
  const pageEach = estimateMax(settings.content_model, 4200, 2500, 0, 0, true), picEach = estimateMax(settings.research_model, 3500, 700, 0, 0, true);
  if (!c.cb) {
    const fresh = await d.db.select<Analysis>("brain_product_analysis", `select=*&run_id=eq.${run.id}&stage=eq.selected&content=is.null&order=score.desc&limit=300`);
    // Round 2: drafts that broke a rule get one rewrite, told the exact words to correct.
    const drafts = fresh.length ? [] : await d.db.select<Analysis>("brain_product_analysis", `select=*&run_id=eq.${run.id}&stage=eq.selected&content->>pending_rewrite=eq.true&limit=300`);
    if (!fresh.length && !drafts.length) { run.stage = "merchandise"; delete run.progress.waiting; return; }
    const rows = fresh.length ? fresh : drafts, round: 1 | 2 = fresh.length ? 1 : 2;
    const offers = await loadOffersByKeys(d.db, run.store_code, rows, runSource(run));
    const todo: { a: Analysis; requests: BatchRequest[]; est: number }[] = [];
    let reused = 0;
    for (const a of rows) {
      const o = offers.get(key(a));
      if (!o) { await patchRow(d, run, a, { content: { error: "offer_missing", issues: ["generation_failed"] } }); continue; }
      const { ctx, sourceText, setPieces } = contentInputs(run, settings, m, a, o);
      if (round === 1) {
        // Idempotent builds: a page already written for this product and still valid against today's facts is reused, not paid for again.
        const earlier = await reusablePage(d, run, a, m.code, sourceText, setPieces);
        if (earlier) { reused++; await patchRow(d, run, a, { content: { ...earlier, reused: true, cost_microusd: 0 }, category: (earlier.category as string | undefined) ?? a.category }); continue; }
        const requests: BatchRequest[] = [{ custom_id: batchId("c", a.product_id, a.variation_id),
          params: messageParams({ model: settings.content_model, maxTokens: 8000, cacheSystem: "1h", ...contentPrompt(o, m, ctx) }) }];
        const pics = pictureIds(o), looked = !!prePictures(a);
        // Picture rule (M11): clean pictures first, promo artwork never the face of the product. One small vision call,
        // unless the photos were already judged before research (screenPhotos).
        if (pics.length >= 1 && !looked) requests.push({ custom_id: batchId("x", a.product_id, a.variation_id),
          params: messageParams({ model: settings.research_model, maxTokens: 2000, images: pics.map((id) => mediaUrl(id)), ...picturePrompt(pics, a.title) }) });
        todo.push({ a, requests, est: pageEach + (pics.length >= 1 && !looked ? picEach : 0) });
      } else {
        const draft = (a.content ?? {}) as { issues?: string[]; language_notes?: string[]; removed_claims?: string[] };
        todo.push({ a, est: pageEach, requests: [{ custom_id: batchId("f", a.product_id, a.variation_id),
          params: messageParams({ model: settings.content_model, maxTokens: 8000, cacheSystem: "1h",
            ...contentPrompt(o, m, { ...ctx, fix: (draft.issues ?? []).filter((i) => i !== "needs_fix"), fixNotes: retryNotes(draft) }) }) }] });
      }
    }
    run.progress.content_written = Number(run.progress.content_written ?? 0) + reused;
    run.progress.content_reused = Number(run.progress.content_reused ?? 0) + reused;
    if (!todo.length) return;
    const { room, limit } = await budgetRoom(d, run, settings);
    let left = room; const take = todo.filter((t) => (left -= t.est) >= 0);
    if (!take.length) { run.status = "paused_budget"; run.summary.budget_stop = limit; return; }
    delete run.summary.budget_stop;
    const batches: Pending[] = [];
    for (let i = 0; i < take.length; i += PAGES_PER_BATCH) {
      const part = take.slice(i, i + PAGES_PER_BATCH), est = part.reduce((s, t) => s + t.est, 0);
      const made = await makeBatch(d, run, part.flatMap((t) => t.requests), now);
      batches.push({ id: made.id, keys: part.map((t) => key(t.a)), est, at: now });
      run.summary.reserved_microusd = reservedOf(run) + est;
      c.cb = { batches, round }; run.cursor = c;
      await d.db.patch("brain_runs", `id=eq.${run.id}`, { cursor: run.cursor, summary: run.summary });
    }
    run.progress.waiting = { for: round === 1 ? "pages" : "page corrections", products: take.length, since: new Date(now).toISOString() };
    return;
  }
  const round = c.cb.round ?? 1;
  for (const { b, lines } of await endedBatches(d, c.cb, deadline, now, settings.content_model)) {
    const rows = await rowsByKeys(d, run, b.keys);
    const offers = await loadOffersByKeys(d.db, run.store_code, rows, runSource(run));
    const got = new Map<string, BatchLine>();
    for (const l of lines) { const id = parseBatchId(l.custom_id); if (id) got.set(`${id.kind}:${id.product_id}:${id.variation_id}`, l); }
    let written = 0;
    for (const a of rows) {
      const o = offers.get(key(a));
      const before = (a.content ?? null) as (Record<string, unknown> & { issues?: string[] }) | null;
      if (round === 1 ? before !== null : before?.pending_rewrite !== true) continue; // already handled by an earlier call
      let content: Record<string, unknown> = before ?? {}, cost = 0;
      try {
        if (!o) throw Error("offer_missing");
        const { sourceText, facts, setPieces } = contentInputs(run, settings, m, a, o);
        const line = got.get(`${round === 1 ? "c" : "f"}:${key(a)}`);
        if (!line || line.result.type !== "succeeded" || !line.result.message) throw Error("batch_" + (line?.result.type ?? "no_result"));
        const res = readMessage(settings.content_model, line.result.message, { batch: true });
        await recordCost(d.db, run, "content", key(a), res.metered);
        cost += res.metered.cost_microusd;
        // A first answer with no readable JSON is a draft to write again in the rewrite batch, not a lost page
        // (3 Dec 2026: one page of a 22-page build "failed to write" on exactly this). A second one stays flagged.
        let raw: unknown, unreadable = false;
        try { raw = extractJson(res.text); } catch (e) { if (round !== 1) throw e; unreadable = true; }
        const page = unreadable ? { issues: ["answer_was_not_valid_json", "needs_fix"] } as ReturnType<typeof parseContent> : parseContent(raw, { market: m.code, sourceText, setPieces });
        if (unreadable) {
          content = { issues: page.issues, pending_rewrite: true, unreadable_answer: res.text.slice(0, 200), model: settings.content_model };
        } else if (round === 1) {
          content = { ...page, model: settings.content_model, facts_used: facts.length, ...(page.issues.includes("needs_fix") ? { pending_rewrite: true } : {}) };
        } else {
          // The rewrite replaces the draft only when it is clean or breaks fewer rules. A second failure stays flagged for the owner.
          // (Any readable page replaces a draft that could not be read at all.)
          const better = !page.issues.includes("needs_fix") || page.issues.length < (before?.issues ?? []).length || (before?.issues ?? []).includes("answer_was_not_valid_json");
          const { pending_rewrite: _p, unreadable_answer: _u, ...kept } = before ?? {};
          content = better ? { ...page, model: settings.content_model, facts_used: facts.length, ...(before?.pictures ? { pictures: before.pictures } : {}) } : kept;
        }
        written++;
      } catch (e) {
        if (round === 1) content = { error: String(e).slice(0, 300), issues: ["generation_failed"] };
        else { const { pending_rewrite: _p, ...kept } = before ?? {}; content = { ...kept, rewrite_error: String(e).slice(0, 200) }; }
      }
      const pic = round === 1 ? got.get(`x:${key(a)}`) : undefined;
      if (pic && o && !content.error) {
        try {
          if (pic.result.type !== "succeeded" || !pic.result.message) throw Error("batch_" + pic.result.type);
          const seen = readMessage(settings.research_model, pic.result.message, { batch: true });
          await recordCost(d.db, run, "pictures", key(a), seen.metered);
          cost += seen.metered.cost_microusd;
          const verdicts = parsePictureVerdicts(extractJson(seen.text), pictureIds(o));
          if (verdicts) content.pictures = { ...orderPictures(verdicts), verdicts };
        } catch (e) { content.pictures = { error: String(e).slice(0, 200) }; }
      }
      if (round === 1 && !content.error && !content.pictures && prePictures(a)) content.pictures = prePictures(a);
      content.cost_microusd = Number((before as { cost_microusd?: number } | null)?.cost_microusd ?? 0) + cost;
      await patchRow(d, run, a, { content, category: (content.category as string | undefined) ?? a.category, cost_microusd: Number(a.cost_microusd ?? 0) + cost });
    }
    if (round === 1) run.progress.content_written = Number(run.progress.content_written ?? 0) + written;
    c.cb.batches = c.cb.batches.filter((x) => x.id !== b.id);
    release(run, b.est);
  }
  if (!c.cb.batches.length) { delete c.cb; delete run.progress.waiting; }
  run.cursor = c;
}

async function stageContent(d: Deps, run: Run, m: MarketFacts, settings: Settings, deadline: number) {
  if (!d.anthropicKey) throw Error("missing_anthropic_key");
  const conc = d.concurrency ?? 4;
  while (Date.now() < deadline - 60_000) {
    const batch = await d.db.select<Analysis>("brain_product_analysis", `select=*&run_id=eq.${run.id}&stage=eq.selected&content=is.null&order=score.desc&limit=${conc}`);
    if (!batch.length) { run.stage = "merchandise"; return; }
    const est = estimateMax(settings.content_model, 4200, 2500, 0) * batch.length * 2; // one possible rewrite each
    if (!(await budgetOk(d, run, settings, est))) { run.status = "paused_budget"; return; }
    const offers = await loadOffersByKeys(d.db, run.store_code, batch, runSource(run));
    let reused = 0;
    await pool(batch, conc, async (a) => {
      const o = offers.get(key(a));
      let content: Record<string, unknown>, cost = 0;
      try {
        if (!o) throw Error("offer_missing");
        const { ctx, facts, sourceText, setPieces } = contentInputs(run, settings, m, a, o);
        // Idempotent builds: a page already written for this product and still valid against today's facts is reused, not paid for again.
        const earlier = await reusablePage(d, run, a, m.code, sourceText, setPieces);
        if (earlier) { content = { ...earlier, reused: true, cost_microusd: 0 }; reused++; }
        else {
        const write = (fix?: string[], fixNotes?: string[]) => jsonAnswer(async () => {
          const res = await callClaude({ apiKey: d.anthropicKey!, model: settings.content_model, maxTokens: 8000, cacheSystem: "5m", fetchImpl: d.fetchImpl, ...contentPrompt(o, m, { ...ctx, fix, fixNotes }) });
          await recordCost(d.db, run, "content", key(a), res.metered);
          cost += res.metered.cost_microusd;
          return res;
        }, (raw) => parseContent(raw, { market: m.code, sourceText, setPieces }));
        let page = await write();
        // One rewrite when the draft breaks a rule (invented number, dialect or spelling, a source or warranty showing, layout), told the exact words to correct. A second failure stays flagged for the owner.
        if (page.issues.includes("needs_fix")) { const again = await write(page.issues.filter((i) => i !== "needs_fix"), retryNotes(page)); if (!again.issues.includes("needs_fix") || again.issues.length < page.issues.length) page = again; }
        content = { ...page, model: settings.content_model, cost_microusd: cost, facts_used: facts.length };
        }
        // Picture rule (M11): clean pictures first, promo artwork never the face of the product. One small vision call.
        const pics = pictureIds(o);
        if (!content.pictures && !content.error && prePictures(a)) content.pictures = prePictures(a);
        if (pics.length >= 1 && !content.pictures) {
          try {
            const seen = await callClaude({ apiKey: d.anthropicKey!, model: settings.research_model, maxTokens: 2000, fetchImpl: d.fetchImpl,
              images: pics.map((id) => mediaUrl(id)), ...picturePrompt(pics, a.title) });
            await recordCost(d.db, run, "pictures", key(a), seen.metered);
            cost += seen.metered.cost_microusd;
            const verdicts = parsePictureVerdicts(extractJson(seen.text), pics);
            if (verdicts) content.pictures = { ...orderPictures(verdicts), verdicts };
          } catch (e) { content.pictures = { error: String(e).slice(0, 200) }; }
        }
      } catch (e) { content = { error: String(e).slice(0, 300), issues: ["generation_failed"] }; }
      await d.db.patch("brain_product_analysis", `run_id=eq.${run.id}&product_id=eq.${a.product_id}&variation_id=eq.${a.variation_id}`,
        { content, category: (content.category as string | undefined) ?? a.category, cost_microusd: Number(a.cost_microusd ?? 0) + cost, updated_at: new Date().toISOString() });
    });
    run.progress.content_written = Number(run.progress.content_written ?? 0) + batch.length;
    run.progress.content_reused = Number(run.progress.content_reused ?? 0) + reused;
  }
}

async function stageMerchandise(d: Deps, run: Run) {
  const rows = await d.db.select<Analysis>("brain_product_analysis", `select=*&run_id=eq.${run.id}&stage=eq.selected&limit=500`);
  const offers = await loadOffersByKeys(d.db, run.store_code, rows, runSource(run));
  const plan = merchandise(rows.map((a) => ({ key: key(a), category: a.category, score: a.score ?? 0, price_minor: a.decision?.price_minor ?? 0, images: offers.get(key(a))?.images.length ?? 0 })));
  const title = new Map(rows.map((a) => [key(a), (a.content as { title?: string } | null)?.title || a.title]));
  for (const a of rows) {
    await d.db.patch("brain_product_analysis", `run_id=eq.${run.id}&product_id=eq.${a.product_id}&variation_id=eq.${a.variation_id}`, {
      merchandising: { featured: plan.featured.includes(key(a)), hero: plan.hero === key(a), cross_sell: (plan.cross_sell[key(a)] ?? []).map((k) => ({ key: k, title: title.get(k) })) },
    });
  }
  const ledger = await d.db.select<{ step: string; cost_microusd: number; web_searches: number; item_ref: string | null }>("brain_cost_ledger", `select=step,cost_microusd,web_searches,item_ref&run_id=eq.${run.id}&limit=5000`);
  const sum = (step: string) => ledger.filter((l) => l.step === step).reduce((s, l) => s + Number(l.cost_microusd), 0);
  const n = (step: string) => new Set(ledger.filter((l) => l.step === step).map((l) => l.item_ref)).size || 1;
  const perResearch = sum("research") / n("research"), perContent = sum("content") / n("content");
  const offersTotal = Number((run.summary.capability as { offers?: number } | undefined)?.offers ?? 0);
  run.summary.merchandising = { hero: plan.hero ? title.get(plan.hero) : null, featured: plan.featured.map((k) => title.get(k)), category_order: plan.category_order };
  run.summary.cost = {
    total_usd: (sum("research") + sum("content") + sum("field_mapping")) / 1e6, research_usd: sum("research") / 1e6, content_usd: sum("content") / 1e6,
    mapping_usd: sum("field_mapping") / 1e6, web_searches: ledger.reduce((s, l) => s + Number(l.web_searches), 0),
    per_researched_product_usd: Math.round(perResearch / 100) / 1e4, per_content_product_usd: Math.round(perContent / 100) / 1e4,
    projection: {
      note: "Estimates from this run's real per-product cost.",
      research_entire_catalog_this_store_usd: Math.round((perResearch * offersTotal) / 1e4) / 100,
      one_store_cycle_usd: Math.round((perResearch * 80 + perContent * 50) / 1e4) / 100,
      five_stores_cycle_usd: Math.round(((perResearch * 80 + perContent * 50) * 5) / 1e4) / 100,
      daily_autopilot_5_new_products_per_store_usd: Math.round(((perResearch * 10 + perContent * 5) * 5) / 1e4) / 100,
    },
  };
  run.stage = "review";
  run.status = "awaiting_review";
}

/**
 * How many products one wave of paid research may cover. About 1 in 2 researched products survives the money rules
 * since session 6 (it was 1 in 3), so the first wave covers 1.6x the target and later waves top up what is missing.
 * A run without a target researches its whole shortlist at once.
 */
export function researchWave(target: number | null, wave: number): number {
  if (!target) return 400;
  return wave <= 1 ? Math.ceil(target * 1.6) + 3 : Math.ceil(target * 0.6) + 2;
}
/** Products a "Build store" run must deliver (1-200), or null for an ordinary run. */
export function buildTarget(summary: Record<string, unknown>): number | null {
  const n = (summary.build as { target?: unknown } | undefined)?.target;
  return typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 200 ? n : null;
}
/** Taager product ids a build is restricted to (the owner's approved daily additions), or null. */
export function buildProducts(summary: Record<string, unknown>): Set<number> | null {
  const ids = (summary.build as { product_ids?: unknown } | undefined)?.product_ids;
  if (!Array.isArray(ids)) return null;
  // Up to 200: the owner's "Build" button sends at most 50; a session build (session mode) may choose up to 200.
  const clean = ids.filter((x): x is number => typeof x === "number" && Number.isSafeInteger(x) && x > 0).slice(0, 200);
  return clean.length ? new Set(clean) : null;
}
/** Research half as many again as the target (blocked prices, weak research and near-duplicates fall out), at most 400. */
// About 1 in 3 researched products survives the money rules (owner review, 29 Nov: 3 of 20), so research 2.5x the target.
export const buildShortlist = (target: number) => Math.min(400, Math.max(target + 20, Math.ceil(target * 2.5)));

/** Advance a run as far as the time budget allows. Returns the saved run. */
export async function step(d: Deps, runId: string): Promise<Run> {
  const started = (d.now ?? Date.now)();
  const deadline = started + (d.timeBudgetMs ?? 110_000);
  const lockUntil = new Date(started + (d.timeBudgetMs ?? 110_000) + 30_000).toISOString();
  const claimed = await d.db.patch<Run>("brain_runs", `id=eq.${runId}&status=eq.running&or=(locked_until.is.null,locked_until.lt.${new Date(started).toISOString()})`, { locked_until: lockUntil });
  if (!claimed.length) {
    const current = (await d.db.select<Run>("brain_runs", `select=*&id=eq.${runId}`))[0];
    if (!current) throw Error("run_not_found");
    return current; // busy, paused, finished or cancelled: nothing to do
  }
  const run = claimed[0];
  // Market figures after Taager's own information pages (fees, zones, charges): never cheaper than the database's price guards.
  const m = (await loadMarket(d.db, d.market)).m;
  const settings = (await d.db.select<Settings>("brain_settings", `select=*&store_code=eq.${run.store_code}`))[0];
  // "Build store → N products": the run carries its own target; the shortlist is sized so N survive pricing and review.
  const target = buildTarget(run.summary);
  if (target) { settings.selection_size = target; settings.shortlist_size = buildShortlist(target); }
  let hiccup = false;
  try {
    let guard = 0;
    while (run.status === "running" && Date.now() < deadline && guard++ < 10) {
      const before = run.stage;
      if (run.stage === "ingest") await stageIngest(d, run, m, deadline);
      else if (run.stage === "audit") await stageAudit(d, run, m, settings);
      else if (run.stage === "prefilter") await stagePrefilter(d, run, m, settings);
      else if (run.stage === "research") await (settings.use_batches === true || isSessionRun(run) ? stageResearchBatch : stageResearch)(d, run, m, settings, deadline);
      else if (run.stage === "decide") await stageDecide(d, run, m, settings);
      else if (run.stage === "content") await (settings.use_batches === true || isSessionRun(run) ? stageContentBatch : stageContent)(d, run, m, settings, deadline);
      else if (run.stage === "merchandise") await stageMerchandise(d, run);
      else break;
      if (run.stage === before && run.status === "running") break; // stage needs another call
      // One stage per request, then save: the stages over a whole catalogue (audit, prefilter) each need their own CPU budget,
      // and a request stopped for CPU time saves nothing. The browser calls step again at once.
      if (["ingest", "audit", "prefilter", "decide"].includes(before)) break;
    }
  } catch (e) {
    const msg = String(e).slice(0, 500);
    // A database or network hiccup (statement timeout, 502/503/504, dropped connection) is retried by the next call instead of
    // ending the build: the stage is idempotent and its cursor was saved by the previous call. Five in a row still fail the run.
    const transient = /57014|statement timeout|_50[234]\b|_50[234]:|network|fetch failed|connection (reset|closed)|ECONNRESET/i.test(msg);
    const retries = Number((run.summary as { transient_retries?: number }).transient_retries ?? 0);
    if (transient && retries < 5) {
      hiccup = true;
      run.summary.transient_retries = retries + 1;
      run.summary.last_transient_error = msg;
    } else {
      run.status = "failed";
      (run as Run & { error?: string }).error = msg;
    }
  }
  if (!hiccup) { delete run.summary.transient_retries; delete run.summary.last_transient_error; }
  if (run.status !== "running" && run.status !== "paused_budget") delete run.summary.reserved_microusd;
  // Live cost of this run in micro-dollars, and how far the build is, for the progress line in /admin.
  try {
    const ledger = await d.db.select<{ cost_microusd: number }>("brain_cost_ledger", `select=cost_microusd&run_id=eq.${run.id}&limit=5000`);
    run.progress.cost_microusd = ledger.reduce((s, l) => s + Number(l.cost_microusd), 0);
    if (target) run.progress.target = target;
  } catch { /* progress only */ }
  const saved = await d.db.patch<Run>("brain_runs", `id=eq.${run.id}`, {
    stage: run.stage, status: run.status, cursor: run.cursor, progress: run.progress, summary: run.summary,
    error: (run as Run & { error?: string }).error ?? null, locked_until: null, kicks_since_save: 0, updated_at: new Date().toISOString(),
    ...(run.status === "awaiting_review" || run.status === "failed" ? { finished_at: new Date().toISOString() } : {}),
  });
  return saved[0] ?? run;
}

/**
 * Page-writing trial: the same real products of the store's latest reviewed build, written by one model exactly as a
 * build would (same prompt, same checker, one rewrite when a rule is broken). Nothing is published or changed; the
 * pages and their cost are stored for reading side by side. Stops before a call that would pass `capMicrousd`.
 */
export async function contentTrial(d: Deps, model: string, count: number, capMicrousd: number): Promise<{ source_run: string | null; cost_microusd: number; pages: Record<string, unknown>[] }> {
  if (!d.anthropicKey) throw Error("missing_anthropic_key");
  const m = (await loadMarket(d.db, d.market)).m;
  const settings = (await d.db.select<Settings>("brain_settings", `select=*&store_code=eq.${d.market}`))[0];
  const last = (await d.db.select<Run>("brain_runs", `select=*&store_code=eq.${d.market}&status=in.(done,awaiting_review)&order=created_at.desc&limit=5`))
    .find((r) => Number((r.progress as { content_written?: number }).content_written ?? 0) > 0);
  if (!last) return { source_run: null, cost_microusd: 0, pages: [] };
  const rows = (await d.db.select<Analysis>("brain_product_analysis", `select=*&run_id=eq.${last.id}&stage=eq.selected&order=product_id.asc&limit=${Math.min(5, Math.max(1, count))}`));
  const offers = await loadOffersByKeys(d.db, d.market, rows, runSource(last));
  const pages: Record<string, unknown>[] = [];
  let total = 0;
  await pool(rows, 5, async (a) => {
    const o = offers.get(key(a));
    if (!o) return;
    const { ctx, sourceText, setPieces } = contentInputs(last, settings, m, a, o);
    let cost = 0, calls = 0, out = 0;
    const write = (fix?: string[], fixNotes?: string[]) => jsonAnswer(async () => {
      if (total + estimateMax(model, 4200, 3500, 0) > capMicrousd) throw Error("trial_budget_reached");
      const res = await callClaude({ apiKey: d.anthropicKey!, model, maxTokens: 8000, cacheSystem: "5m", fetchImpl: d.fetchImpl, timeoutMs: 120_000, ...contentPrompt(o, m, { ...ctx, fix, fixNotes }) });
      await d.db.insert("brain_cost_ledger", { run_id: null, store_code: d.market, step: "other", item_ref: "trial:" + key(a), model, input_tokens: res.metered.input_tokens, output_tokens: res.metered.output_tokens,
        cache_read_tokens: res.metered.cache_read_tokens, cache_write_tokens: res.metered.cache_write_tokens, web_searches: 0, cost_microusd: res.metered.cost_microusd });
      cost += res.metered.cost_microusd; total += res.metered.cost_microusd; calls++; out += res.metered.output_tokens;
      return res;
    }, (raw) => parseContent(raw, { market: m.code, sourceText, setPieces }));
    try {
      let page = await write();
      const first = page.issues;
      if (page.issues.includes("needs_fix")) { const again = await write(page.issues.filter((i) => i !== "needs_fix"), retryNotes(page)); if (!again.issues.includes("needs_fix") || again.issues.length < page.issues.length) page = again; }
      pages.push({ product_id: a.product_id, supplier_title: a.title, calls, output_tokens: out, cost_microusd: cost, first_draft_issues: first, page });
    } catch (e) { pages.push({ product_id: a.product_id, supplier_title: a.title, calls, cost_microusd: cost, error: String(e).slice(0, 200) }); }
  });
  pages.sort((x, y) => Number(x.product_id) - Number(y.product_id));
  return { source_run: last.id, cost_microusd: total, pages };
}

/**
 * Read a build's written pages again with today's checker (free: no AI). A page flagged by a checker fault that was
 * fixed afterwards (the false spelling flags of 30 Nov, #236) kept its old flag and could not be published; this
 * clears flags that no longer apply and adds any the page now earns. The page text itself is never changed.
 */
export async function recheckPages(d: Deps, runId: string): Promise<{ checked: number; cleared: number; still_flagged: number }> {
  const run = (await d.db.select<Run>("brain_runs", `select=*&id=eq.${runId}&store_code=eq.${d.market}`))[0];
  if (!run) throw Error("run_not_found");
  const m = (await loadMarket(d.db, d.market)).m;
  const settings = (await d.db.select<Settings>("brain_settings", `select=*&store_code=eq.${d.market}`))[0];
  const rows = await d.db.select<Analysis>("brain_product_analysis", `select=*&run_id=eq.${run.id}&stage=eq.selected&limit=300`);
  const offers = await loadOffersByKeys(d.db, d.market, rows, runSource(run));
  const out = { checked: 0, cleared: 0, still_flagged: 0 };
  for (const a of rows) {
    const o = offers.get(key(a)), c = a.content as (Record<string, unknown> & { issues?: string[] }) | null;
    if (!o || !c || typeof c.title !== "string" || c.error) continue;
    out.checked++;
    const inputs = contentInputs(run, settings, m, a, o);
    const again = parseContent(c, { market: m.code, sourceText: inputs.sourceText, setPieces: inputs.setPieces });
    const was = (c.issues ?? []).includes("needs_fix"), is = again.issues.includes("needs_fix");
    if (is) out.still_flagged++;
    if (was && !is) out.cleared++;
    if (JSON.stringify(c.issues ?? []) !== JSON.stringify(again.issues)) await patchRow(d, run, a, { content: { ...c, issues: again.issues, language_notes: again.language_notes, rechecked_at: new Date().toISOString() } });
  }
  return out;
}

export type ReviseResult = { revised: string[]; still_flagged: string[]; skipped: { sku: string; reason: string }[]; cost_microusd: number; stopped?: string; paused?: string[];
  /** Settled by the review rules without a rewrite (only photo or offer notes left), and brain pauses lifted with them. */
  settled?: string[]; unpaused?: string[] };
type ReviewRow = { listing_id: string; reviewed_at: string; verdict: string; problems: { kind?: string; detail?: string; fix?: string; severity?: string }[] };
/** When the page itself last changed: pausing a page stamps it as changed without changing what it says, so the review
 *  that caused the pause still describes the page (2 Dec: paused pages were never rewritten). */
export const pageChangedAt = (l: { updated_at: string; page_changed_at?: string | null; paused?: { at?: string } | null }) =>
  // The database's own page-change time when the row has it (session 8); the old reading of updated_at otherwise.
  l.page_changed_at ? Date.parse(l.page_changed_at) : l.paused?.at && Date.parse(l.paused.at) === Date.parse(l.updated_at) ? -Infinity : Date.parse(l.updated_at);
/** Most rewrites a page gets from reviews; after that it waits for the owner (a hidden one stays paused). */
/** What the second try must correct, in words: the language notes AND the invented numbers or claims the checker
 * removed (3 Dec: a retry was told "unsupported_claim" without the claim, so it could never fix it and two live pages
 * used up their rewrites on the same refusal). */
export const retryNotes = (p: { language_notes?: string[]; removed_claims?: string[] }) =>
  [...(p.language_notes ?? []), ...(p.removed_claims ?? []).filter((x) => /^(numbers|claim) not in the source/.test(String(x)))
    .map((x) => "remove this, it is not in the supplier's data: " + String(x).replace(/^(numbers|claim) not in the source: /, ""))]
    .filter((x) => typeof x === "string" && !!x).slice(0, 12);
export const MAX_REVIEW_REVISIONS = 2;

/**
 * The loop that closes the shopper review (2 Dec 2026, owner: "perfect the brain once and for all"): every live page
 * whose latest review (of its current version) found a problem is written again by the page writer, told the
 * reviewer's exact findings, checked by the same rules as a build, and replaced on the store only when clean.
 * Price, photos and offers stay as they are on the store. The next daily review reads the new version.
 */
export async function reviseFromReviews(d: Deps, opts: { limit?: number; only?: string[]; deadline?: number } = {}): Promise<ReviseResult> {
  const out: ReviseResult = { revised: [], still_flagged: [], skipped: [], cost_microusd: 0 };
  if (!d.anthropicKey) throw Error("missing_anthropic_key");
  const m = (await loadMarket(d.db, d.market)).m;
  const settings = (await d.db.select<Settings>("brain_settings", `select=*&store_code=eq.${d.market}`))[0];
  const reviews = new Map((await d.db.rpc<ReviewRow[]>("listing_review_latest_core", { p_store: d.market }) ?? []).map((r) => [r.listing_id, r]));
  // A product taken off the store (retired) is never rewritten: only published listings, as the reviewer reads them.
  const published = new Set((await d.db.select<{ id: string }>("country_listings", `select=id&store_code=eq.${d.market}&status=eq.published&limit=5000`)).map((x) => x.id));
  const listings = (await d.db.select<{ listing_id: string; sku: string; run_id: string; taager_product_id: number; taager_variant_id: number; updated_at: string; page_changed_at?: string | null; paused: { at?: string } | null; extras?: unknown }>("brain_listings",
    `select=listing_id,sku,run_id,taager_product_id,taager_variant_id,updated_at,page_changed_at,paused,extras&store_code=eq.${d.market}&limit=5000`))
    .filter((l) => { const r = reviews.get(l.listing_id); return published.has(l.listing_id) && (l.paused as { kind?: string } | null)?.kind !== "retired" && r && r.verdict !== "ok" && Date.parse(r.reviewed_at) >= pageChangedAt(l) && (!opts.only || opts.only.includes(l.sku)); });
  // The limit counts rewrites actually attempted, not candidates looked at (session 8: pages already out of tries sat
  // at the head of the list, were skipped on every run and used up the hourly job's three places, so nothing behind
  // them was ever rewritten).
  const limit = opts.limit ?? 15;
  let attempted = 0;
  const runs = new Map<string, Run>();
  for (const l of listings) {
    if (attempted >= limit) break;
    // A batch stops in time to answer (session 8: 20 rewrites in one call ran the function out of resources and it
    // died with 546, reporting nothing). What is left waits for the next call.
    if (opts.deadline && Date.now() > opts.deadline) { out.stopped = `time: ${listings.length - listings.indexOf(l)} left for the next run`; break; }
    const r = reviews.get(l.listing_id)!;
    // The review under today's rules (page-review.ts settleReview): when no finding is left that a text rewrite can fix
    // (only photo or offer notes), the review is settled by those rules for free; nothing is rewritten.
    const settled = settleReview(r.verdict === "hide" ? "hide" : "fix", (r.problems ?? []).map((p) => ({ ...p, severity: p.severity === "minor" ? "minor" : "major" })) as ReviewProblem[]);
    if (settled.verdict === "ok") {
      await d.db.insert("listing_reviews", { store_code: d.market, listing_id: l.listing_id, verdict: "ok", problems: settled.problems, model: "rules", cost_microusd: 0 });
      if (l.paused && await d.db.rpc<boolean>("brain_unpause_listing", { p_store: d.market, p_listing: l.listing_id, p_note: "Only photo or offer notes were left; text cannot fix them" }))
        out.unpaused = [...(out.unpaused ?? []), l.sku];
      out.settled = [...(out.settled ?? []), l.sku];
      continue;
    }
    const est = estimateMax(settings.content_model, 4200, 3500, 0) * 2;
    if ((await budgetRoom(d, { id: l.run_id, store_code: d.market, summary: {} } as unknown as Run, settings)).room < est) { out.stopped = "AI budget"; break; }
    try {
      const run = runs.get(l.run_id) ?? (await d.db.select<Run>("brain_runs", `select=*&id=eq.${l.run_id}`))[0];
      if (!run) { out.skipped.push({ sku: l.sku, reason: "build not found" }); continue; }
      runs.set(run.id, run);
      const a = (await d.db.select<Analysis>("brain_product_analysis", `select=*&run_id=eq.${run.id}&store_code=eq.${d.market}&product_id=eq.${l.taager_product_id}&variation_id=eq.${l.taager_variant_id}`))[0];
      const before = a?.content as (Record<string, unknown> & { review_revisions?: number; review_rules?: string; revised_for_review?: string; revision_issues?: string[] }) | null;
      if (!a || !before) { out.skipped.push({ sku: l.sku, reason: "no page in its build" }); continue; }
      // A rewrite the checker refused leaves the page unchanged, so no new review comes: it gets its second try here.
      if (before.revised_for_review === r.reviewed_at && !Array.isArray(before.revision_issues)) { out.skipped.push({ sku: l.sku, reason: "already rewritten for this review" }); continue; }
      // The count restarts when the writer's rules change: a page the old rules could not fix gets new tries.
      const used = before.review_rules === WRITER_RULES_VERSION ? (before.review_revisions ?? 0) : 0;
      if (used >= MAX_REVIEW_REVISIONS) {
        // Out of tries with a major finding still standing: the page comes off the store instead of waiting for the owner
        // (owner, 2 Dec: "stop telling me to approve things"). A brain pause comes back by itself once a later rewrite
        // (new writer rules give new tries) passes the review; the owner's own pauses are never touched.
        if (!l.paused && await d.db.rpc<boolean>("brain_pause_listing", { p_store: d.market, p_listing: l.listing_id,
            p_reason: `Shopper review still finds a major problem after ${MAX_REVIEW_REVISIONS} rewrites: ` + r.problems.filter((p) => p.severity !== "minor").map((p) => p.detail ?? "").join(" ").slice(0, 300) })) {
          out.paused = [...(out.paused ?? []), l.sku];
        } else out.skipped.push({ sku: l.sku, reason: `rewritten ${MAX_REVIEW_REVISIONS} times` });
        continue;
      }
      const o = (await loadOffersByKeys(d.db, d.market, [a], runSource(run))).get(key(a));
      if (!o) { out.skipped.push({ sku: l.sku, reason: "supplier data not found" }); continue; }
      attempted++;
      const { ctx, sourceText, setPieces } = contentInputs(run, settings, m, a, o);
      // Only what matters goes to the writer: major problems (reviews before 2 Dec 11:00 have no severity: all of them).
      // Photo and offer findings are not the writer's to fix (settleReview).
      const reviewNotes = [
        // Facts the store confirmed by hand stay on the page through every rewrite (page-review.ts pageFacts).
        ...pageFacts(l.extras).map((f) => "Confirmed by the store, MUST stay on the page (box list, specs or FAQ as fits): " + f),
        ...settled.problems.filter((p) => p.severity !== "minor").map((p) => [p.detail, p.fix ? "Fix: " + p.fix : ""].filter(Boolean).join(" ")).filter(Boolean)];
      // What the photos show, from the step that looked at them: the writer cannot see photos (a 5-piece kit was "one mat").
      const photoNotes = (((before.pictures as { verdicts?: { alt?: string }[] } | undefined)?.verdicts) ?? []).map((v) => v.alt).filter((x): x is string => typeof x === "string" && !!x).slice(0, 8);
      // An answer with no readable JSON (seen 3 times on 2 Dec) gets one more try instead of costing the page its turn (jsonAnswer).
      const write = (fix?: string[], fixNotes?: string[]) => jsonAnswer(async () => {
        const res = await callClaude({ apiKey: d.anthropicKey!, model: settings.content_model, maxTokens: 8000, cacheSystem: "5m", fetchImpl: d.fetchImpl, timeoutMs: 120_000,
          ...contentPrompt(o, m, { ...ctx, fix, fixNotes, reviewNotes, photoNotes }) });
        await recordCost(d.db, run, "content", "revise:" + key(a), res.metered);
        out.cost_microusd += res.metered.cost_microusd;
        return res;
      }, (raw) => parseContent(raw, { market: m.code, sourceText, setPieces }));
      let page = await write();
      if (page.issues.includes("needs_fix")) {
        const again = await write(page.issues.filter((i) => i !== "needs_fix"), retryNotes(page));
        if (!again.issues.includes("needs_fix") || again.issues.length < page.issues.length) page = again;
      }
      const marks = { revised_for_review: r.reviewed_at, review_revisions: used + 1, review_rules: WRITER_RULES_VERSION };
      if (page.issues.length) {
        // Not clean: the live page stays; the attempt is recorded so the same review is not paid for twice.
        await patchRow(d, run, a, { content: { ...before, ...marks, revision_issues: page.issues } });
        out.still_flagged.push(l.sku); continue;
      }
      const { pending_rewrite: _p, revision_issues: _i, ...kept } = before as Record<string, unknown>;
      const content = { ...kept, ...page, pictures: before.pictures, model: settings.content_model, ...marks, revised_at: new Date().toISOString() };
      const res = await d.db.rpc<{ updated?: number; skipped?: unknown[] } | null>("brain_revise_page_core", { p_store: d.market, p_listing: l.listing_id, p_content: content });
      if (Number(res?.updated ?? 0) === 1) out.revised.push(l.sku);
      else out.skipped.push({ sku: l.sku, reason: "not replaced: " + JSON.stringify(res?.skipped ?? res).slice(0, 200) });
    } catch (e) { out.skipped.push({ sku: l.sku, reason: String(e).slice(0, 200) }); }
  }
  return out;
}
