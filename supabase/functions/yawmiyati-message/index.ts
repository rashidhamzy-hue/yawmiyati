// The customer's message form, in all five stores (docs/handoff/OWNER-CHANNEL-2026-12-27.md). OFF until the owner switches
// it on in the admin page: before that the database answers "off" and nothing is kept.
// Secrets: BLACKLIST_HASH_KEY (the key of every one-way hash), TURNSTILE_SECRET_KEY (the robot check, robot-check.ts), YAWMIYATI_ALLOWED_ORIGINS (defaults below).
// Deployed with JWT verification on: the storefront calls it with the project's publishable key, like the order form.
import { BRAND_ORIGIN, BRAND_WWW_HOST } from "../_shared/brand.ts";
import { createDb } from "../_shared/brain/db.ts";
import { callerAddress, connectionOf } from "../_shared/order/caller.ts";
import { saveCustomerMessage } from "../_shared/channel/customer-form.ts";

const DEFAULT_ORIGINS = [BRAND_ORIGIN, "https://" + BRAND_WWW_HOST, "https://yawmiyati-storefront-staging.rashid-hamzy.workers.dev"];
const hits = new Map<string, number[]>();
/** At most 40 attempts a minute per connection (a whole mobile network can be behind one), in memory only; the other limits are in the database. */
function allowed(address: string, now = Date.now()) {
  const recent = (hits.get(address) ?? []).filter((t) => now - t < 60_000); recent.push(now); hits.set(address, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length <= 40;
}
Deno.serve(async (req) => {
  const set = (Deno.env.get("YAWMIYATI_ALLOWED_ORIGINS") ?? "").split(",").map((s) => s.trim()).filter(Boolean), origin = req.headers.get("origin"), list = set.length ? set : DEFAULT_ORIGINS, ok = !!origin && list.includes(origin);
  const headers: Record<string, string> = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", vary: "origin", ...(ok ? { "access-control-allow-origin": origin! } : {}) };
  const json = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers });
  if (req.method === "OPTIONS") return new Response(null, { status: ok ? 204 : 403, headers: { ...headers, "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type, apikey, authorization", "access-control-max-age": "600" } });
  if (!ok) return json({ status: "invalid" }, 403);
  if (req.method !== "POST") return json({ status: "invalid" }, 405);
  const address = callerAddress(req.headers); if (!allowed(connectionOf(address))) return json({ status: "limited" }, 429);
  let input: unknown;
  try { const raw = await req.text(); if (raw.length > 12_000) return json({ status: "invalid", field: "message" }, 413); input = JSON.parse(raw); } catch { return json({ status: "invalid" }, 400); }
  const url = Deno.env.get("SUPABASE_URL"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), key = Deno.env.get("BLACKLIST_HASH_KEY") ?? "";
  if (!url || !service) return json({ status: "try_again" }, 503);
  const db = createDb(url, service), answer = await saveCustomerMessage(input, { rpc: (fn, args) => db.rpc(fn, args), hashKey: key.length >= 32 ? key : null, address,
    robot: { secret: Deno.env.get("TURNSTILE_SECRET_KEY") || null, hosts: list.map((o) => new URL(o).hostname) } });
  if (answer.http >= 500) await db.rpc("error_note", { p_place: "message" }).catch(() => null);
  return json(answer.body, answer.http);
});
