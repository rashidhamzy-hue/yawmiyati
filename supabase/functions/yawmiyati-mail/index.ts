// E-mails to the store's address become cases, with a drafted answer (docs/handoff/EMAIL-CASES.md). Two kinds of callers, each checked here because JWT
// verification is off (the mail program has no user):
//   the mail program  MAIL_SECRET in x-mail-secret: {"action":"mail"|"count"|"take"|"done"}
//   the owner         the signed-in owner's own token: {"action":"case"|"answer"|"settings"}; the database decides who is an owner
// Secrets: MAIL_SECRET (the same in the mail program), CASE_MAIL_KEY (seals the texts), BLACKLIST_HASH_KEY (the key of every one-way hash), ANTHROPIC_API_KEY (paid sorting, off).
// Nothing of an e-mail is ever written to a log: only the name of what failed.
import { BRAND_OWNER_ORIGINS } from "../_shared/brand.ts";
import { createDb } from "../_shared/brain/db.ts";
import { sealingKey } from "../_shared/crypto/sealed.ts";
import { answerDone, countMail, type MailDeps, ownerMail, receiveMail, takeAnswers } from "../_shared/mail/receive.ts";
import { same, tokenAlive } from "../_shared/owner/auth.ts";

const ORIGINS = new Set([...BRAND_OWNER_ORIGINS, ...(Deno.env.get("BRAIN_ALLOWED_ORIGINS") ?? "").split(",").map((x) => x.trim()).filter(Boolean)]);
const cors = (origin: string | null): Record<string, string> => (origin && ORIGINS.has(origin) ? { "access-control-allow-origin": origin, "access-control-allow-headers": "authorization, apikey, content-type", "access-control-allow-methods": "POST, OPTIONS", vary: "Origin" } : {});
class Refused extends Error { constructor(readonly code: string, readonly status: number) { super(code); } }

Deno.serve(async (req) => {
  const origin = req.headers.get("origin"), env = (k: string) => Deno.env.get(k)?.trim() ?? "";
  const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...cors(origin) } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const url = env("SUPABASE_URL").replace(/\/$/, ""), anon = env("SUPABASE_ANON_KEY"), service = env("SUPABASE_SERVICE_ROLE_KEY"); if (!url || !anon || !service) return json({ error: "server_not_configured" }, 500);
  const secret = req.headers.get("x-mail-secret"), db = createDb(url, service), hash = env("BLACKLIST_HASH_KEY");
  const d: MailDeps = { rpc: (fn, args) => db.rpc(fn, args), hashKey: hash.length >= 32 ? hash : null, key: sealingKey(env("CASE_MAIL_KEY")), aiKey: env("ANTHROPIC_API_KEY") || null };
  try {
    if (secret !== null && (env("MAIL_SECRET").length < 32 || !same(env("MAIL_SECRET"), secret))) return json({ error: "unauthorized" }, 401);
    const jwt = req.headers.get("authorization") ?? ""; if (secret === null && !tokenAlive(jwt, Date.now())) return json({ error: "unauthorized" }, 401);
    let b: Record<string, unknown>;
    try { const raw = await req.text(); if (raw.length > 60_000) return json({ error: "too_large" }, 413); const x = JSON.parse(raw); if (!x || typeof x !== "object" || Array.isArray(x)) throw Error(); b = x; } catch { return json({ error: "invalid_json" }, 400); }
    if (secret !== null) switch (b["action"]) {
      case "mail": return json(await receiveMail(d, b)); case "count": return json({ state: await countMail(d, b["key"]) });
      case "take": return json({ answers: await takeAnswers(d) }); case "done": return json({ done: await answerDone(d, b) }); default: return json({ error: "unknown_action" }, 400);
    }
    const asOwner = async <T>(fn: string, args: Record<string, unknown>): Promise<T> => {
      const res = await fetch(url + "/rest/v1/rpc/" + fn, { method: "POST", headers: { apikey: anon, authorization: jwt, "content-type": "application/json" }, body: JSON.stringify(args), signal: AbortSignal.timeout(15_000) });
      if (res.status === 401 || res.status === 403) throw new Refused("unauthorized", 401); if (res.status === 404) throw new Refused("not_ready", 404); if (!res.ok) throw new Refused("database_error", 502); return await res.json() as T;
    };
    return json(await ownerMail(asOwner, d.key, b));
  } catch (e) {
    if (e instanceof Refused) return json({ error: e.code }, e.status);
    console.error("mail_failed", e instanceof Error && /^[a-z_]{3,40}$/.test(e.message) ? e.message : "error"); await db.rpc("error_note", { p_place: "mail" }).catch(() => null); return json({ error: "failed" }, 500);
  }
});
