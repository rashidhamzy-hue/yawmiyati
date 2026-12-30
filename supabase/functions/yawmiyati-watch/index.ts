// The watcher (docs/handoff/WATCH.md): the scheduler calls it when a look is due (watch_tick). It takes what is due, looks, and writes down what it saw;
// the database decides whether that is a problem and who hears of it. JWT verification is off (the scheduler has no user): CRON_SECRET is checked here.
// Secrets: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY (Supabase); CRON_SECRET, POSTHOG_* as in the other functions;
// CLOUDFLARE_FIGURES_KEY (optional): a Cloudflare key that may only read the account's figures. Absent = requests a day are an estimate.
import { BRAND_ORIGIN } from "../_shared/brand.ts";
import { createDb } from "../_shared/brain/db.ts";
import type { Market } from "../_shared/brain/markets.ts";
import { same } from "../_shared/owner/auth.ts";
import { look, type Job } from "../_shared/watch/look.ts";
import { vaultWoo } from "../_shared/woo-credentials.ts";

Deno.serve(async (req) => {
  const env = (k: string) => Deno.env.get(k)?.trim() ?? "", json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  const cron = req.headers.get("x-cron-secret") ?? "";
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (env("CRON_SECRET").length < 24 || !same(env("CRON_SECRET"), cron)) return json({ error: "unauthorized" }, 401);
  const url = env("SUPABASE_URL").replace(/\/$/, ""), service = env("SUPABASE_SERVICE_ROLE_KEY"), anon = env("SUPABASE_ANON_KEY");
  if (!url || !service || !anon) return json({ error: "server_not_configured" }, 500);
  const db = createDb(url, service);
  try {
    const jobs = await db.rpc<Job[]>("watch_take", {}) ?? [];
    if (!jobs.length) return json({ looks: 0 });
    const r = await look({ shop: BRAND_ORIGIN, orderUrl: url + "/functions/v1/yawmiyati-order", anonKey: anon, cronSecret: cron, woo: (m: Market) => vaultWoo(url, service, m), fetch, now: () => Date.now(),
      applySite: async (m, read) => { await db.rpc("woo_site_apply", { p_store: m, p_skus: read.skus, p_hooks: read.hooks }); },
      posthog: env("POSTHOG_PERSONAL_API_KEY") && env("POSTHOG_PROJECT_ID") ? { apiKey: env("POSTHOG_PERSONAL_API_KEY"), projectId: env("POSTHOG_PROJECT_ID"), host: env("POSTHOG_HOST") || "https://us.posthog.com" } : null, cloudflareKey: env("CLOUDFLARE_FIGURES_KEY") || null }, jobs);
    if (r.results.length) await db.rpc("watch_put", { p_results: r.results });
    if (r.usage.length) await db.rpc("watch_usage_put", { p_rows: r.usage });
    return json({ looks: r.results.length, failed: r.results.filter((x) => !x.ok).map((x) => `${x.kind}:${x.store}:${x.why}`) });
  } catch (e) {
    console.error("watch_failed", e instanceof Error ? e.message.slice(0, 120) : "error");
    await db.rpc("error_note", { p_place: "watch" }).catch(() => null);
    return json({ error: "failed" }, 500);
  }
});
