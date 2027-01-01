// The owner's Telegram channel (docs/handoff/OWNER-CHANNEL-2026-12-27.md). Three kinds of callers, each checked here because
// JWT verification is off (Telegram and the scheduler have no user):
//   Telegram       the secret in X-Telegram-Bot-Api-Secret-Token, on every call
//   the scheduler  CRON_SECRET, {"action":"tick"}: send what is waiting, carry out order decisions, look whether the site is up
//                  {"action":"master_exam","part":0-6}: one part of the real exam of the Master's model, only in the two hours a migration allowed (model_exam_start)
//   the owner      the signed-in owner's own token, {"action":"connect"|"ready"}: the database decides who is an owner
// Secrets (Supabase Edge Function secrets, never in the browser or the repository):
//   TELEGRAM_BOT_TOKEN                                      from BotFather; absent = the bot does nothing
//   CRON_SECRET, POSTHOG_*                                  as in yawmiyati-owner
//   OWNER_EMAIL, ALERT_EMAIL_API_KEY, ALERT_EMAIL_FROM      the e-mail copy of customer messages; absent = no e-mail
//   CASE_MAIL_KEY                                           opens the e-mails of the cases for the owner; absent = "read it in Gmail"
//   ANTHROPIC_API_KEY                                       free questions, only when switched on in the admin page
import { BRAND_OWNER_ORIGINS } from "../_shared/brand.ts";
import { createDb } from "../_shared/brain/db.ts";
import type { Market } from "../_shared/brain/markets.ts";
import { same, tokenAlive } from "../_shared/owner/auth.ts";
import { vaultWoo } from "../_shared/woo-credentials.ts";
import { connect, ConnectError, onTick, onUpdate, realExam, type ChannelDeps, type Rpc, type Update } from "../_shared/channel/bot.ts";
import { sealingKey } from "../_shared/crypto/sealed.ts";
import { telegram, webhookSecret } from "../_shared/channel/telegram.ts";

const ALLOWED_ORIGINS = new Set(["https://yawmiyati-storefront-staging.rashid-hamzy.workers.dev", ...BRAND_OWNER_ORIGINS, ...(Deno.env.get("BRAIN_ALLOWED_ORIGINS") ?? "").split(",").map((x) => x.trim()).filter(Boolean)]);
const cors = (origin: string | null): Record<string, string> => (origin && ALLOWED_ORIGINS.has(origin)
  ? { "access-control-allow-origin": origin, "access-control-allow-headers": "authorization, apikey, content-type", "access-control-allow-methods": "POST, OPTIONS", vary: "Origin" } : {});

Deno.serve(async (req) => {
  const origin = req.headers.get("origin"), env = (k: string) => Deno.env.get(k)?.trim() ?? "";
  const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...cors(origin) } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const url = env("SUPABASE_URL").replace(/\/$/, ""), anon = env("SUPABASE_ANON_KEY"), service = env("SUPABASE_SERVICE_ROLE_KEY"), token = env("TELEGRAM_BOT_TOKEN");
  if (!url || !anon || !service) return json({ error: "server_not_configured" }, 500);
  const db = createDb(url, service), email = { key: env("ALERT_EMAIL_API_KEY"), from: env("ALERT_EMAIL_FROM"), to: env("OWNER_EMAIL") };
  const deps: ChannelDeps = {
    rpc: (fn, args) => db.rpc(fn, args), tg: token ? telegram(token) : null, now: () => Date.now(), fetch, woo: (m: Market) => vaultWoo(url, service, m),
    posthog: env("POSTHOG_PERSONAL_API_KEY") && env("POSTHOG_PROJECT_ID") ? { apiKey: env("POSTHOG_PERSONAL_API_KEY"), projectId: env("POSTHOG_PROJECT_ID"), host: env("POSTHOG_HOST") || "https://us.posthog.com" } : null,
    email: email.key && email.from && email.to ? email : null, aiKey: env("ANTHROPIC_API_KEY") || null, mailKey: sealingKey(env("CASE_MAIL_KEY")),
  };
  const hook = req.headers.get("x-telegram-bot-api-secret-token"), cron = req.headers.get("x-cron-secret");
  try {
    if (hook !== null && (!token || !same(await webhookSecret(token), hook))) return json({ error: "unauthorized" }, 401);
    if (cron !== null && (env("CRON_SECRET").length < 24 || !same(env("CRON_SECRET"), cron))) return json({ error: "unauthorized" }, 401);
    let body: Record<string, unknown>;
    try { const raw = await req.text(); if (raw.length > 200_000) return json({ error: "too_large" }, 413); const b = JSON.parse(raw); if (!b || typeof b !== "object" || Array.isArray(b)) throw Error(); body = b; } catch { return json({ error: "invalid_json" }, 400); }
    if (hook !== null) { await onUpdate(deps, body as unknown as Update); return json({ ok: true }); }
    if (cron !== null && body["action"] === "master_exam") return json(await realExam(deps, Number(body["part"])));
    if (cron !== null) return body["action"] === "tick" ? json(await onTick(deps, body["check"] === true)) : json({ error: "unknown_action" }, 400);

    const jwt = req.headers.get("authorization") ?? ""; if (!tokenAlive(jwt, Date.now())) return json({ error: "unauthorized" }, 401);
    const asOwner: Rpc = async <T>(fn: string, args: Record<string, unknown>) => {
      const res = await fetch(url + "/rest/v1/rpc/" + fn, { method: "POST", headers: { apikey: anon, authorization: jwt, "content-type": "application/json" }, body: JSON.stringify(args), signal: AbortSignal.timeout(15_000) });
      if (res.status === 401 || res.status === 403) throw new ConnectError("unauthorized", 401);
      if (res.status === 404) throw new ConnectError("not_ready", 404);
      if (!res.ok) throw new ConnectError((await res.text()).includes("already_linked") ? "already_linked" : "database_error", 502);
      return await res.json() as T;
    };
    if (body["action"] === "ready") { await asOwner("owner_channel_status", {}); return json({ bot: !!token, email: !!deps.email, questions: !!deps.aiKey }); }
    if (body["action"] === "connect") return token ? json(await connect(deps, asOwner, token, url + "/functions/v1/yawmiyati-telegram")) : json({ error: "no_token" }, 409);
    return json({ error: "unknown_action" }, 400);
  } catch (e) {
    if (e instanceof ConnectError) return json({ error: e.code }, e.status);
    console.error("telegram_failed", e instanceof Error ? e.message.slice(0, 160) : "error");
    await db.rpc("error_note", { p_place: "telegram" }).catch(() => null);
    return json({ error: "failed" }, 500);
  }
});
