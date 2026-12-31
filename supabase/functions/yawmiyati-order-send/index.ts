// The resender of orders (docs/handoff/ORDER-NEVER-LOST.md). It opens the safe copy of an order the order site has not confirmed, looks whether the
// site has it already, and sends it if not. It takes no order and changes no price. Two callers, each checked here, because JWT verification is off
// (the scheduler has no user):
//   the scheduler   CRON_SECRET in x-cron-secret, {"action":"tick"}, once a minute while an order is due (order_send_tick)
//   the owner       the signed-in owner's own token, {"action":"names"} {"action":"recall","recall"} (the orders that hold
//                   a recalled product) or {"action":"try"|"stop","store","order"}: the database decides who is an owner
//                   {"action":"customer","store","phone"|"order"} and {"action":"customer_note",...}: the owner's customer page
//                   (needs BLACKLIST_HASH_KEY and CUSTOMER_RECORD_KEY)
// Secrets: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY (Supabase); CRON_SECRET (as in the other functions); ORDER_COPY_KEY
// (_shared/crypto/sealed.ts), and ORDER_COPY_KEY_OLD only during the seven days after a change of the key. Logs hold no order and no person; only the
// answer to "names", for the signed-in owner, holds a name and a phone.
import { BRAND_OWNER_ORIGINS } from "../_shared/brand.ts";
import { sealingKey } from "../_shared/crypto/sealed.ts";
import type { Market } from "../_shared/brain/markets.ts";
import { ownerNotSent, recallPeople, sendDue } from "../_shared/order/send-due.ts";
import { wooConnector } from "../_shared/order/woo-order.ts";
import { ownerCustomer } from "../_shared/customer/owner-page.ts";
import { same, tokenAlive } from "../_shared/owner/auth.ts";
import { vaultWoo } from "../_shared/woo-credentials.ts";

const ALLOWED_ORIGINS = new Set(["https://yawmiyati-storefront-staging.rashid-hamzy.workers.dev", ...BRAND_OWNER_ORIGINS, ...(Deno.env.get("BRAIN_ALLOWED_ORIGINS") ?? "").split(",").map((x) => x.trim()).filter(Boolean)]);
const cors = (origin: string | null): Record<string, string> => (origin && ALLOWED_ORIGINS.has(origin)
  ? { "access-control-allow-origin": origin, "access-control-allow-headers": "authorization, apikey, content-type", "access-control-allow-methods": "POST, OPTIONS", vary: "Origin" } : {});
class Refused extends Error { constructor(public code: string, public status: number) { super(code); } }

Deno.serve(async (req) => {
  const origin = req.headers.get("origin"), env = (k: string) => Deno.env.get(k)?.trim() ?? "";
  const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...cors(origin) } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const cron = req.headers.get("x-cron-secret"), jwt = req.headers.get("authorization") ?? "";
  if (cron !== null ? env("CRON_SECRET").length < 24 || !same(env("CRON_SECRET"), cron) : !tokenAlive(jwt, Date.now())) return json({ error: "unauthorized" }, 401);
  const url = env("SUPABASE_URL").replace(/\/$/, ""), service = env("SUPABASE_SERVICE_ROLE_KEY"), anon = env("SUPABASE_ANON_KEY");
  if (!url || !service || !anon) return json({ error: "server_not_configured" }, 500);
  const ask = async (fn: string, args: Record<string, unknown>, apikey: string, authorization: string) => {
    const r = await fetch(url + "/rest/v1/rpc/" + fn, { method: "POST", redirect: "error", signal: AbortSignal.timeout(10_000), headers: { apikey, authorization, "content-type": "application/json" }, body: JSON.stringify(args) });
    const body = await r.text();
    if (!r.ok) throw r.status === 401 || r.status === 403 ? new Refused("unauthorized", 401) : r.status === 404 ? new Refused("not_ready", 404) : Error("rpc_" + fn + "_" + r.status);
    return body ? JSON.parse(body) : null;
  };
  const deps = { rpc: (fn: string, args: Record<string, unknown>) => ask(fn, args, service, "Bearer " + service), connector: wooConnector((m: Market) => vaultWoo(url, service, m)), keys: [sealingKey(env("ORDER_COPY_KEY")), sealingKey(env("ORDER_COPY_KEY_OLD"))] };
  try {
    if (cron !== null) return json(await sendDue(deps));
    let body: Record<string, unknown>;
    try { const raw = await req.text(), b = JSON.parse(raw.slice(0, 2000)); if (!b || typeof b !== "object" || Array.isArray(b)) throw Error(); body = b; } catch { return json({ error: "invalid_json" }, 400); }
    const asOwner = (fn: string, args: Record<string, unknown>) => ask(fn, args, anon, jwt);
    if (body["action"] === "customer" || body["action"] === "customer_note") {
      // The owner's customer page: one customer for this one answer (_shared/customer/owner-page.ts). The database refuses anybody who is not an owner.
      const hashKey = env("BLACKLIST_HASH_KEY");
      const page = await ownerCustomer({ asOwner: (fn, args) => ask(fn, args, anon, jwt).catch((e) => { throw /_429$/.test(String((e as Error).message)) ? new Refused("too_many_looks", 429) : /_400$/.test(String((e as Error).message)) ? new Refused("bad_request", 400) : e; }),
        hashKey: hashKey.length >= 32 ? hashKey : null, recordKey: sealingKey(env("CUSTOMER_RECORD_KEY")) }, body);
      return page && "error" in page ? json(page, page.error === "no_key" ? 503 : 400) : json(page);
    }
    const said = body["action"] === "recall" ? await recallPeople({ keys: deps.keys, asOwner, woo: (m: Market) => vaultWoo(url, service, m) }, body) : await ownerNotSent({ ...deps, asOwner }, body);
    return said ? json(said) : json({ error: "unknown_action" }, 400);
  } catch (e) {
    if (e instanceof Refused) return json({ error: e.code }, e.status);
    console.error("order_send_failed", e instanceof Error ? e.message.slice(0, 80) : "error");
    await ask("error_note", { p_place: "order_send" }, service, "Bearer " + service).catch(() => null);
    return json({ error: "failed" }, 500);
  }
});
