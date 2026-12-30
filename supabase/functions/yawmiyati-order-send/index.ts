// The resender of orders (docs/handoff/ORDER-NEVER-LOST.md). The scheduler calls it once a minute while an order is due (order_send_tick): it opens the
// safe copy, looks whether the order site has the order already, and sends it if not. It takes no order and changes no price.
//   the scheduler   CRON_SECRET in x-cron-secret, {"action":"tick"}. JWT verification is off because the scheduler has no user.
// Secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (Supabase); CRON_SECRET (as in the other functions); ORDER_COPY_KEY (_shared/crypto/sealed.ts), and
// ORDER_COPY_KEY_OLD only during the seven days after a change of the key. Answers and logs hold numbers only.
import { sealingKey } from "../_shared/crypto/sealed.ts";
import type { Market } from "../_shared/brain/markets.ts";
import { sendDue } from "../_shared/order/send-due.ts";
import { wooConnector } from "../_shared/order/woo-order.ts";
import { same } from "../_shared/owner/auth.ts";
import { vaultWoo } from "../_shared/woo-credentials.ts";

Deno.serve(async (req) => {
  const env = (k: string) => Deno.env.get(k)?.trim() ?? "", json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const cron = req.headers.get("x-cron-secret");
  if (cron === null || env("CRON_SECRET").length < 24 || !same(env("CRON_SECRET"), cron)) return json({ error: "unauthorized" }, 401);
  const url = env("SUPABASE_URL").replace(/\/$/, ""), service = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !service) return json({ error: "server_not_configured" }, 500);
  const rpc = async (fn: string, args: Record<string, unknown>) => {
    const r = await fetch(url + "/rest/v1/rpc/" + fn, { method: "POST", redirect: "error", signal: AbortSignal.timeout(10_000), headers: { apikey: service, authorization: "Bearer " + service, "content-type": "application/json" }, body: JSON.stringify(args) });
    const body = await r.text();
    if (!r.ok) throw Error("rpc_" + fn + "_" + r.status);
    return body ? JSON.parse(body) : null;
  };
  try {
    return json(await sendDue({ rpc, connector: wooConnector((m: Market) => vaultWoo(url, service, m)), keys: [sealingKey(env("ORDER_COPY_KEY")), sealingKey(env("ORDER_COPY_KEY_OLD"))] }));
  } catch (e) {
    console.error("order_send_failed", e instanceof Error ? e.message.slice(0, 80) : "error");
    return json({ error: "failed" }, 500);
  }
});
