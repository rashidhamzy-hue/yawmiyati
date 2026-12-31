// Yawmiyati order endpoint (gate G3): one POST per cash-on-delivery order attempt from the storefront's order form.
// It does nothing until the owner switches order submission on for a market (stores.checkout_enabled, his decision
// alone): before that every request is answered "checkout_off" and nothing is read, kept or sent.
// Secrets (Supabase function secrets, never in the repository):
//   SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY   provided by Supabase
//   BLACKLIST_HASH_KEY                         key of the one-way phone hash (shared with the daily loop)
//   ORDER_COPY_KEY                             key of the encrypted safe copy (_shared/crypto/sealed.ts), made by the workflow "Order copy key"
//   CUSTOMER_RECORD_KEY                        key of the customer record (_shared/customer/record.ts), made by the workflow "Customer record key"; absent = no record
//   TURNSTILE_SECRET_KEY                       Cloudflare's robot check (robot-check.ts); absent = the check says nothing
//   The market's WooCommerce key comes from Vault (one-click link); absent = orders are not accepted
//   YAWMIYATI_ALLOWED_ORIGINS                  comma-separated storefront origins allowed to call (defaults below)
//   CRON_SECRET                                the watcher's dry order (x-cron-secret, docs/handoff/WATCH.md): no order is ever kept or sent for it
// A second kind of request, {"action":"status"}: one order's status for the customer on any device, by order number AND
// the phone the order was placed with (_shared/order/status-lookup.ts). It reads; it never places or changes an order.
// A third kind, {"action":"mine"}: with the same two, what we hold about her, a tick taken back, or deletion (_shared/customer/take-back.ts).
// A fourth, {"action":"stop","token"}: the stop link of a message to a customer; her tick for messages ends (take-back.ts, stopMessages).
// Deployed with JWT verification on: the storefront calls it with the project's publishable key, like the catalogue.
import { BRAND_ORIGIN, BRAND_WWW_HOST } from "../_shared/brand.ts";
import { sealingKey } from "../_shared/crypto/sealed.ts";
import { vaultWoo } from "../_shared/woo-credentials.ts";
import type { Market } from "../_shared/brain/markets.ts";
import { callLimit, callerAddress } from "../_shared/order/caller.ts";
import { submitOrder } from "../_shared/order/submit.ts";
import { lookupOrderStatus } from "../_shared/order/status-lookup.ts";
import { stopMessages, takeBack } from "../_shared/customer/take-back.ts";
import { wooConnector } from "../_shared/order/woo-order.ts";
import { same } from "../_shared/owner/auth.ts";

// Supabase keeps the function alive for this work after the answer has gone out.
declare const EdgeRuntime: { waitUntil(work: Promise<unknown>): void } | undefined;
const later = typeof EdgeRuntime === "undefined" ? undefined : (work: Promise<unknown>) => EdgeRuntime.waitUntil(work);
const DEFAULT_ORIGINS = [BRAND_ORIGIN, "https://" + BRAND_WWW_HOST, "https://yawmiyati-storefront-staging.rashid-hamzy.workers.dev"];
const MAX_BODY = 8000;
const allowed = callLimit();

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
  const address = callerAddress(req.headers);
  const device = req.headers.get("user-agent") ?? "", caller = address + "|" + device.slice(0, 200);
  // The watcher's dry order proves itself with the scheduler's secret. A wrong secret is never treated as a customer.
  const cron = req.headers.get("x-cron-secret"), known = (Deno.env.get("CRON_SECRET") ?? "").trim();
  if (cron !== null && (known.length < 24 || !same(known, cron))) return json({ status: "invalid" }, 401);
  if (cron === null && !allowed(input, address, device)) return json({ status: "try_again", reason: "rate_limited" }, 429);
  const rpc = async (fn: string, args: Record<string, unknown>) => {
    const r = await fetch(new URL("/rest/v1/rpc/" + fn, url), { method: "POST", redirect: "error", signal: AbortSignal.timeout(10000),
      headers: { apikey: service, authorization: "Bearer " + service, "content-type": "application/json" }, body: JSON.stringify(args) });
    const body = await r.text();
    if (!r.ok) throw Error(body.includes("checkout_off") ? "checkout_off" : "rpc_" + fn + "_" + r.status);
    return body ? JSON.parse(body) : null;
  };
  if (input && typeof input === "object" && (input as { action?: unknown }).action === "status") {
    try {
      const found = await lookupOrderStatus(input, { rpc, hashKey: key.length >= 32 ? key : null, address });
      return json(found.body, found.http);
    } catch { return json({ status: "try_again", reason: "unavailable" }, 503); }
  }
  if (input && typeof input === "object" && (input as { action?: unknown }).action === "mine") {
    try {
      const done = await takeBack(input, { rpc, hashKey: key.length >= 32 ? key : null, address });
      return json(done.body, done.http);
    } catch { return json({ status: "try_again", reason: "unavailable" }, 503); }
  }
  if (input && typeof input === "object" && (input as { action?: unknown }).action === "stop") { const done = await stopMessages(input, { rpc }); return json(done.body, done.http); }
  const connector = wooConnector((m: Market) => vaultWoo(url, service, m));
  // Owner test orders: the request's own bearer token is put to the database as that user. Only a signed-in member of the
  // store's dashboard gets a user id back; the publishable key and any visitor get null.
  const bearer = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  const ownerOf = bearer.split(".").length === 3 && bearer.length < 4096 ? async (m: Market) => {
    const r = await fetch(new URL("/rest/v1/rpc/order_test_owner", url), { method: "POST", redirect: "error", signal: AbortSignal.timeout(8000),
      headers: { apikey: Deno.env.get("SUPABASE_ANON_KEY") ?? service, authorization: "Bearer " + bearer, "content-type": "application/json" }, body: JSON.stringify({ p_store: m }) });
    if (!r.ok) return null;
    const who = await r.json().catch(() => null) as { owner?: unknown; user_id?: unknown; market?: unknown } | null;
    return who && who.owner === true && who.market === m && typeof who.user_id === "string" && /^[0-9a-f-]{36}$/i.test(who.user_id) ? who.user_id : null;
  } : undefined;
  try {
    const result = await submitOrder(input, { rpc, connector, hashKey: key.length >= 32 ? key : null, dry: cron !== null, copyKey: sealingKey(Deno.env.get("ORDER_COPY_KEY")), recordKey: sealingKey(Deno.env.get("CUSTOMER_RECORD_KEY")), ...(later ? { later } : {}), caller, address, ownerOf,
      robot: { secret: Deno.env.get("TURNSTILE_SECRET_KEY") || null, hosts: list.map((o) => new URL(o).hostname) } });
    // Something behind us does not answer: counted, so that the owner hears of it (error_note keeps only how many).
    if (result.http >= 500 && cron === null) await rpc("error_note", { p_place: "order" }).catch(() => null);
    return json(result.body, result.http);
  } catch { await rpc("error_note", { p_place: "order" }).catch(() => null); return json({ status: "try_again", reason: "unavailable" }, 503); }
});
