// The one function behind the mail program (docs/handoff/EMAIL-CASES.md). What the mail program sends is checked again here as if it came from anybody: the text is a
// stranger's. It can open or join a case and lay down a draft, and nothing else: there is no way from here to a price, an order, a refund or a setting.
import { hmac } from "../channel/telegram.ts";
import type { Market } from "../brain/markets.ts";
import { marketMobile } from "../learn/order-quality.ts";
import { phoneHash } from "../learn/woo-orders.ts";
import { fit, openAnswer, openMail, sealAnswer, sealMail } from "./boxes.ts";
import { outgoing, type Outgoing } from "./design.ts";
import { draftAnswer, type OrderFacts, ownText, type Proof } from "./draft.ts";
import { address, type Mail, seen, TEXT_MAX } from "./mime.ts";
import { paidKind } from "./paid.ts";
import { sortMail } from "./sort.ts";
import { mailAddress } from "./words.ts";
import { BRAND } from "../brand.ts";

type Rpc = <T>(fn: string, args: Record<string, unknown>) => Promise<T>;
export type MailDeps = { rpc: Rpc; /** The key of every one-way hash (BLACKLIST_HASH_KEY). */ hashKey: string | null; key: Uint8Array | null; aiKey?: string | null; fetch?: typeof fetch };
const str = (v: unknown, max: number): string => (typeof v === "string" ? v.slice(0, max).toWellFormed() : ""), yes = (v: unknown): boolean => v === true;
/** The mail as the sorting reads it, every field cut to size. Null = not a mail. */
export function cleanMail(v: unknown): Mail | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null; const m = v as Record<string, unknown>, c = (m["checks"] && typeof m["checks"] === "object" ? m["checks"] : {}) as Record<string, unknown>;
  const word = (x: unknown) => /^[a-z]{1,12}$/.exec(str(x, 12))?.[0] ?? "none", list = (x: unknown, n: number, max: number) => (Array.isArray(x) ? x.slice(0, n).map((y) => str(y, max)).filter(Boolean) : []), id = str(m["id"], 400);
  return { id, from: address(str(m["from"], 320))?.address ?? "", name: seen(str(m["name"], 120)), manyFrom: yes(m["manyFrom"]), replyElsewhere: yes(m["replyElsewhere"]), subject: seen(str(m["subject"], 300)), text: seen(str(m["text"], TEXT_MAX)), cut: yes(m["cut"]), thread: list(m["thread"], 10, 304), date: str(m["date"], 60),
    attachments: Number.isSafeInteger(m["attachments"]) ? Math.min(Math.max(m["attachments"] as number, 0), 99) : 0, checks: { known: yes(c["known"]), spf: word(c["spf"]), dkim: word(c["dkim"]), dmarc: word(c["dmarc"]) }, auto: yes(m["auto"]), bounce: yes(m["bounce"]), list: yes(m["list"]), links: list(m["links"], 30, 253), oddLink: yes(m["oddLink"]), hidden: yes(m["hidden"]), readable: m["readable"] !== false };
}
const bare = (id: string): string => id.trim().replace(/^<|>$/g, "").toLowerCase();
const mailKey = (d: MailDeps, key: string) => hmac(d.hashKey!, "mail|" + key), threadKey = (d: MailDeps, id: string) => hmac(d.hashKey!, "mail-id|" + bare(id));
export const senderKey = (d: Pick<MailDeps, "hashKey">, from: string) => hmac(d.hashKey!, "form-contact|" + from.toLowerCase());
const KEY = /^[0-9a-f]{64}$/;

export async function countMail(d: MailDeps, key: unknown): Promise<string> { if (!d.hashKey) throw Error("no_key"); return typeof key === "string" && KEY.test(key) ? await d.rpc<string>("mail_count", { p_key: await mailKey(d, key), p_sender: null, p_kind: "code" }) : "bad_request"; }

export async function receiveMail(d: MailDeps, body: { key?: unknown; mail?: unknown }): Promise<{ state: string; case?: string }> {
  if (!d.hashKey || !d.key) throw Error("no_key");
  const m = cleanMail(body.mail); if (!m || typeof body.key !== "string" || !KEY.test(body.key)) return { state: "bad_request" };
  const key = await mailKey(d, body.key), sender = await senderKey(d, m.from || "nobody"), s = sortMail(m);
  if (s.group === "code") return { state: await d.rpc<string>("mail_count", { p_key: key, p_sender: null, p_kind: "code" }) };
  if (s.group === "business" || s.group === "spam" || s.group === "doubt") return { state: await d.rpc<string>("mail_count", { p_key: key, p_sender: sender, p_kind: s.group, p_why: s.why.slice(0, 40) }) };
  const gate = await d.rpc<string>("mail_gate", { p_key: key, p_sender: sender });
  if (gate === "limited") await d.rpc("mail_count", { p_key: key, p_sender: sender, p_kind: "limited" }); if (gate !== "ok") return { state: gate };
  if (s.unsure && d.aiKey) {
    const k = await paidKind(m.subject + "\n" + s.text, { apiKey: d.aiKey, ...(d.fetch ? { fetch: d.fetch } : {}), take: (n) => d.rpc("mail_paid_take", { p_microusd: n }), settle: (r, n) => d.rpc("mail_paid_settle", { p_reserved: r, p_spent: n }) });
    // One word of a list, and never "urgent": a stranger's text cannot wake the owner through the model.
    if (k && k !== "other") { s.kind = k; s.topic = k; }
  }
  // An order is found by its number AND its phone, never by a name or an address.
  let proof: Proof = { state: "missing" }, hash: string | null = null;
  if (!s.failed && s.order && s.group === "customer") {
    const phones = [...new Set(s.phones.map((p) => marketMobile(p, s.store as Market)).filter((p): p is string => !!p))].slice(0, 3); if (phones.length) proof = { state: "no" };
    for (const p of phones) { const h = await phoneHash(p, d.hashKey), f = await d.rpc<OrderFacts | null>("mail_order", { p_store: s.store, p_order: s.order, p_phone_hash: h }); hash ??= h; if (f) { proof = { state: "yes", facts: f }; hash = h; break; } }
    s.phones = phones;
  }
  const open = s.group === "customer" ? await d.rpc<{ checkout?: boolean } | null>("order_checkout_state", { p_store: s.store }).catch(() => null) : null, draft = draftAnswer(s, proof, open?.checkout === true);
  const id = crypto.randomUUID(), reply = crypto.randomUUID(), last = m.thread[0] ?? null;
  const saved = await d.rpc<{ state: string; case?: string }>("mail_save", { p: {
    id, reply, key, sender, store: s.store, store_known: s.storeKnown, kind: s.kind, urgent: s.urgent, failed: s.failed, order: s.order, phone_hash: hash, attachments: m.attachments, can_reply: s.canReply, thread: last ? await threadKey(d, last) : null,
    checks: { spf: m.checks.known ? m.checks.spf : "unknown", dkim: m.checks.known ? m.checks.dkim : "unknown", dmarc: m.checks.known ? m.checks.dmarc : "unknown" },
    box: await sealMail({ from: m.from, name: m.name, subject: m.subject, text: fit(s.text), cut: m.cut, id: m.id, thread: m.thread.slice(0, 6), date: m.date, why: s.why, hidden: m.hidden, elsewhere: m.replyElsewhere }, d.key, id), draft: draft ? await sealAnswer(draft, d.key, reply) : null } });
  return saved;
}

// ---- Leaving -----------------------------------------------------------------------------------------------------------------------
type Taken = { id: string; box: string; case: string; mail: string; mail_box: string | null };
export type Leaving = Outgoing & { id: string; from: { email: string; name: string } };
export async function takeAnswers(d: MailDeps): Promise<Leaving[]> {
  if (!d.key) throw Error("no_key"); const out: Leaving[] = [];
  for (const t of await d.rpc<Taken[]>("mail_take", { p_limit: 5 }) ?? []) {
    try { const m = await openMail(t.mail_box!, d.key, t.mail), text = await openAnswer(t.box, d.key, t.id); if (!address(m.from)) throw Error("no_address"); out.push({ id: t.id, from: { email: mailAddress(), name: BRAND.nameAr }, ...outgoing({ to: m.from, subject: m.subject, id: m.id, thread: m.thread, text, caseNumber: t.case }) }); }
    catch { await d.rpc("mail_done", { p_id: t.id, p_result: "refused", p_error: "could not be put together" }); }
  }
  return out;
}
export async function answerDone(d: MailDeps, b: Record<string, unknown>): Promise<boolean> {
  if (!d.hashKey) throw Error("no_key"); const id = str(b["id"], 36), result = str(b["result"], 10); if (!/^[0-9a-f-]{36}$/.test(id) || !["sent", "refused", "unknown"].includes(result)) return false; const sent = str(b["message"], 400);
  return await d.rpc<boolean>("mail_done", { p_id: id, p_result: result, p_sent_key: result === "sent" && sent ? await threadKey(d, sent) : null, p_error: /^[A-Z_]{3,60}$/.exec(str(b["error"], 60))?.[0] ?? null });
}

// ---- The owner's page ----------------------------------------------------------------------------------------------------------------
type CaseRows = { mails: { id: string; box: string | null; at: string; checks: Record<string, string>; failed: boolean; attachments: number; can_reply: boolean }[]; replies: { id: string; rev: number; state: string; box: string | null; at: string }[]; sending: boolean };
export async function ownerMail(asOwner: Rpc, key: Uint8Array | null, b: Record<string, unknown>): Promise<unknown> {
  if (b["action"] === "settings") { const s = b["set"] && typeof b["set"] === "object" ? Object.fromEntries(Object.entries(b["set"] as object).filter(([k, v]) => ["receive", "sending", "paid"].includes(k) && typeof v === "boolean")) : null; return { ...await asOwner<object>("owner_mail_settings", { p_set: s }), ready: !!key }; }
  if (b["action"] === "case") {
    const r = await asOwner<CaseRows>("owner_mail_case", { p_case: str(b["case"], 12) });
    return { sending: r.sending, mails: await Promise.all(r.mails.map(async ({ box, ...m }) => { const k = box && key ? await openMail(box, key, m.id).catch(() => null) : null; return { ...m, emptied: !box, from: k?.from ?? null, name: k?.name ?? null, subject: k?.subject ?? null, text: k?.text ?? null, cut: k?.cut ?? false, hidden: k?.hidden ?? false }; })), replies: await Promise.all(r.replies.map(async ({ box, ...x }) => ({ ...x, text: box && key ? await openAnswer(box, key, x.id).catch(() => null) : null }))) };
  }
  if (b["action"] === "answer") {
    const what = str(b["what"], 10), id = str(b["reply"], 36), rev = Number(b["rev"]); if (!["send", "change", "none"].includes(what) || !/^[0-9a-f-]{36}$/.test(id) || !Number.isSafeInteger(rev)) return { done: false, why: "bad_request" };
    let box: string | null = null; if (what === "change") { const text = ownText(b["text"]); if (!text) return { done: false, why: "mail_length" }; if (!key) return { done: false, why: "no_key" }; box = await sealAnswer(text, key, id); }
    return asOwner("owner_mail_act", { p_reply: id, p_rev: rev, p_what: what, p_box: box });
  }
  return { error: "unknown_action" };
}
