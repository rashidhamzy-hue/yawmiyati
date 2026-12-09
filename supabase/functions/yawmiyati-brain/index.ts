// Yawmiyati Brain — owner-only control endpoint (verify_jwt = true).
// Actions: test_woo, pick_list, test_ai, start, build_store, step, resume, cancel.
// A started build is advanced on the server (yawmiyati-daily "advance", called by the scheduler every minute): /admin only shows progress.
// Secrets (Supabase Edge Function secrets, never in the browser):
//   ANTHROPIC_API_KEY. The market's WooCommerce key comes from Vault (one-click link, yawmiyati-woo-connect).
import { vaultWoo } from "../_shared/woo-credentials.ts";
import { createDb } from "../_shared/brain/db.ts";
import { isMarket, MARKETS, type Market } from "../_shared/brain/markets.ts";
import { recheckPages, step, wooGet, type WooCreds } from "../_shared/brain/runner.ts";
import { pickListMissing, type PickRow } from "../_shared/learn/woo-site.ts";
import { callClaude, cancelBatch } from "../_shared/brain/anthropic.ts";

const ALLOWED_ORIGINS = new Set([
  "https://yawmiyati-storefront-staging.rashid-hamzy.workers.dev",
  "https://yawmiyati.shop", "https://www.yawmiyati.shop", "https://staging.yawmiyati.shop",
  ...(Deno.env.get("BRAIN_ALLOWED_ORIGINS") ?? "").split(",").map((x) => x.trim()).filter(Boolean),
]);

function cors(origin: string | null): Record<string, string> {
  return origin && ALLOWED_ORIGINS.has(origin)
    ? { "access-control-allow-origin": origin, "access-control-allow-headers": "authorization, apikey, content-type", "access-control-allow-methods": "POST, OPTIONS", vary: "Origin" }
    : {};
}
const json = (data: unknown, status: number, origin: string | null) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...cors(origin) } });

async function wooCreds(url: string, service: string, market: Market): Promise<WooCreds | null> {
  const v = await vaultWoo(url, service, market);
  return v ? { origin: v.url, key: v.key, secret: v.secret } : null;
}

async function isMember(url: string, anon: string, jwt: string, store: string): Promise<boolean> {
  const res = await fetch(url.replace(/\/$/, "") + "/rest/v1/rpc/brain_is_member", {
    method: "POST", headers: { apikey: anon, authorization: jwt, "content-type": "application/json" }, body: JSON.stringify({ p_store: store }),
    signal: AbortSignal.timeout(8000),
  });
  return res.ok && (await res.json()) === true;
}

/** Start the server-side runner for a build without waiting for the next scheduled minute. Best effort. */
function kickRunner(url: string, store: string, runId: string) {
  const secret = Deno.env.get("CRON_SECRET") ?? "";
  if (secret.length < 24) return;
  const p = fetch(url.replace(/\/$/, "") + "/functions/v1/yawmiyati-daily", { method: "POST", headers: { "content-type": "application/json", "x-cron-secret": secret },
    body: JSON.stringify({ store, action: "advance", run_id: runId }), signal: AbortSignal.timeout(150_000) }).then((r) => r.body?.cancel()).catch(() => {});
  (globalThis as { EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void } }).EdgeRuntime?.waitUntil?.(p);
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405, origin);
  const url = Deno.env.get("SUPABASE_URL"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), anon = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !service || !anon) return json({ error: "server_not_configured" }, 500, origin);
  let body: { action?: string; store?: string; run_id?: string; count?: number; product_ids?: number[] };
  try { body = await req.json(); } catch { return json({ error: "invalid_json" }, 400, origin); }
  const store = body.store;
  if (!isMarket(store)) return json({ error: "invalid_store" }, 400, origin);
  const jwt = req.headers.get("authorization") ?? "";
  if (!(await isMember(url, anon, jwt, store))) return json({ error: "forbidden" }, 403, origin);
  const db = createDb(url, service);
  const anthropicKey = Deno.env.get("ANTHROPIC_API_KEY") ?? null;
  const woo = await wooCreds(url, service, store);
  try {
    switch (body.action) {
      case "test_woo": {
        if (!woo) return json({ ok: false, error: `missing secrets WOO_${store.toUpperCase()}_URL / _KEY / _SECRET` }, 200, origin);
        const products = await wooGet(woo, "products?per_page=1");
        const currency = await wooGet(woo, "settings/general/woocommerce_currency").catch(() => null);
        return json({ ok: true, products_total: products.total, currency: (currency?.body as { value?: string } | null)?.value ?? null,
          expected_currency: MARKETS[store].currency }, 200, origin);
      }
      case "pick_list": {
        // "Taager add all" (9 Dec 2026): only the store's products not yet on its order site; the full list if the site cannot be read.
        const res = await fetch(url.replace(/\/$/, "") + "/rest/v1/rpc/owner_store_taager_ids", { method: "POST",
          headers: { apikey: anon, authorization: jwt, "content-type": "application/json" }, body: JSON.stringify({ p_store: store }), signal: AbortSignal.timeout(15000) });
        if (!res.ok) return json({ error: "store_products_unreadable" }, 502, origin);
        const ids = ((await res.json()) as number[] | null ?? []).filter((x) => Number.isSafeInteger(x) && x > 0);
        const rows: PickRow[] = [];
        for (let i = 0; i < ids.length; i += 150) {
          const part = await db.select<{ taager_product_id: number; sku: string | null }>("brain_listings",
            `select=taager_product_id,sku&store_code=eq.${store}&taager_product_id=in.(${ids.slice(i, i + 150).join(",")})`);
          for (const r of part) rows.push({ id: Number(r.taager_product_id), sku: r.sku });
        }
        for (const id of ids) if (!rows.some((r) => r.id === id)) rows.push({ id, sku: null });
        return json(await pickListMissing(woo, rows), 200, origin);
      }
      case "test_ai": {
        if (!anthropicKey) return json({ ok: false, error: "missing secret ANTHROPIC_API_KEY" }, 200, origin);
        const res = await callClaude({ apiKey: anthropicKey, model: "claude-haiku-5-5", system: "Reply with the single word OK.", user: "ping", maxTokens: 5 });
        return json({ ok: /ok/i.test(res.text), cost_microusd: res.metered.cost_microusd }, 200, origin);
      }
      case "build_store":
      case "start": {
        // The imported Taager catalogue is the preferred source; WooCommerce is only needed without it.
        const hasTaager = (await db.select("taager_catalog", `select=sku&market=eq.${store}&limit=1`)).length > 0;
        if (!woo && !hasTaager) return json({ error: `No Taager catalogue imported for this market and missing secrets WOO_${store.toUpperCase()}_URL / _KEY / _SECRET` }, 400, origin);
        if (!anthropicKey) return json({ error: "missing secret ANTHROPIC_API_KEY" }, 400, origin);
        // The owner's AI pause (7 Dec 2026): no new paid build while it is on; /admin also locks the button.
        if (await db.rpc<boolean>("brain_ai_paused", {}).then((v) => v === true, () => true)) return json({ error: "AI is paused until the credit is back: no build was started" }, 409, origin);
        const active = await db.select("brain_runs", `select=id,stage,status&store_code=eq.${store}&status=in.(running,paused_budget)`);
        if (active.length) return json({ run: active[0], note: "already_running" }, 200, origin);
        const b64 = (jwt.replace(/^Bearer\s+/i, "").split(".")[1] ?? "e30").replace(/-/g, "+").replace(/_/g, "/");
        const claims = JSON.parse(atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4)));
        // "Build store → N products": one resumable, idempotent run. Pressing it again while a build is open returns that build;
        // a later build reuses fresh research (14 days) and pages that are still valid, so nothing is paid for twice.
        const count = body.action === "build_store" ? Number(body.count ?? 100) : null;
        if (count !== null && !(Number.isInteger(count) && count >= 1 && count <= 200)) return json({ error: "count must be a whole number from 1 to 200" }, 400, origin);
        const created = await db.insert("brain_runs", { store_code: store, started_by: claims.sub ?? null, ...(count ? { summary: { build: { target: count, ...(Array.isArray(body.product_ids) && body.product_ids.length ? { product_ids: body.product_ids.filter((x) => Number.isSafeInteger(x) && x > 0).slice(0, 50) } : {}) } } } : {}) }, true);
        // The build runs on the server from here on: the first step starts now, the scheduler carries on every minute.
        kickRunner(url, store, (created[0] as { id: string }).id);
        return json({ run: created[0] }, 200, origin);
      }
      case "step": {
        if (!body.run_id) return json({ error: "run_id_required" }, 400, origin);
        const run = await step({ db, market: store, woo, anthropicKey }, body.run_id);
        return json({ run, spent_today_microusd: await db.rpc("brain_spent_today", { p_store: store }) }, 200, origin);
      }
      case "recheck": {
        // Free: the build's pages are read again with today's checker, so a flag that no longer applies stops blocking them.
        if (!body.run_id || !/^[0-9a-f-]{36}$/i.test(body.run_id)) return json({ error: "run_id_required" }, 400, origin);
        return json(await recheckPages({ db, market: store, woo, anthropicKey }, body.run_id), 200, origin);
      }
      case "resume": {
        const rows = await db.patch("brain_runs", `id=eq.${body.run_id}&store_code=eq.${store}&status=eq.paused_budget`, { status: "running", updated_at: new Date().toISOString() });
        if (rows[0] && body.run_id) kickRunner(url, store, body.run_id);
        return json({ run: rows[0] ?? null }, 200, origin);
      }
      case "cancel": {
        const rows = await db.patch("brain_runs", `id=eq.${body.run_id}&store_code=eq.${store}&status=in.(running,paused_budget)`, { status: "cancelled", locked_until: null, finished_at: new Date().toISOString() });
        // Batches still with the AI are stopped too, so a cancelled build stops costing money.
        const cur = (rows[0] as { cursor?: { rb?: { batches?: { id: string }[] }; cb?: { batches?: { id: string }[] } } } | undefined)?.cursor;
        if (anthropicKey) for (const b of [...(cur?.rb?.batches ?? []), ...(cur?.cb?.batches ?? [])]) await cancelBatch(anthropicKey, b.id);
        return json({ run: rows[0] ?? null }, 200, origin);
      }
      default:
        return json({ error: "unknown_action" }, 400, origin);
    }
  } catch (e) {
    return json({ error: String(e).slice(0, 400) }, 500, origin);
  }
});
