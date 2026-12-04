// Live smoke test: one cheap real call for each kind of AI answer the brain depends on (research JSON with web search,
// page JSON, the picture check) plus a free look at the batch endpoint. It runs after every brain deploy, once a day
// from the scheduler and from the "Test the AI now" button, so a model or API change that breaks parsing shows up as a
// red line in /admin before the owner pays for a build that fails. Costs a few cents at most; logged as step "smoke".
// Since session 7 it also times what a shopper's browser asks for (the catalogue of every visible store) and reads the
// storefront's own health record, so a slow or failing store is a red line in /admin before a shopper meets it. Free.
import { callClaude, extractJson, jsonAnswer, type Metered } from "./anthropic.ts";
import { parsePictureVerdicts, picturePrompt } from "./bundles.ts";
import { contentPrompt, contentSourceText, parseContent, parseResearch, researchPrompt } from "./prompts.ts";
import type { MarketFacts } from "./markets.ts";
import type { OfferRow } from "./woo-normalize.ts";
import type { Db } from "./db.ts";

export type SmokeCheck = { name: "research" | "page" | "pictures" | "batches" | "storefront"; ok: boolean; detail: string; cost_microusd: number; ms: number };
export type SmokeDeps = { db: Db; m: MarketFacts; anthropicKey: string; researchModel: string; contentModel: string; fetchImpl?: typeof fetch; now?: () => number };

/** A harmless everyday product every market sells; never published. */
export const SMOKE_OFFER: OfferRow = {
  store_code: "sa", provider: "taager_api", product_id: 1, variation_id: 0, parent_id: null, product_type: "simple", status: "publish", sku: "SMOKE-TEST",
  title: "منظم أدراج قابل للطي من القماش، 6 قطع", currency: "SAR", price_minor: 4900, regular_price_minor: 4900, sale_price_minor: null,
  stock_status: "instock", stock_quantity: 50, categories: [{ id: 1, name: "تنظيم المنزل" }], attributes: [], images: [], videos: [], meta: {},
  description: "منظم أدراج من القماش غير المنسوج، 6 قطع بمقاسات مختلفة، قابل للطي، لتنظيم الملابس الداخلية والجوارب.", short_description: "", raw: {}, revision: "",
} as unknown as OfferRow;

async function timed(name: SmokeCheck["name"], fn: () => Promise<{ detail: string; metered?: Metered }>, log: (m: Metered) => Promise<void>): Promise<SmokeCheck> {
  const t = Date.now();
  try {
    const r = await fn();
    if (r.metered) await log(r.metered).catch(() => {});
    return { name, ok: true, detail: r.detail, cost_microusd: r.metered?.cost_microusd ?? 0, ms: Date.now() - t };
  } catch (e) {
    const err = e as Error & { metered?: Metered };
    if (err.metered) await log(err.metered).catch(() => {});
    return { name, ok: false, detail: String(err.message ?? e).slice(0, 300), cost_microusd: err.metered?.cost_microusd ?? 0, ms: Date.now() - t };
  }
}
/** Keep the cost of a call whose answer could not be parsed: it was still paid for. */
const paid = <T>(metered: Metered, fn: () => T): T => { try { return fn(); } catch (e) { throw Object.assign(e instanceof Error ? e : Error(String(e)), { metered }); } };

/** A shopper's catalogue read must answer well inside the visitors' 3 s limit. */
export const STOREFRONT_SLOW_MS = 1500;
type ReadHealth = { visible?: boolean; ok?: boolean; serving?: string; products?: number; build_ms?: number | null; last_error?: string | null; failed_24h?: number; last_good_served_24h?: number };
export async function storefrontCheck(db: Pick<Db, "rpc">, now: () => number): Promise<{ detail: string }> {
  const lines: string[] = [], problems: string[] = [];
  for (const store of ["sa", "ae", "om", "eg", "iq"]) {
    const h = await db.rpc<ReadHealth | null>("public_read_health", { p_store: store });
    if (!h || h.visible !== true) continue;
    const t = now();
    const rows = await db.rpc<unknown[]>("public_catalog", { p_store: store, p_limit: 100, p_offset: 0 });
    const ms = now() - t, n = Array.isArray(rows) ? rows.length : 0;
    lines.push(`${store}: ${n} products in ${ms} ms (${h.serving ?? "?"})`);
    if (!Array.isArray(rows)) problems.push(`${store}: the catalogue did not answer`);
    else if (ms > STOREFRONT_SLOW_MS) problems.push(`${store}: the catalogue took ${ms} ms`);
    // Reads that failed earlier but were all answered from the last good copy are history, not a fault now: visitors saw
    // products. They are reported in the detail and no longer fail the check (4 Dec: two such reads at 20:00 UTC kept
    // the owner page red, "do not start a build", for 24 hours while everything worked).
    const covered = h.ok === false && !h.last_error && (h.failed_24h ?? 0) > 0 && (h.last_good_served_24h ?? 0) >= (h.failed_24h ?? 0) && Array.isArray(rows) && ms <= STOREFRONT_SLOW_MS;
    if (covered) lines.push(`${store}: ${h.failed_24h} read(s) failed in the last 24 hours, all answered from the last good copy`);
    else if (h.ok === false) problems.push(`${store}: ${h.last_error ? "rebuild error: " + h.last_error : (h.failed_24h ?? 0) > 0 ? `${h.failed_24h} visitor reads failed in the last 24 hours` : "the prepared catalogue is old or slow to build"}`);
  }
  if (problems.length) throw Error(problems.join("; "));
  return { detail: lines.length ? lines.join("; ") : "no store is visible to visitors" };
}

export async function runSmoke(d: SmokeDeps, pictureIds: string[]): Promise<{ ok: boolean; checks: SmokeCheck[]; cost_microusd: number }> {
  const log = (m: Metered) => d.db.insert("brain_cost_ledger", { run_id: null, store_code: d.m.code, step: "smoke", item_ref: null, model: m.model,
    input_tokens: m.input_tokens, output_tokens: m.output_tokens, cache_read_tokens: m.cache_read_tokens, cache_write_tokens: m.cache_write_tokens, web_searches: m.web_searches, cost_microusd: m.cost_microusd });
  const at = new Date((d.now ?? Date.now)()).toISOString();
  const offer = { ...SMOKE_OFFER, store_code: d.m.code, currency: d.m.currency };
  const checks = await Promise.all([
    timed("research", async () => {
      const res = await callClaude({ apiKey: d.anthropicKey, model: d.researchModel, maxTokens: 4000, webSearch: { maxUses: 1, country: d.m.country }, fetchImpl: d.fetchImpl, ...researchPrompt(offer, d.m) });
      const parsed = paid(res.metered, () => parseResearch(extractJson(res.text), d.m, res.searchedUrls, at));
      if (!Array.isArray(parsed.listings)) throw Object.assign(Error("research answer has no listings array"), { metered: res.metered });
      return { detail: `${res.metered.web_searches} search, ${parsed.listings.length} prices read, answer parsed`, metered: res.metered };
    }, log),
    timed("page", async () => {
      const ctx = { category: "home" as never, piecesVerified: 6, priceText: "49.00 " + d.m.currency, deliveryText: "paid on delivery", returnsText: "the store's own returns line", research: "", facts: [], buyerQuestions: [] };
      // The page writer as every build uses it: an answer with no readable JSON gets one more try (jsonAnswer). Both tries are logged.
      const spent: Metered[] = [];
      const { page, res } = await jsonAnswer(async () => {
        const r = await callClaude({ apiKey: d.anthropicKey, model: d.contentModel, maxTokens: 8000, fetchImpl: d.fetchImpl, ...contentPrompt(offer, d.m, ctx) });
        spent.push(r.metered); if (spent.length > 1) await log(spent[0]).catch(() => {});
        return r;
      }, (raw, r) => ({ page: paid(r.metered, () => parseContent(raw, { market: d.m.code, sourceText: contentSourceText(offer, ctx) })), res: r }));
      if (page.issues.includes("missing_title") || page.issues.includes("missing_description")) throw Object.assign(Error("page answer has no title or description: " + page.issues.join(", ")), { metered: res.metered });
      return { detail: `page parsed (${res.metered.output_tokens} tokens out${spent.length > 1 ? "; second try after an answer with no JSON" : ""}${page.issues.length ? "; checker notes: " + page.issues.slice(0, 4).join(", ") : ""})`, metered: res.metered };
    }, log),
    timed("pictures", async () => {
      if (pictureIds.length < 2) return { detail: "skipped: no product pictures imported yet" };
      const ids = pictureIds.slice(0, 2);
      const res = await callClaude({ apiKey: d.anthropicKey, model: d.researchModel, maxTokens: 1000, fetchImpl: d.fetchImpl, images: ids.map((id) => `https://media.taager.com/360x360/${id}`), ...picturePrompt(ids) });
      const verdicts = paid(res.metered, () => parsePictureVerdicts(extractJson(res.text), ids));
      if (!verdicts) throw Object.assign(Error("picture answer could not be read"), { metered: res.metered });
      return { detail: `${verdicts.length} pictures sorted`, metered: res.metered };
    }, log),
    timed("batches", async () => {
      const res = await (d.fetchImpl ?? fetch)("https://api.anthropic.com/v1/messages/batches?limit=1", { headers: { "x-api-key": d.anthropicKey, "anthropic-version": "2023-06-01" }, signal: AbortSignal.timeout(20_000) });
      const body = await res.json().catch(() => null) as { data?: unknown } | null;
      if (!res.ok || !Array.isArray(body?.data)) throw Error("batch endpoint answered " + res.status);
      return { detail: "batch endpoint reachable" };
    }, log),
    timed("storefront", () => storefrontCheck(d.db, d.now ?? Date.now), log),
  ]);
  return { ok: checks.every((c) => c.ok), checks, cost_microusd: checks.reduce((s, c) => s + c.cost_microusd, 0) };
}
