// Yawmiyati order endpoint (gate G3): one POST per cash-on-delivery order attempt from the storefront's order form.
// It does nothing until the owner switches order submission on for a market (stores.checkout_enabled, his decision
// alone): before that every request is answered "checkout_off" and nothing is read, kept or sent.
// Secrets (Supabase function secrets, never in the repository):
//   SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY   provided by Supabase
//   BLACKLIST_HASH_KEY                         key of the one-way phone hash (shared with the daily loop)
//   WOO_<MARKET>_URL / _KEY / _SECRET          the market's back-office order system; absent = orders are not accepted
//   YAWMIYATI_ALLOWED_ORIGINS                  comma-separated storefront origins allowed to call (defaults below)
// Deployed with JWT verification on: the storefront calls it with the project's publishable key, like the catalogue.
import type { Market } from "../_shared/brain/markets.ts";
import { submitOrder } from "../_shared/order/submit.ts";
import { wooConnector } from "../_shared/order/woo-order.ts";

const DEFAULT_ORIGINS = ["https://yawmiyati.shop", "https://www.yawmiyati.shop", "https://yawmiyati-storefront-staging.rashid-hamzy.workers.dev"];
const MAX_BODY = 8000;
const hits = new Map<string, number[]>();
/** At most 6 attempts a minute per caller, counted in memory only. */
function allowed(caller: string, now = Date.now()) {
  const recent = (hits.get(caller) ?? []).filter((t) => now - t < 60_000);
  recent.push(now); hits.set(caller, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length <= 6;
}

Deno.serve(async (req) => {
  const origins = (Deno.env.get("YAWMIYATI_ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const list = origins.length ? origins : DEFAULT_ORIGINS, origin = req.headers.get("origin");
  const ok = !!origin && list.includes(origin);
  const headers: Record<string, string> = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", vary: "origin", ...(ok ? { "access-control-allow-origin": origin! } : {}) };
  const json = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers });
  if (req.method === "OPTIONS") return new Response(null, { status: ok ? 204 : 403, headers: { ...headers, "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type, apikey, authorization", "access-control-max-age": "600" } });
  if (!ok) return json({ status: "invalid" }, 403);
  if (req.method !== "POST") return json({ status: "invalid" }, 405);
  let input: unknown;
  try { const raw = await req.text(); if (raw.length > MAX_BODY) return json({ status: "invalid" }, 413); input = JSON.parse(raw); } catch { return json({ status: "invalid" }, 400); }

  const url = Deno.env.get("SUPABASE_URL"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), key = Deno.env.get("BLACKLIST_HASH_KEY") ?? "";
  if (!url || !service) return json({ status: "try_again", reason: "not_configured" }, 503);
  const address = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  const caller = address + "|" + (req.headers.get("user-agent") ?? "").slice(0, 200);
  if (!allowed(caller)) return json({ status: "try_again", reason: "rate_limited" }, 429);
  const rpc = async (fn: string, args: Record<string, unknown>) => {
    const r = await fetch(new URL("/rest/v1/rpc/" + fn, url), { method: "POST", redirect: "error", signal: AbortSignal.timeout(10000),
      headers: { apikey: service, authorization: "Bearer " + service, "content-type": "application/json" }, body: JSON.stringify(args) });
    const body = await r.text();
    if (!r.ok) throw Error(body.includes("checkout_off") ? "checkout_off" : "rpc_" + fn + "_" + r.status);
    return body ? JSON.parse(body) : null;
  };
  const connector = wooConnector((m: Market) => {
    const p = "WOO_" + m.toUpperCase() + "_", u = Deno.env.get(p + "URL"), k = Deno.env.get(p + "KEY"), s = Deno.env.get(p + "SECRET");
    return u && k && s ? { url: u, key: k, secret: s } : null;
  });
  try {
    const result = await submitOrder(input, { rpc, connector, hashKey: key.length >= 32 ? key : null, caller });
    return json(result.body, result.http);
  } catch { return json({ status: "try_again", reason: "unavailable" }, 503); }
});
