// The mail program (docs/handoff/EMAIL-CASES.md): a Cloudflare Email Worker of its own, apart from the store, so a fault here never touches the shop.
//   an e-mail arrives   1. it is forwarded to the owner's mailbox. Always, first, whatever happens afterwards.
//                       2. only an e-mail to the store's one public address is read and passed to our function, in the background.
//   every minute        the answers the owner approved leave, each once.
// Settings: FUNCTION_URL. Secrets: FORWARD_TO (the owner's mailbox, a verified address of Email Routing), MAIL_SECRET (the same in the function).
// The log gets one word when something fails, never a sender, a subject or a text.
import { readMail, type Mail } from "../../../supabase/functions/_shared/mail/mime";
import { isSecret } from "../../../supabase/functions/_shared/mail/secret";
import { mailAddress } from "../../../supabase/functions/_shared/mail/words";
import type { Leaving } from "../../../supabase/functions/_shared/mail/receive";

export type Incoming = { from: string; to: string; raw: ReadableStream<Uint8Array>; rawSize: number; forward: (to: string) => Promise<unknown> };
export type Env = { FUNCTION_URL: string; FORWARD_TO: string; MAIL_SECRET: string; EMAIL?: { send: (m: Record<string, unknown>) => Promise<{ messageId?: string }> } };
export type Ctx = { waitUntil: (p: Promise<unknown>) => void };
const READ_MAX = 1_000_000, WAIT = 12_000;
export const note = (word: string) => console.error("mail_program " + word);

/** At most a million bytes: the texts stand before the attachments, and those are only counted. */
async function firstBytes(raw: ReadableStream<Uint8Array>): Promise<{ bytes: Uint8Array; whole: boolean }> {
  const r = raw.getReader(), parts: Uint8Array[] = []; let n = 0, whole = false;
  for (;;) { const { done, value } = await r.read(); if (done) { whole = true; break; } parts.push(value.subarray(0, READ_MAX - n)); n += parts[parts.length - 1]!.length; if (n >= READ_MAX) { r.cancel().catch(() => null); break; } }
  const bytes = new Uint8Array(n); let at = 0; for (const p of parts) { bytes.set(p, at); at += p.length; } return { bytes, whole };
}
const hex = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
/** The same e-mail twice has the same key; the sender is part of it, so nobody can use up somebody else's. */
export const keyOf = (m: Mail): Promise<string> => hex(JSON.stringify([m.from, m.id || [m.date, m.subject, m.text]]));

async function call(env: Env, body: unknown, tries = 2): Promise<Response | null> {
  for (let k = 0; k < tries; k++) {
    if (k) await new Promise((r) => setTimeout(r, 1500 * k));
    try { const res = await fetch(env.FUNCTION_URL, { method: "POST", headers: { "content-type": "application/json", "x-mail-secret": env.MAIL_SECRET }, body: JSON.stringify(body), signal: AbortSignal.timeout(WAIT) }); if (res.ok) return res; if (res.status < 500 && res.status !== 429) { note("refused_" + res.status); return null; } } catch { /* tried again */ }
  }
  note("function_not_reached"); return null;
}
async function pass(m: Incoming, env: Env): Promise<void> {
  const { bytes, whole } = await firstBytes(m.raw), mail = readMail(bytes, m.from, whole), key = await keyOf(mail);
  // A sign-in code or a password mail stops here: only "one more" is counted.
  await call(env, isSecret(mail) ? { action: "count", key } : { action: "mail", key, mail });
}
export async function onEmail(m: Incoming, env: Env, ctx: Ctx): Promise<void> {
  let failed: unknown = null; try { await m.forward(env.FORWARD_TO); } catch (e) { failed = e ?? Error("forward"); note("forward_failed"); }
  if (m.to.trim().toLowerCase() === mailAddress().toLowerCase()) ctx.waitUntil(pass(m, env).catch(() => note("reading_failed")));
  // Thrown on purpose: the sender's server then tries again, or tells the sender. An e-mail is never swallowed.
  if (failed) throw failed;
}
/** Answers that say for certain "this did not leave". Everything else is "nobody knows", and is never sent again by itself. */
const CERTAIN = /^E_(?:VALIDATION_ERROR|FIELD_MISSING|TOO_MANY_RECIPIENTS|SENDER_NOT_VERIFIED|SENDER_DOMAIN_NOT_AVAILABLE|RECIPIENT_NOT_ALLOWED|RECIPIENT_SUPPRESSED|CONTENT_TOO_LARGE|RATE_LIMIT_EXCEEDED|DAILY_LIMIT_EXCEEDED|HEADER_[A-Z_]+)$/;
export async function sendWaiting(env: Env): Promise<number> {
  if (!env.EMAIL) { note("no_sending"); return 0; }
  const res = await call(env, { action: "take" }, 1); if (!res) return 0; const { answers } = await res.json() as { answers: Leaving[] };
  for (const a of answers ?? []) {
    let done: Record<string, unknown>;
    try { const r = await env.EMAIL.send({ to: a.to, from: a.from, subject: a.subject, text: a.text, html: a.html, ...(Object.keys(a.headers).length ? { headers: a.headers } : {}) }); done = { result: "sent", message: r?.messageId ?? "" }; }
    catch (e) { const code = String((e as { code?: unknown } | null)?.code ?? "").slice(0, 60); done = { result: CERTAIN.test(code) ? "refused" : "unknown", error: code }; note("send_" + (CERTAIN.test(code) ? "refused" : "unknown")); }
    await call(env, { action: "done", id: a.id, ...done }, 4);
  }
  return answers?.length ?? 0;
}
