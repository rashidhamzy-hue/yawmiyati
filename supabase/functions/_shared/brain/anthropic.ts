// Minimal Anthropic Messages client for the brain: exact cost metering from
// the usage block, web search as a server tool, and JSON extraction.
// Prices: platform.claude.com/docs/en/about-claude/pricing (checked 30 Nov 2026 and 1 Jan 2027; figures and sources in docs/AI-COSTS.md).
// Rates are micro-USD per million tokens; web search is $10 per 1,000 searches.
// Message Batches API: 50% off input and output tokens, and the cache multipliers stack with it; a web search costs the
// same in a batch as in a direct call.

type Rate = { input: number; output: number; cacheWrite: number; cacheWrite1h: number; cacheRead: number };
const PRICES: Record<string, { base: Rate; longPrompt?: Rate; longPromptOver?: number }> = {
  "claude-haiku-5-5": {
    base: { input: 100_000, output: 500_000, cacheWrite: 125_000, cacheWrite1h: 200_000, cacheRead: 10_000 },
    longPrompt: { input: 500_000, output: 2_500_000, cacheWrite: 625_000, cacheWrite1h: 1_000_000, cacheRead: 50_000 }, longPromptOver: 100_000,
  },
  "claude-sonnet-5-5": { base: { input: 2_000_000, output: 10_000_000, cacheWrite: 2_500_000, cacheWrite1h: 4_000_000, cacheRead: 100_000 } },
  "claude-sonnet-5-6": { base: { input: 2_000_000, output: 10_000_000, cacheWrite: 2_500_000, cacheWrite1h: 4_000_000, cacheRead: 100_000 } },
  "claude-opus-5-5": { base: { input: 4_000_000, output: 20_000_000, cacheWrite: 5_000_000, cacheWrite1h: 8_000_000, cacheRead: 200_000 } },
};
export const WEB_SEARCH_MICROUSD = 10_000;
/** Share of the token price charged by the Message Batches API. */
export const BATCH_TOKEN_SHARE = 0.5;

export type Usage = {
  input_tokens?: number; output_tokens?: number;
  cache_creation_input_tokens?: number; cache_read_input_tokens?: number;
  cache_creation?: { ephemeral_5m_input_tokens?: number; ephemeral_1h_input_tokens?: number };
  server_tool_use?: { web_search_requests?: number };
};
export type Metered = { model: string; input_tokens: number; output_tokens: number; cache_write_tokens: number; cache_read_tokens: number; web_searches: number; cost_microusd: number; batch?: boolean };

export function knownModel(model: string): boolean { return Object.prototype.hasOwnProperty.call(PRICES, model); }

export function costOf(model: string, u: Usage, opts: { batch?: boolean } = {}): Metered {
  const p = PRICES[model];
  if (!p) throw Error("unpriced_model:" + model);
  const input = u.input_tokens ?? 0, output = u.output_tokens ?? 0;
  const cw = u.cache_creation_input_tokens ?? 0, cr = u.cache_read_input_tokens ?? 0;
  const searches = u.server_tool_use?.web_search_requests ?? 0;
  const prompt = input + cw + cr;
  const r = p.longPrompt && p.longPromptOver && prompt > p.longPromptOver ? p.longPrompt : p.base;
  // A one-hour cache write costs more than a five-minute one; the usage block says how many tokens went to each.
  const cw1h = Math.min(cw, u.cache_creation?.ephemeral_1h_input_tokens ?? 0);
  const tokenCost = (input * r.input + output * r.output + (cw - cw1h) * r.cacheWrite + cw1h * r.cacheWrite1h + cr * r.cacheRead) / 1_000_000;
  return { model, input_tokens: input, output_tokens: output, cache_write_tokens: cw, cache_read_tokens: cr, web_searches: searches,
    cost_microusd: Math.ceil(tokenCost * (opts.batch ? BATCH_TOKEN_SHARE : 1)) + searches * WEB_SEARCH_MICROUSD, ...(opts.batch ? { batch: true } : {}) };
}

export function addMetered(a: Metered, b: Metered): Metered {
  return { model: a.model, input_tokens: a.input_tokens + b.input_tokens, output_tokens: a.output_tokens + b.output_tokens,
    cache_write_tokens: a.cache_write_tokens + b.cache_write_tokens, cache_read_tokens: a.cache_read_tokens + b.cache_read_tokens,
    web_searches: a.web_searches + b.web_searches, cost_microusd: a.cost_microusd + b.cost_microusd };
}

/** Worst-case cost of one call, for the budget gate before spending. */
export function estimateMax(model: string, promptTokens: number, maxOutput: number, maxSearches: number, searchResultTokens = 9000, batch = false): number {
  return costOf(model, { input_tokens: promptTokens + maxSearches * searchResultTokens, output_tokens: maxOutput,
    server_tool_use: { web_search_requests: maxSearches } }, { batch }).cost_microusd;
}

type Block = { type: string; text?: string; content?: unknown; [k: string]: unknown };
export type CallResult = { text: string; blocks: Block[]; metered: Metered; stop_reason: string; searchedUrls: string[] };

/**
 * Thinking control for the current models (29 Nov 2026). Thinking counts toward max_tokens: with the defaults, research and
 * page calls spent their whole budget thinking and returned no JSON. These calls ask for a JSON answer, so:
 * Haiku: thinking off (allowed at high effort or below). Sonnet: "between_tools" (it cannot be disabled; no tools = no thinking).
 * Other models: the API default. Effort defaults to "medium".
 */
export function thinkingFor(model: string, effort: "low" | "medium" | "high" = "medium"): Record<string, unknown> {
  if (/haiku/i.test(model)) return { thinking: { type: "disabled" }, output_config: { effort } };
  if (/sonnet/i.test(model)) return { thinking: { type: "between_tools" }, output_config: { effort } };
  return {};
}
export type MessageOpts = {
  model: string; system: string; user: string; maxTokens: number;
  webSearch?: { maxUses: number; country: string }; effort?: "low" | "medium" | "high";
  /** Pictures (https URLs) placed before the text, for classification only. */
  images?: string[];
  /**
   * Cache the system prompt (the long, fixed part of research and page prompts). "1h" for batches, which can take longer
   * than five minutes. Prompts under the model's minimum (512 tokens on the current models) are simply not cached.
   */
  cacheSystem?: "5m" | "1h";
};
/** Countries the web search tool accepts as the searcher's location; checked live (Saudi works; AE, OM, EG, IQ are refused). */
export const SEARCH_LOCATION_COUNTRIES: ReadonlySet<string> = new Set(["SA"]);
/** The Messages API request body for one call: the same body goes to a direct call or into a batch. */
export function messageParams(opts: MessageOpts, messages?: { role: string; content: unknown }[]): Record<string, unknown> {
  // The search tool refuses a location in a country it does not serve ("Country code OM is not supported", 6 Dec 2026:
  // every UAE, Oman, Egypt and Iraq research request failed on it). There the prompt names the country and its shops instead.
  const located = opts.webSearch && SEARCH_LOCATION_COUNTRIES.has(opts.webSearch.country);
  const tools = opts.webSearch ? [{ type: "web_search_20250305", name: "web_search", max_uses: opts.webSearch.maxUses,
    ...(located ? { user_location: { type: "approximate", country: opts.webSearch.country } } : {}) }] : undefined;
  const first: unknown = opts.images?.length
    ? [...opts.images.map((url) => ({ type: "image", source: { type: "url", url } })), { type: "text", text: opts.user }] : opts.user;
  const system: unknown = opts.cacheSystem
    ? [{ type: "text", text: opts.system, cache_control: { type: "ephemeral", ...(opts.cacheSystem === "1h" ? { ttl: "1h" } : {}) } }] : opts.system;
  // No temperature: the current Claude models reject it ("`temperature` is deprecated for this model", 29 Nov 2026).
  return { model: opts.model, max_tokens: opts.maxTokens, system, messages: messages ?? [{ role: "user", content: first }],
    ...(tools ? { tools } : {}), ...thinkingFor(opts.model, opts.effort) };
}
/** Text and searched pages of one finished message (direct or from a batch). */
export function readMessage(model: string, message: { content?: Block[]; usage?: Usage; stop_reason?: string }, opts: { batch?: boolean } = {}): CallResult {
  const blocks = message.content ?? [];
  const text = blocks.filter((b) => b.type === "text").map((b) => b.text ?? "").join("");
  const searchedUrls = blocks.filter((b) => b.type === "web_search_tool_result" && Array.isArray(b.content))
    .flatMap((b) => (b.content as { url?: string }[]).map((r) => r.url).filter((u): u is string => typeof u === "string"));
  return { text, blocks, metered: costOf(model, message.usage ?? {}, opts), stop_reason: message.stop_reason ?? "", searchedUrls };
}

export async function callClaude(opts: MessageOpts & {
  apiKey: string; temperature?: number; fetchImpl?: typeof fetch; timeoutMs?: number;
  /** Earlier turns to continue from (a batch answer that paused before finishing). */
  resume?: { role: string; content: unknown }[];
}): Promise<CallResult> {
  const f = opts.fetchImpl ?? fetch;
  let messages = (messageParams(opts).messages as { role: string; content: unknown }[]).concat(opts.resume ?? []);
  let metered: Metered = costOf(opts.model, {});
  const blocks: Block[] = [];
  let stop = "";
  // Long server-tool turns may pause; continue at most twice.
  for (let turn = 0; turn < 3; turn++) {
    const res = await f("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": opts.apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify(messageParams(opts, messages)),
      // Callers may still pass a temperature; it is ignored.
      signal: AbortSignal.timeout(opts.timeoutMs ?? 90_000),
    });
    const body = await res.json().catch(() => null) as { content?: Block[]; usage?: Usage; stop_reason?: string; error?: { message?: string } } | null;
    if (!res.ok || !body) throw Error("anthropic_http_" + res.status + (body?.error?.message ? ": " + body.error.message.slice(0, 200) : ""));
    metered = addMetered(metered, costOf(opts.model, body.usage ?? {}));
    const content = body.content ?? [];
    blocks.push(...content);
    stop = body.stop_reason ?? "";
    if (stop !== "pause_turn") break;
    messages = [...messages, { role: "assistant", content }];
  }
  const text = blocks.filter((b) => b.type === "text").map((b) => b.text ?? "").join("");
  const searchedUrls = blocks.filter((b) => b.type === "web_search_tool_result" && Array.isArray(b.content))
    .flatMap((b) => (b.content as { url?: string }[]).map((r) => r.url).filter((u): u is string => typeof u === "string"));
  return { text, blocks, metered, stop_reason: stop, searchedUrls };
}

/**
 * A model answer that is ALMOST JSON, made readable: a trailing comma dropped, and an answer that stops before its
 * closing brackets (cut off at the token limit) closed at the last complete value. Returns null when nothing can be
 * saved. The fields a cut-off answer lacks are then reported by the parser of that answer (a page with no FAQ is a
 * draft that gets its one rewrite), which is better than losing the whole answer.
 */
export function repairJson(raw: string): unknown | null {
  const start = raw.indexOf("{");
  if (start < 0) return null;
  const text = raw.slice(start).replace(/```\s*$/, "");
  // Positions where the text could be cut and closed: after every complete value at any depth.
  const stack: string[] = [], cuts: { at: number; close: string }[] = [];
  let inString = false, escaped = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inString) { if (escaped) escaped = false; else if (ch === "\\") escaped = true; else if (ch === '"') inString = false; continue; }
    if (ch === '"') inString = true;
    else if (ch === "{") stack.push("}");
    else if (ch === "[") stack.push("]");
    else if (ch === "}" || ch === "]") { stack.pop(); if (!stack.length) { cuts.push({ at: i + 1, close: "" }); break; } }
    else if (ch === ",") cuts.push({ at: i, close: [...stack].reverse().join("") });
  }
  const tidy = (t: string) => t.replace(/,(\s*[}\]])/g, "$1");
  for (const c of cuts.reverse().slice(0, 40)) { try { return JSON.parse(tidy(text.slice(0, c.at) + c.close)); } catch { /* an earlier cut */ } }
  return null;
}
/** The last JSON object in the model's text (```json fenced or bare); an almost-JSON answer is repaired (repairJson). */
export function extractJson(text: string): unknown {
  const fenced = [...text.matchAll(/```(?:json)?\s*([\s\S]*?)```/g)].map((m) => m[1]);
  const candidates = fenced.length ? fenced.reverse() : [];
  const start = text.indexOf("{"), end = text.lastIndexOf("}");
  if (start >= 0 && end > start) candidates.push(text.slice(start, end + 1));
  for (const c of candidates) { try { return JSON.parse(c.trim()); } catch { /* next */ } }
  const repaired = repairJson(text);
  if (repaired !== null && typeof repaired === "object") return repaired;
  throw Error("no_json_in_model_output");
}
/**
 * Ask, read the JSON, and ask ONCE more when the answer carries no readable JSON (3 Dec 2026: the smoke test's page
 * check failed on exactly that, and a build lost a page to it). Every page writer goes through here. `ask` records
 * its own cost, so both tries are paid for in the ledger. Any other error is thrown as it is.
 */
export async function jsonAnswer<T>(ask: () => Promise<CallResult>, read: (raw: unknown, res: CallResult) => T, tries = 2): Promise<T> {
  let last: unknown = Error("no_json_in_model_output");
  for (let i = 0; i < tries; i++) {
    const res = await ask();
    let raw: unknown;
    try { raw = extractJson(res.text); } catch (e) { last = Object.assign(e instanceof Error ? e : Error(String(e)), { metered: res.metered }); continue; }
    return read(raw, res);
  }
  throw last;
}

// ---------------- Message Batches API ----------------
// Research and page writing wait for no one, so they go through batches: half the token price, same answers.
// A build submits its requests, saves the batch id, and reads the results in a later scheduled call.
export type BatchRequest = { custom_id: string; params: Record<string, unknown> };
export type BatchStatus = { id: string; processing_status: "in_progress" | "canceling" | "ended"; results_url: string | null;
  request_counts: { processing: number; succeeded: number; errored: number; canceled: number; expired: number }; created_at?: string };
export type BatchLine = { custom_id: string; result: { type: "succeeded" | "errored" | "canceled" | "expired"; message?: { content?: Block[]; usage?: Usage; stop_reason?: string; model?: string }; error?: unknown } };
const batchHeaders = (apiKey: string) => ({ "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" });
/** A custom_id the API accepts (letters, digits, _ and -, at most 64). */
export const batchId = (kind: string, productId: number, variationId: number) => `${kind}_${productId}_${variationId}`;
export function parseBatchId(id: string): { kind: string; product_id: number; variation_id: number } | null {
  const m = /^([a-z]+)_(\d+)_(\d+)$/.exec(id);
  return m ? { kind: m[1], product_id: Number(m[2]), variation_id: Number(m[3]) } : null;
}
export async function createBatch(apiKey: string, requests: BatchRequest[], f: typeof fetch = fetch): Promise<BatchStatus> {
  if (!requests.length) throw Error("empty_batch");
  const res = await f("https://api.anthropic.com/v1/messages/batches", { method: "POST", headers: batchHeaders(apiKey), body: JSON.stringify({ requests }), signal: AbortSignal.timeout(60_000) });
  const body = await res.json().catch(() => null) as (BatchStatus & { error?: { message?: string } }) | null;
  if (!res.ok || !body?.id) throw Error("anthropic_batch_http_" + res.status + (body?.error?.message ? ": " + body.error.message.slice(0, 200) : ""));
  return body;
}
export async function getBatch(apiKey: string, id: string, f: typeof fetch = fetch): Promise<BatchStatus> {
  const res = await f("https://api.anthropic.com/v1/messages/batches/" + encodeURIComponent(id), { headers: batchHeaders(apiKey), signal: AbortSignal.timeout(30_000) });
  const body = await res.json().catch(() => null) as (BatchStatus & { error?: { message?: string } }) | null;
  if (!res.ok || !body?.id) throw Error("anthropic_batch_http_" + res.status + (body?.error?.message ? ": " + body.error.message.slice(0, 200) : ""));
  return body;
}
/** Every result line of an ended batch (order is not the order of submission: match by custom_id). */
export async function batchResults(apiKey: string, id: string, f: typeof fetch = fetch): Promise<BatchLine[]> {
  const res = await f("https://api.anthropic.com/v1/messages/batches/" + encodeURIComponent(id) + "/results", { headers: batchHeaders(apiKey), signal: AbortSignal.timeout(60_000) });
  const text = await res.text();
  if (!res.ok) throw Error("anthropic_batch_http_" + res.status + ": " + text.slice(0, 200));
  const out: BatchLine[] = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    try { const row = JSON.parse(line) as BatchLine; if (typeof row?.custom_id === "string" && row.result) out.push(row); } catch { /* a broken line is a missing result: its product is retried */ }
  }
  return out;
}
/** Stop a batch that is no longer wanted (a cancelled build). Requests already answered are still billed by Anthropic. */
export async function cancelBatch(apiKey: string, id: string, f: typeof fetch = fetch): Promise<boolean> {
  try {
    const res = await f("https://api.anthropic.com/v1/messages/batches/" + encodeURIComponent(id) + "/cancel", { method: "POST", headers: batchHeaders(apiKey), signal: AbortSignal.timeout(20_000) });
    await res.body?.cancel();
    return res.ok;
  } catch { return false; }
}
