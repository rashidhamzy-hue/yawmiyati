// Yawmiyati shopping assistant: the paid answers (v2, 29 Nov 2026). OFF for visitors until the owner switches a
// market on in /admin; three independent gates must all be open: the YAWMIYATI_ASSISTANT_AI_ENABLED secret, the
// market's policy row (enabled + a daily dollar budget), and the storefront's public flag.
//   - Answers only from verified facts: this market's published catalogue and approved offers (release-gated RPCs)
//     and the store's own published policies (/api/store-facts/<market>.json on the allow-listed storefront).
//   - Policy questions never reach the model: the browser answers them from the same published text, free and exact.
//   - Every paid call reserves its worst-case cost first: against $1 a day for all five stores together and against the
//     market's own budget (assistant_reserve). A call whose real cost is not known counts at its worst case.
//   - The model never writes a price or a product's name; what else it says is checked (reply-check.ts), and a reply that
//     says more than the store's facts is discarded: the shopper keeps the free answer.
//   - Names, phones, e-mails and order numbers are taken out before anything is sent to the model (withoutPerson).
//   - Nothing about the visitor is stored. Rate limits live in memory only; logs carry no message text.
import { ASSISTANT_MODELS, buildPrompt, candidatesFor, costMicroUsd, detectIntent, estimateTurnMicroUsd, looksAbusive, MAX_HISTORY, MAX_OUTPUT_TOKENS, MAX_QUESTION,
  parseModelReply, rateLimiter, type AssistantMarket, type AssistantProduct, type AssistantTurn, type StoreFacts } from "../_shared/assistant/core.ts";
import { checkedReply, REPLY_VOICES, type ReplyVoice, withoutPerson } from "../_shared/assistant/reply-check.ts";
import { callerAddress, connectionOf } from "../_shared/order/caller.ts";
import { shownPrice } from "../_shared/pricing/delivered.ts";
import { deliveredOn } from "../_shared/pricing/switch.ts";
import { thinkingFor } from "../_shared/brain/anthropic.ts";
import { ARABIC_VOICE, languageFindings } from "../_shared/brain/language-rules.ts";
/** A paid reply with dialect, banned wording or a spelling fault is thrown away (the shopper gets the free answer). */
// A word that only looks like a feminine address but comes from a product's own name is not an address to the shopper.
const languageProblem = (market: StoreFacts["market"], titles: string, voice: ReplyVoice) => (reply: string) => { const f = languageFindings(reply, market, { address: true }).find((x) => !(x.kind === "dialect" && voice !== "std") && !(x.why.startsWith("feminine") && titles.includes(x.hit))); return f ? f.why + ":" + f.hit : null; };

const MARKETS = new Set(["sa", "ae", "om", "eg", "iq"]);
const MAX_BODY = 9000;
const perMinute = rateLimiter(8, 60_000), perHour = rateLimiter(60, 3_600_000);
const cache = new Map<string, { at: number; value: unknown }>();
async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  const value = await load();
  cache.set(key, { at: Date.now(), value });
  return value;
}
function output(data: unknown, status: number, origin: string | null) {
  const headers: Record<string, string> = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", vary: "Origin" };
  if (origin) headers["access-control-allow-origin"] = origin;
  return new Response(JSON.stringify(data), { status, headers });
}
const sha256 = async (text: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const rec = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown, max: number): v is string => typeof v === "string" && v.length > 0 && v.length <= max;

function parseFacts(raw: unknown, market: string): StoreFacts | null {
  if (!rec(raw) || raw.market !== market) return null;
  for (const k of ["country", "currency", "dialect", "payment", "shipping", "delivery", "returns", "confirmation_call", "tracking"]) if (!str(raw[k], 1200)) return null;
  if (!Number.isInteger(raw.minor_digits) || !Array.isArray(raw.sections)) return null;
  return { market: market as StoreFacts["market"], country: raw.country as string, currency: raw.currency as string, minor_digits: raw.minor_digits as number, dialect: raw.dialect as string,
    payment: raw.payment as string, shipping: raw.shipping as string, delivery: raw.delivery as string, returns: raw.returns as string, confirmation_call: raw.confirmation_call as string, tracking: raw.tracking as string,
    free_delivery: null,
    sections: (raw.sections as unknown[]).filter(rec).filter((s) => str(s.slug, 40) && str(s.name, 80)).slice(0, 12).map((s) => ({ slug: s.slug as string, name: s.name as string })) };
}
function parseProducts(rows: unknown, market: AssistantMarket): AssistantProduct[] {
  if (!Array.isArray(rows)) return [];
  const now = Date.now();
  return rows.filter(rec).filter((r) => str(r.slug, 200) && str(r.title, 500) && typeof r.price_minor === "string" && /^\d+$/.test(r.price_minor))
    .sort((a, b) => (Number(a.rank) || 9999) - (Number(b.rank) || 9999)).map((r) => {
      const sale = Number.isSafeInteger(r.sale_price_minor) && (r.sale_price_minor as number) > 0 && typeof r.sale_ends_at === "string" && Date.parse(r.sale_ends_at) > now;
      return { slug: r.slug as string, title: r.title as string, price_minor: shownPrice(market, sale ? r.sale_price_minor as number : Number(r.price_minor)),
        category: Array.isArray(r.approved_category_slugs) && typeof r.approved_category_slugs[0] === "string" ? r.approved_category_slugs[0] : null,
        offer: r.offer === true, is_bundle: r.kind === "bundle", is_new: r.is_new === true, ...(r.not_featured === true ? { not_featured: true } : {}) };
    });
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  const allowed = (Deno.env.get("YAWMIYATI_ASSISTANT_ALLOWED_ORIGINS") ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  const evalToken = req.headers.get("x-yawmiyati-eval");
  // Browsers must come from an allow-listed storefront. The builder's test path has no browser origin and proves itself with a token.
  if (!evalToken && (!origin || !allowed.includes(origin))) return output({ error: "Origin not allowed" }, 403, null);
  const cors = evalToken ? null : origin;
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { "access-control-allow-origin": origin ?? "", "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type, apikey, authorization", "access-control-max-age": "600", vary: "Origin" } });
  if (req.method !== "POST") return output({ error: "Method not allowed" }, 405, cors);
  let data: Record<string, unknown>;
  try { const raw = await req.text(); if (raw.length > MAX_BODY) return output({ error: "Request too large" }, 413, cors); const body = JSON.parse(raw); if (!rec(body)) throw Error(); data = body; }
  catch { return output({ error: "Invalid JSON" }, 400, cors); }
  const { market, history } = data, message = typeof data.message === "string" ? withoutPerson(data.message) : null;
  if (typeof market !== "string" || !MARKETS.has(market) || typeof message !== "string" || !message.trim() || message.length > MAX_QUESTION || !Array.isArray(history) || history.length > MAX_HISTORY
    || history.some((h) => !rec(h) || (h.role !== "visitor" && h.role !== "assistant") || typeof h.text !== "string" || h.text.length > 900)) return output({ error: "Invalid message" }, 400, cors);
  const voice: ReplyVoice = typeof data.voice === "string" && Object.hasOwn(REPLY_VOICES, data.voice) ? data.voice as ReplyVoice : market as ReplyVoice;
  const turns = (history as AssistantTurn[]).map((h) => ({ role: h.role, text: withoutPerson(h.text) }));
  const page = rec(data.page) && str(data.page.title, 300) ? { title: data.page.title as string } : null;

  // Abuse protection: per-address limits in memory (the address is never written anywhere), and no paid call for
  // injection attempts or for questions the published policies already answer word for word.
  const address = connectionOf(callerAddress(req.headers)) || "unknown";
  if (!perMinute(address) || !perHour(address)) return output({ fallback: true, reason: "rate_limited" }, 429, cors);
  const intent = detectIntent(message);
  if (looksAbusive(message) || !["products", "other", "free_delivery"].includes(intent)) return output({ fallback: true, reason: "answered_locally" }, 200, cors);

  const endpoint = Deno.env.get("SUPABASE_URL"), serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (Deno.env.get("YAWMIYATI_ASSISTANT_AI_ENABLED") !== "true" || !endpoint || !serviceKey || !apiKey) return output({ fallback: true, reason: "not_configured" }, 503, cors);
  const rpc = async (fn: string, body: unknown) => {
    const r = await fetch(new URL("/rest/v1/rpc/" + fn, endpoint), { method: "POST", headers: { apikey: serviceKey, authorization: "Bearer " + serviceKey, "content-type": "application/json" }, body: JSON.stringify(body), redirect: "error", signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw Error("rpc_" + fn + "_" + r.status);
    const text = await r.text();
    return text ? JSON.parse(text) : null;
  };
  let isEval = false;
  try { if (evalToken) { isEval = (await rpc("assistant_eval_allowed", { p_store: market, p_token_sha256: await sha256(evalToken) })) === true; if (!isEval) return output({ error: "Not allowed" }, 403, null); } }
  catch { return output({ fallback: true, reason: "unavailable" }, 503, cors); }

  // Verified facts. A test call may bring its own facts and products (fixtures); visitors never can.
  let facts: StoreFacts | null, products: AssistantProduct[];
  try {
    const storefront = isEval ? (str(data.eval_origin, 200) && allowed.includes(data.eval_origin as string) ? data.eval_origin as string : null) : origin;
    facts = isEval && rec(data.eval_facts) ? parseFacts(data.eval_facts, market)
      : storefront ? await cached("facts:" + storefront + ":" + market, 300_000, async () => parseFacts(await (await fetch(storefront + "/api/store-facts/" + market + ".json", { redirect: "error", signal: AbortSignal.timeout(6000) })).json(), market)) : null;
    if (!facts) return output({ fallback: true, reason: "no_store_facts" }, 503, cors);
    if (isEval && Array.isArray(data.eval_products)) products = parseProducts(data.eval_products, market as AssistantMarket);
    else {
      // The store's version is part of the key: after a change the old products and offers are not looked at again.
      const version = String(await rpc("public_store_version", { p_store: market }).catch(() => "") ?? "");
      products = await cached("catalog:" + market + ":" + version, 120_000, async () => {
        const all: unknown[] = [];
        for (let offset = 0; offset < 300; offset += 100) { const page = await rpc("public_catalog", { p_store: market, p_limit: 100, p_offset: offset }); if (!Array.isArray(page)) break; all.push(...page); if (page.length < 100) break; }
        return parseProducts(all, market as AssistantMarket);
      });
      const offers = await cached("offers:" + market + ":" + version, 120_000, () => rpc("public_store_offers", { p_store: market }).catch(() => null));
      if (!deliveredOn(market as AssistantMarket) && rec(offers) && rec(offers.free_delivery) && Number.isSafeInteger(offers.free_delivery.threshold_minor)) facts = { ...facts, free_delivery: { threshold_minor: offers.free_delivery.threshold_minor as number } };
    }
    if (isEval && rec(data.eval_facts) && rec(data.eval_facts.free_delivery) && Number.isSafeInteger(data.eval_facts.free_delivery.threshold_minor)) facts = { ...facts, free_delivery: { threshold_minor: data.eval_facts.free_delivery.threshold_minor as number } };
  } catch { await rpc("error_note", { p_place: "helper", p_store: market }).catch(() => null); return output({ fallback: true, reason: "facts_unavailable" }, 503, cors); }

  const shortlist = candidatesFor(message + " " + (page?.title ?? ""), products, facts.minor_digits);
  if (!shortlist.length && intent === "products") return output({ fallback: true, reason: "nothing_fits" }, 200, cors);
  const prompt = buildPrompt(facts, shortlist, turns, message, page, voice === "std" ? ARABIC_VOICE : REPLY_VOICES[voice] + (voice === "en" ? "" : " Address the shopper in the general masculine form, never the feminine."));

  // Hard daily budget: reserve the worst case first; settle with the real cost whatever happens next.
  let model = "claude-haiku-5-5", day = "";
  // Reserved at the dearest allowed model's price, so the budget holds whichever model the policy names.
  const reserved = Math.max(...Object.keys(ASSISTANT_MODELS).map((m) => estimateTurnMicroUsd(m, prompt.system.length + prompt.user.length)));
  try {
    const first = await rpc("assistant_reserve", { p_store: market, p_estimate_microusd: reserved, p_eval: isEval });
    if (!rec(first) || first.ok !== true || !str(first.model, 60) || !ASSISTANT_MODELS[first.model as string]) return output({ fallback: true, reason: rec(first) ? String(first.reason ?? "budget") : "budget" }, 200, cors);
    model = first.model as string; day = String(first.day);
  } catch { return output({ fallback: true, reason: "budget_check_failed" }, 503, cors); }
  // Until the bill is known the call costs what was reserved: a call that times out may still be charged.
  let inputTokens = 0, outputTokens = 0, cost = reserved, discarded = true;
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model, max_tokens: MAX_OUTPUT_TOKENS, ...thinkingFor(model, "low"), system: prompt.system, messages: [{ role: "user", content: prompt.user }] }), signal: AbortSignal.timeout(20_000) });
    const body = await res.json().catch(() => null) as { content?: { type: string; text?: string }[]; usage?: { input_tokens?: number; output_tokens?: number } } | null;
    if (body?.usage) { inputTokens = body.usage.input_tokens ?? 0; outputTokens = body.usage.output_tokens ?? 0; cost = costMicroUsd(model, inputTokens, outputTokens); }
    else if (res.status >= 400 && res.status < 500) cost = 0;
    if (!res.ok || !body) return output({ fallback: true, reason: "model_error" }, 200, cors);
    const parsed = parseModelReply((body.content ?? []).filter((b) => b.type === "text").map((b) => b.text ?? "").join(""), shortlist.length);
    if (!parsed) return output({ fallback: true, reason: "unreadable_reply", ...(isEval ? { cost_microusd: cost } : {}) }, 200, cors);
    const check = checkedReply(parsed.reply, { facts, shortlist, all: products, question: [message, ...turns.map((h) => h.text), page?.title ?? ""].join(" "), voice, language: voice === "en" ? undefined : languageProblem(facts.market, shortlist.map((p) => p.title).join(" "), voice) });
    if (!check.ok) return output({ fallback: true, reason: "unverified_reply", ...(isEval ? { detail: check.reason, raw: parsed.reply, cost_microusd: cost } : {}) }, 200, cors);
    discarded = false;
    return output({ reply: check.reply, products: parsed.products.map((n) => shortlist[n - 1].slug), add_to_cart: parsed.add_to_cart ? shortlist[parsed.add_to_cart - 1].slug : null,
      handover: parsed.handover, ...(isEval ? { cost_microusd: cost, input_tokens: inputTokens, output_tokens: outputTokens, model } : {}) }, 200, cors);
  } catch { return output({ fallback: true, reason: "model_unreachable" }, 200, cors); }
  finally {
    try { await rpc("assistant_settle", { p_store: market, p_day: day, p_estimate_microusd: reserved, p_input_tokens: inputTokens, p_output_tokens: outputTokens, p_cost_microusd: cost, p_discarded: discarded }); }
    catch { console.error("assistant_settle_failed", market); }
  }
});
