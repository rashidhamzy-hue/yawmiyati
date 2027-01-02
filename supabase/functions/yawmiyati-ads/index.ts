// The ads and posts clock (docs/handoff/ADS-SOCIAL-2026-12-28.md). Two callers, no browser: the database scheduler with CRON_SECRET, and a
// Claude session with ADS_SESSION_KEY, which may only read the Creatify plan and report on it (docs/handoff/ADS-CREATIFY.md). It does nothing while the switches in Settings are off, and it cannot let money out: ads_approve() in the
// database does that after the owner's tap. Edge Function secrets (each group may be missing; its platform is then "not connected"):
//   Snapchat  SNAP_CLIENT_ID, SNAP_CLIENT_SECRET, SNAP_REFRESH_TOKEN, SNAP_AD_ACCOUNT, SNAP_ORGANIZATION, SNAP_PROFILE, SNAP_PIXEL (optional)
//   Sales sent back (sales-back.ts)  SNAP_PIXEL + SNAP_CAPI_TOKEN, META_PIXEL + META_CAPI_TOKEN, TIKTOK_PIXEL + TIKTOK_EVENTS_TOKEN
//   Meta      META_ADS_TOKEN, META_AD_ACCOUNT, META_PAGE, META_INSTAGRAM, META_PIXEL
import { readAdForms } from "../_shared/owner/traffic.ts";
import { createDb } from "../_shared/brain/db.ts";
import { same } from "../_shared/owner/auth.ts";
import { meta } from "../_shared/ads/meta.ts";
import { snapchat } from "../_shared/ads/snapchat.ts";
import { poster } from "../_shared/ads/posting.ts";
import { reconcile } from "../_shared/ads/reconcile.ts";
import { sendSalesBack } from "../_shared/ads/sales-back.ts";
import { creatifyPlan, creatifyReport, onTick, type AdsDeps } from "../_shared/ads/run.ts";

Deno.serve(async (req) => {
  const env = (k: string) => Deno.env.get(k)?.trim() ?? "", json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const holds = (k: string, h: string) => env(k).length >= 24 && same(env(k), req.headers.get(h) ?? ""), session = holds("ADS_SESSION_KEY", "x-ads-key");
  if (!session && !holds("CRON_SECRET", "x-cron-secret")) return json({ error: "unauthorized" }, 401);
  const url = env("SUPABASE_URL").replace(/\/$/, ""), service = env("SUPABASE_SERVICE_ROLE_KEY"); if (!url || !service) return json({ error: "server_not_configured" }, 500);
  try {
    const db = createDb(url, service), platforms: AdsDeps["platforms"] = {}, all = (...k: string[]) => k.every((x) => env(x));
    if (all("SNAP_CLIENT_ID", "SNAP_CLIENT_SECRET", "SNAP_REFRESH_TOKEN", "SNAP_AD_ACCOUNT", "SNAP_ORGANIZATION", "SNAP_PROFILE")) {
      const kept = await db.rpc<string | null>("ads_secret_get", {});
      platforms.snapchat = snapchat({ clientId: env("SNAP_CLIENT_ID"), clientSecret: env("SNAP_CLIENT_SECRET"), refresh: kept || env("SNAP_REFRESH_TOKEN"), spare: env("SNAP_REFRESH_TOKEN"), account: env("SNAP_AD_ACCOUNT"), organization: env("SNAP_ORGANIZATION"), profile: env("SNAP_PROFILE"), pixel: env("SNAP_PIXEL") || null, keepRefresh: (t) => db.rpc("ads_secret_put", { p_value: t }) });
    }
    if (all("META_ADS_TOKEN", "META_AD_ACCOUNT", "META_PAGE", "META_PIXEL")) platforms.meta = meta({ token: env("META_ADS_TOKEN"), account: env("META_AD_ACCOUNT").replace(/^act_/, ""), page: env("META_PAGE"), instagram: env("META_INSTAGRAM") || null, pixel: env("META_PIXEL") });
    const deps: AdsDeps = { rpc: (fn, args) => db.rpc(fn, args), now: () => Date.now(), platforms, poster: all("META_ADS_TOKEN", "META_PAGE") ? poster({ token: env("META_ADS_TOKEN"), page: env("META_PAGE"), instagram: env("META_INSTAGRAM") || null }) : null,
      forms: all("POSTHOG_PERSONAL_API_KEY", "POSTHOG_PROJECT_ID") ? (names, from) => readAdForms({ apiKey: env("POSTHOG_PERSONAL_API_KEY"), projectId: env("POSTHOG_PROJECT_ID"), host: env("POSTHOG_HOST") || "https://us.posthog.com" }, names, from) : null };
    const text = await req.text(); if (text.length > 400_000) return json({ error: "too_large" }, 413);
    const b = JSON.parse(text || "{}") as Record<string, unknown>;
    const key = (pixel: string, token: string) => (all(pixel, token) ? { pixel: env(pixel), token: env(token) } : undefined), snap = key("SNAP_PIXEL", "SNAP_CAPI_TOKEN"), fb = key("META_PIXEL", "META_CAPI_TOKEN"), tt = key("TIKTOK_PIXEL", "TIKTOK_EVENTS_TOKEN");
    if (!session && b["action"] === "reconcile") { const back = await sendSalesBack({ rpc: deps.rpc, now: deps.now, keys: { ...(snap ? { snapchat: snap } : {}), ...(fb ? { meta: fb } : {}), ...(tt ? { tiktok: tt } : {}) } }).catch(() => "failed"); console.log("sales_back", JSON.stringify(back)); }
    if (!session) return json(b["action"] === "reconcile" ? await reconcile({ rpc: deps.rpc, now: deps.now, meta: all("META_ADS_TOKEN", "META_PIXEL") ? { token: env("META_ADS_TOKEN"), pixel: env("META_PIXEL") } : null }) : await onTick(deps));
    return b["action"] === "plan" ? json(await creatifyPlan(deps)) : b["action"] === "done" || b["action"] === "read" ? json(await creatifyReport(deps, b)) : json({ error: "unknown_action" }, 400);
  } catch (e) { console.error("ads_failed", e instanceof Error ? e.message.slice(0, 160) : "error"); return json({ error: "failed" }, 500); }
});
