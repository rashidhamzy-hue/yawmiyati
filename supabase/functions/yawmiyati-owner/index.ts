// What the owner's pages /admin/analytics and /admin/products read (docs/handoff/ADMIN-PAGES-2026-12-27.md), and the one
// place that sends the order alert. READ-ONLY for the owner: it saves nothing but its own kept analytics answer.
// Deployed with JWT verification off because the scheduler that asks for the alert has no user; every request is checked
// here. The owner's reads run with the owner's own token: the database refuses anybody who is not an owner of the store.
// Secrets (Supabase Edge Function secrets, never in the browser or the repository):
//   POSTHOG_PERSONAL_API_KEY, POSTHOG_PROJECT_ID, POSTHOG_HOST   as in yawmiyati-daily; absent = visits "not connected"
//   CRON_SECRET                                                  shared with the scheduler, for the alert only
//   ALERT_EMAIL_API_KEY, ALERT_EMAIL_FROM                        a Yawmiyati e-mail sender; absent = no alert is sent
import { BRAND_OWNER_ORIGINS } from "../_shared/brand.ts";
import { createDb } from "../_shared/brain/db.ts";
import { analytics, exportCsv, levels, masterAsk, masterExam, OwnerError, product, products, sendAlerts, sources, type OwnerDeps, type Rpc } from "../_shared/owner/handler.ts";
import { same, tokenAlive } from "../_shared/owner/auth.ts";

const ALLOWED_ORIGINS = new Set([
  "https://yawmiyati-storefront-staging.rashid-hamzy.workers.dev",
  ...BRAND_OWNER_ORIGINS,
  ...(Deno.env.get("BRAIN_ALLOWED_ORIGINS") ?? "").split(",").map((x) => x.trim()).filter(Boolean),
]);
const cors = (origin: string | null): Record<string, string> => (origin && ALLOWED_ORIGINS.has(origin)
  ? { "access-control-allow-origin": origin, "access-control-allow-headers": "authorization, apikey, content-type", "access-control-allow-methods": "POST, OPTIONS", vary: "Origin" } : {});

/** The database, as the signed-in owner. */
const ownerRpc = (url: string, anon: string, jwt: string): Rpc => async <T>(fn: string, args: Record<string, unknown>) => {
  const res = await fetch(url.replace(/\/$/, "") + "/rest/v1/rpc/" + fn, { method: "POST", headers: { apikey: anon, authorization: jwt, "content-type": "application/json" }, body: JSON.stringify(args), signal: AbortSignal.timeout(25_000) });
  if (res.status === 401 || res.status === 403) throw new OwnerError("unauthorized", 401);
  if (res.status === 404) throw new OwnerError("not_ready", 404);
  if (!res.ok) throw new OwnerError("database_error", 502);
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
};

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...cors(origin) } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL"), anon = Deno.env.get("SUPABASE_ANON_KEY"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return json({ error: "server_not_configured" }, 500);
  let body: Record<string, unknown>;
  try { const b = await req.json(); if (!b || typeof b !== "object" || Array.isArray(b)) throw Error(); body = b; } catch { return json({ error: "invalid_json" }, 400); }
  try {
    if (body["action"] === "alert_send") {
      const secret = Deno.env.get("CRON_SECRET") ?? "";
      if (secret.length < 24 || !same(secret, req.headers.get("x-cron-secret") ?? "")) return json({ error: "unauthorized" }, 401);
      const db = createDb(url, service);
      return json(await sendAlerts({ rpc: (fn, args) => db.rpc(fn, args), apiKey: Deno.env.get("ALERT_EMAIL_API_KEY") ?? "", from: Deno.env.get("ALERT_EMAIL_FROM") ?? "" }));
    }
    const jwt = req.headers.get("authorization") ?? "";
    if (!tokenAlive(jwt, Date.now())) return json({ error: "unauthorized" }, 401);
    const key = Deno.env.get("POSTHOG_PERSONAL_API_KEY"), project = Deno.env.get("POSTHOG_PROJECT_ID");
    const deps: OwnerDeps = { rpc: ownerRpc(url, anon, jwt), userKey: jwt, now: () => Date.now(), posthog: key && project ? { apiKey: key, projectId: project, host: Deno.env.get("POSTHOG_HOST") || "https://us.posthog.com" } : null };
    if (body["action"] === "analytics") return json(await analytics(deps, body));
    if (body["action"] === "sources") return json(await sources(deps, body));
    if (body["action"] === "products") return json(await products(deps, body));
    if (body["action"] === "ad_levels") return json(await levels(deps));
    if (body["action"] === "master_ask") return json(await masterAsk({ ...deps, aiKey: Deno.env.get("ANTHROPIC_API_KEY") ?? null }, body));
    if (body["action"] === "master_exam") return json(await masterExam({ ...deps, aiKey: Deno.env.get("ANTHROPIC_API_KEY") ?? null }, body));
    if (body["action"] === "product") return json(await product(deps, body));
    // Can an alert be sent at all? Yes or no only.
    if (body["action"] === "alert_ready") return json({ sender: !!Deno.env.get("ALERT_EMAIL_API_KEY") && !!Deno.env.get("ALERT_EMAIL_FROM") });
    if (body["action"] === "export") return new Response(await exportCsv(deps, body), { headers: { "content-type": "text/csv; charset=utf-8", "cache-control": "no-store", ...cors(origin) } });
    return json({ error: "unknown_action" }, 400);
  } catch (e) {
    if (e instanceof OwnerError) return json({ error: e.code }, e.status);
    console.error("owner_failed", e instanceof Error ? e.message.slice(0, 120) : "error");
    await createDb(url, service).rpc("error_note", { p_place: "owner" }).catch(() => null);
    return json({ error: "failed" }, 500);
  }
});
