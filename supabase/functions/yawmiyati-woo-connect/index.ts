// One-click link of a market's hidden WooCommerce connector site (30 Nov 2026).
// WooCommerce's own approval screen (wc-auth) posts the new REST key here as JSON:
//   { key_id, user_id, consumer_key, consumer_secret, key_permissions }
// `user_id` carries the one-time token the owner created in /admin (woo_connect_start, 30 minutes, single use).
// The database checks the token and stores the key in Vault; the site address is fixed per market there.
// Deployed WITHOUT JWT verification (WooCommerce sends none): the token is the proof. Nothing is logged.
const MARKETS = new Set(["sa", "ae", "om", "eg", "iq"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  const ok = (status = 200) => new Response(JSON.stringify({ ok: status === 200 }), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  if (req.method !== "POST") return ok(405);
  const store = new URL(req.url).searchParams.get("store") ?? "";
  if (!MARKETS.has(store)) return ok(400);
  let body: Record<string, unknown>;
  try { const raw = await req.text(); if (raw.length > 4000) return ok(413); body = JSON.parse(raw); } catch { return ok(400); }
  const token = String(body.user_id ?? ""), key = String(body.consumer_key ?? ""), secret = String(body.consumer_secret ?? "");
  const permissions = String(body.key_permissions ?? "").slice(0, 20);
  if (!UUID.test(token) || !/^ck_[0-9a-f]{40}$/.test(key) || !/^cs_[0-9a-f]{40}$/.test(secret)) return ok(400);
  const url = Deno.env.get("SUPABASE_URL"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !service) return ok(503);
  const r = await fetch(url.replace(/\/$/, "") + "/rest/v1/rpc/woo_connect_finish", {
    method: "POST", headers: { apikey: service, authorization: "Bearer " + service, "content-type": "application/json" },
    body: JSON.stringify({ p_store: store, p_token: token, p_key: key, p_secret: secret, p_permissions: permissions }),
  });
  if (!r.ok) return ok(502);
  return (await r.json()) === true ? ok(200) : ok(403);
});
