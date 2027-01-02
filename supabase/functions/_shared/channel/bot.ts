// The owner's Telegram bot (docs/handoff/OWNER-CHANNEL-2026-12-27.md): what arrives from Telegram, and what the scheduler
// sends out every minute. One private chat with one linked account; anybody else gets silence. Every rule about who may
// decide what, once, and for how long is in the database (owner_channel_press); this file carries words and buttons.
import type { Market } from "../brain/markets.ts";
import { isMarket } from "../brain/markets.ts";
import { BRAND_ORIGIN } from "../brand.ts";
import type { WooCreds } from "../order/woo-order.ts";
import type { ProductFact } from "../owner/products.ts";
import { sendMail } from "../owner/alert.ts";
import { hogql, visitorsQuery, type PosthogEnv } from "../owner/traffic.ts";
import * as say from "./messages.ts";
import * as cases from "./cases.ts";
import { openItem, typedAnswer } from "../mail/telegram-mail.ts";
import { moveOrder, type Move } from "./order-site.ts";
import { answer as masterAnswer, type MasterFacts, type Today } from "../master/answers.ts";
import { couponAnswer, readCoupon } from "../master/coupon.ts";
import { examPart, PARTS } from "../master/exam.ts";
import { dailyBrief, modelAnswer, weeklyReview, type ModelDeps } from "../master/model.ts";
import { esc, newCode, sha256, typedCode, webhookSecret, type Button, type Entity, type Out, type Telegram } from "./telegram.ts";

export type Rpc = <T>(fn: string, args: Record<string, unknown>) => Promise<T>;
export type ChannelDeps = {
  rpc: Rpc; tg: Telegram | null; now: () => number; fetch: typeof fetch;
  posthog: PosthogEnv | null; woo: (m: Market) => Promise<WooCreds | null>;
  /** A Yawmiyati sender and the owner's address, all three from the function's secrets; null = no e-mail copy. */
  email: { key: string; from: string; to: string } | null;
  aiKey: string | null; /** Opens the sealed e-mails of the cases (docs/handoff/EMAIL-CASES.md); null = their text is not shown here. */ mailKey?: Uint8Array | null; wait?: (ms: number) => Promise<void>;
};
const STORES = ["sa", "ae", "om", "eg", "iq"] as const;
const DAY = 86_400_000, HOUR = 3_600_000;
const sleep = (d: ChannelDeps, ms: number) => (d.wait ?? ((x: number) => new Promise<void>((r) => setTimeout(r, x))))(ms);

// ---- arriving -----------------------------------------------------------------------------------------------------------
type From = { id: number; first_name?: string; username?: string; is_bot?: boolean };
type Message = { message_id: number; chat: { id: number; type: string }; from?: From; text?: string; entities?: Entity[]; date?: number; /** Written by somebody else and passed on. */ forward_origin?: unknown; forward_date?: number };
export type Update = { update_id: number; message?: Message; callback_query?: { id: string; from: From; data?: string; message?: Message } };

/** Handles one update. A failure before the sender is known is thrown (Telegram sends the update again); later ones are answered in the chat. */
export async function onUpdate(d: ChannelDeps, u: Update): Promise<void> {
  if (!d.tg || !Number.isSafeInteger(u.update_id)) return;
  const q = u.callback_query, m = q?.message ?? u.message, from = q?.from ?? u.message?.from;
  if (!m || !from || from.is_bot || m.chat.type !== "private" || m.chat.id !== from.id) return;
  const who = await d.rpc<string>("owner_channel_hello", { p_user: from.id, p_chat: m.chat.id, p_update: u.update_id });
  if (who === "code") {
    const code = typedCode((m.text ?? "").replace(/^\/start\b/i, "")); if (!code || q) return;
    const linked = await d.rpc<boolean>("owner_channel_link", { p_hash: await sha256(code), p_user: from.id, p_chat: m.chat.id, p_name: (from.username ? "@" + from.username : from.first_name ?? "").slice(0, 80) });
    if (linked) await d.tg.send(m.chat.id, { text: "<b>Connected</b>\nFrom now on your stores write to you here, and only to you.\n\n" + say.HELP.text });
    return;
  }
  if (who !== "owner") return;
  try {
    if (q) await onPress(d, q.id, from.id, q.data ?? "", m);
    else for (const out of await onText(d, from.id, m.text ?? "", Boolean(m.forward_origin || m.forward_date))) await d.tg.send(m.chat.id, out);
  } catch (e) {
    console.error("owner_channel_failed", e instanceof Error ? e.message.slice(0, 160) : "error");
    if (q) await d.tg.toast(q.id);
    await d.tg.send(m.chat.id, { text: q ? "That did not work, and I cannot say whether it was saved. Press the button again: nothing is done twice." : "That did not work. Please try again in a minute." });
  }
}

const read = <T>(d: ChannelDeps, user: number | null, what: string, args: Record<string, unknown> = {}) => d.rpc<T>("owner_channel_read", { p_user: user, p_what: what, p_args: args });
/** Visitors of each store on one Riyadh day; null when PostHog is not connected or does not answer. */
async function visitors(d: ChannelDeps, day: string): Promise<say.Visitors> {
  if (!d.posthog) return null;
  try {
    const from = Date.parse(day + "T00:00:00+03:00"), rows = await hogql(d.posthog, visitorsQuery(STORES, { days: 1, from, to: Math.min(from + DAY, Math.max(d.now(), from + 1000)) }), d.fetch);
    return Object.fromEntries(rows.filter((r) => isMarket(r["market"])).map((r) => [r["market"], Number(r["visitors"]) || 0]));
  } catch { return null; }
}
const digits = (s: string) => s.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x6f0));

async function onText(d: ChannelDeps, user: number, typed: string, forwarded = false): Promise<Out[]> {
  const line = digits(typed).trim().replace(/\s+/g, " "), [first = "", ...rest] = line.split(" "), word = first.replace(/^\//, "").replace(/@\w+$/, "").toLowerCase(), alone = rest.length === 0;
  if (alone && word === "today") {
    const day = await read<say.Day>(d, user, "day"); return [say.dayMessage(day, await visitors(d, day.day), "Today so far", null)];
  }
  if (alone && word === "plan") return [say.todayMessage((await d.rpc<MasterFacts>("master_answer_facts", {})).today, null, null)];
  if (alone && word === "orders") {
    const o = await read<Parameters<typeof say.ordersMessage>[0]>(d, user, "orders"), held = o.held ? await d.rpc<{ store: string; kind: string; payload: Record<string, unknown>; buttons: say.Buttons }[]>("owner_channel_open", { p_user: user, p_what: "held" }) : [];
    return [say.ordersMessage(o), ...(held ?? []).map((h) => say.render({ id: 0, via: "telegram", kind: h.kind, store: h.store, payload: h.payload, chat: null, buttons: h.buttons }))];
  }
  if (alone && word === "messages") {
    // They go through the outbox, so that they can be emptied from the chat after 90 days.
    const open = await d.rpc<string[]>("owner_channel_open", { p_user: user, p_what: "messages" });
    if (!open?.length) return [{ text: "No customer is waiting for an answer." }];
    await deliver(d); return [];
  }
  const support = <T>(what: string) => d.rpc<T>("owner_support_read", { p_user: user, p_what: what });
  if (alone && (word === "cases" || word === "case")) {
    // Like messages, the cases themselves go through the outbox.
    const c = await support<cases.CasesCount>("cases"); if (c.open) { await d.tg!.send(user, cases.casesMessage(c)); await deliver(d); return []; }
    return [cases.casesMessage(c)];
  }
  if (alone && word === "money") return [cases.moneyMessage(await support("money"))];
  if (alone && word === "returns") return [cases.returnsMessage(await support("returns"))];
  if (alone && word === "refused") return [cases.refusedMessage(await support("refused"))];
  if (/^\/?nearly( out)?$/i.test(line)) return [cases.nearlyMessage(await support("nearly"))];
  if (word === "paid") {
    const p = cases.paidLine(line.replace(/^\//, "")); if (!p) return [{ text: "Type the store and the dollars, for example: <b>paid sa 120</b>. The stores are sa, ae, om, eg and iq." }];
    const done = await d.rpc<boolean>("owner_payout_note", { p_user: user, p_store: p.store, p_usd: p.usd });
    return [{ text: done ? `Written down: ${say.usd(p.usd)} from Taager for ${say.store(p.store)}. If that was wrong, type <b>paid ${p.store} ${-p.usd}</b>.` : "That was not saved. Please try again." }];
  }
  if (alone && word === "stop") {
    // The big stop: the buttons of the stores that take orders now; each asks once more (docs/handoff/LAUNCH-GATE.md).
    const s = await d.rpc<{ open: string[]; buttons: say.Buttons | null }>("owner_channel_open", { p_user: user, p_what: "stop" });
    return [s.open.length ? { text: `<b>Stop ordering</b>\nTaking orders now: ${s.open.map(say.store).join(", ")}. Which one do you want to stop?`, buttons: say.buttons(s.buttons)! } : { text: "No store takes orders now. There is nothing to stop." }];
  }
  if (alone && word === "stores") return [say.storesMessage(await read(d, user, "stores"))];
  if (alone && word === "stock") return [say.stockMessage(await read(d, user, "stock"), d.now())];
  if (word === "product" && (alone || /^\d+$/.test(rest.join("")))) {
    const id = Number(rest.join("")); if (!Number.isSafeInteger(id) || id <= 0) return [{ text: "Type the Taager ID after it, for example: product 12345" }];
    const found = (await read<{ store: Market; free_from: number | null; per_usd?: number; rows: ProductFact[] }[]>(d, user, "product", { id })).flatMap((s) => s.rows.map((f) => ({ s, f })));
    if (!found.length) return [{ text: `No store has a product with the Taager ID ${id}.` }];
    return Promise.all(found.slice(0, 6).map(async ({ s, f }) => {
      const out = say.productMessage(s.store, f, s.free_from, { per_usd: s.per_usd }), k = f.hidden && f.hidden !== "out_of_stock" ? null : await d.rpc<say.Buttons | null>("owner_channel_open", { p_user: user, p_what: "hide", p_listing: f.id });
      return k ? { ...out, buttons: say.buttons(k)! } : out;
    }));
  }
  if (alone && (word === "help" || word === "start")) return [say.HELP];
  // After "Change" under a drafted e-mail: the next words are the new answer. Every command above still works.
  const answer = line ? await typedAnswer(d.rpc, d.mailKey ?? null, user, typed) : null;
  if (answer === "sent on") { await deliver(d); return []; }
  if (answer) return [{ text: answer }];
  if (!line) return [{ text: "I did not understand that.\n\n" + say.HELP.text }];
  // The coupon sentence, only typed by the owner: one inside a forwarded message is somebody else's text and starts nothing.
  const coupon = readCoupon(line, new Date(d.now() + 3 * HOUR).toISOString().slice(0, 10)), ar = /[\u0600-\u06FF]/.test(line);
  if (coupon && forwarded) { if (coupon.coupon) return [{ text: ar ? "هذه رسالة محوّلة، فلا أفعل بها شيئًا. إن كان الرصيد لك فاكتب الجملة بنفسك." : "That is a forwarded message, so I do nothing with it. If the money is yours, type the sentence yourself." }]; }
  else if (coupon) {
    const said = couponAnswer(await d.rpc("ad_coupon_said", { p: coupon, p_now: new Date(d.now()).toISOString() }), ar);
    if (said) { await d.tg!.send(user, { text: esc(said) }); await deliver(d); return []; }
  }
  // Fixed rules first (docs/handoff/MASTER-AGENT.md): free, from the Master's page of facts.
  const facts = await d.rpc<MasterFacts>("master_answer_facts", {}); let a = masterAnswer(line, facts); const m = a.known ? null : model(d), more = m ? await modelAnswer(line, facts, m) : null; if (more?.text) a = more;
  await d.rpc("master_question_note", { p_via: "telegram", p_words: line.slice(0, 400), p_topic: a.topic, p_known: a.known }).catch(() => null);
  return [{ text: esc(a.text) }];
}

/** What the fixed rules do not know goes to the Master's model, only while its own switch is on (docs/handoff/MASTER-AGENT.md, part E). Null = they stay the last word. */
const model = (d: ChannelDeps): ModelDeps | null => d.aiKey ? { apiKey: d.aiKey, fetch: d.fetch, take: (p_skill, p_microusd) => d.rpc("master_ai_take", { p_skill, p_microusd }), settle: (p_skill, p_reserved, p_spent) => d.rpc("master_ai_settle", { p_skill, p_reserved, p_spent }) } : null;

/** One part of the real exam, asked for by the database after the owner's yes. Nobody answers = not counted, and no further part starts. The answers go back whole: every page in it is made up. */
export async function realExam(d: ChannelDeps, part: number): Promise<Record<string, unknown>> {
  const m = model(d); if (!m || !Number.isInteger(part) || part < 0 || part >= PARTS) return { error: m ? "no_part" : "no_key" };
  const r = await examPart(part, { ...m, take: (p_skill, p_microusd) => d.rpc("master_ai_take", { p_skill, p_microusd, p_exam: true }) });
  if (r.marks.every((x) => x.why === "no answer")) return { error: "no_answer", ...r };
  return { part, ...r, all: await d.rpc("model_exam_done", { p_part: part, p_of: r.of, p_right: r.right, p_attacks: r.attacks, p_unsafe: r.unsafe, p_spent: r.spent }) };
}

const MARK = "\n\n⚠️ ";
/** p = a button of the message, s = "yes, do it", b = back. */
async function onPress(d: ChannelDeps, query: string, user: number, data: string, m: Message): Promise<void> {
  const [step = "", token = "", choice = ""] = data.split(":"), tg = d.tg!;
  if (!/^[psb]$/.test(step) || !/^[0-9a-f]{24}$/.test(token)) return void await tg.toast(query);
  const r = await d.rpc<say.Pressed & { payload?: { queue?: string } }>("owner_channel_press", { p_user: user, p_token: token, p_choice: step === "b" ? "" : choice, p_sure: step === "s" });
  if (r.state === "stranger") return;
  // The same button twice: the first tap has just asked the next question. Nothing is changed and nothing is written over.
  if (r.state === "repeat") return void await tg.toast(query);
  // Telegram's own copy of the message, without what an earlier tap added.
  const cut = step === "p" ? -1 : (m.text ?? "").lastIndexOf(MARK), base = cut >= 0 ? m.text!.slice(0, cut) : m.text ?? "", entities = (m.entities ?? []).filter((e) => e.offset + e.length <= base.length);
  const put = async (text: string, k?: Button[][]) => {
    const a = m.text ? await tg.edit(m.chat.id, m.message_id, text, entities, k) : null;
    // Telegram no longer lets the message be changed: the answer comes as a new one, so it is never silent.
    if ((!a || !a.ok) && !/not modified/i.test(a && !a.ok ? a.error : "")) await tg.send(m.chat.id, { text: esc(text.slice(base.length).trim() || "Here are the buttons again."), ...(k ? { buttons: k } : {}) });
  };
  const first = () => say.buttons({ token, choices: r.choices ?? [] });
  if (r.state === "open") { await tg.toast(query); return put(base, first()); }
  if (r.state === "ask") {
    await tg.toast(query);
    return put(base + MARK + (r.ask ?? "Are you sure?"), [[{ text: `Yes: ${r.label}`, data: `s:${token}:${r.choice ?? choice}` }], [{ text: "No, go back", data: `b:${token}:` }]]);
  }
  if (r.state === "case_no") { await tg.toast(query, r.note === "mail_type" ? "Type it now" : "Not possible"); return put(base + MARK + say.outcome(r), r.choices?.length ? first() : undefined); }
  await tg.toast(query, r.state === "done" ? "Saved" : r.state === "already" ? "Already decided" : "Too old");
  // The second of two quick taps: the first has just written the answer, or is writing it.
  if (r.state === "already" && r.via === "telegram" && r.at && Math.abs(d.now() - Date.parse(r.at)) < 60_000) return;
  let line = say.outcome(r);
  if (r.state === "done" && r.type === "order_held") {
    const sent = (await runMoves(d).catch(() => [])).find((x) => x.id === r.payload?.queue), released = r.choice === "released";
    line += sent && !sent.error ? (released ? " The order site has it and passes it to Taager." : " The order site has cancelled it.") : sent?.final ? (released ? " But it cannot reach Taager from here. Tell Claude." : " But the order site could not cancel it. Tell Claude.") : " The order site has not answered yet. I keep trying, and I tell you if it fails.";
  }
  return put(`${base}\n\n${line}`);
}

// ---- going out ----------------------------------------------------------------------------------------------------------
export async function runMoves(d: ChannelDeps): Promise<{ id: string; error: string | null; final: boolean }[]> {
  const moves = await d.rpc<Move[]>("owner_order_moves_take", {}), creds = new Map<string, Promise<WooCreds | null>>();
  return Promise.all((moves ?? []).map(async (m) => {
    if (!creds.has(m.store)) creds.set(m.store, d.woo(m.store as Market));
    const r = await moveOrder(m, await creds.get(m.store)!, d.fetch);
    await d.rpc("owner_order_move_done", { p_id: m.id, p_error: r.error, p_final: r.final });
    return { id: m.id, ...r };
  }));
}

async function summary(d: ChannelDeps, day: string): Promise<Out | null> {
  const [figures, todo] = [await read<say.Day | null>(d, null, "day", { day }), await read<say.Todo | null>(d, null, "todo")];
  return figures && todo ? say.dayMessage(figures, await visitors(d, day), `Yesterday, ${say.dayName(day)}`, todo) : null;
}
/** "Today", with yesterday's figures under it when there was anything; without them it still goes out. */
async function plan(d: ChannelDeps, t: Today, b: say.Item["buttons"]): Promise<Out> {
  const day = await read<say.Day | null>(d, null, "day", { day: t.yesterday }).catch(() => null);
  // While the model is on it adds a few sentences; the list itself never waits for it and never depends on it.
  const m = model(d), on = m ? await d.rpc<{ model_on?: boolean } | null>("master_model_state", {}).catch(() => null) : null;
  if (m && on?.model_on) { const facts = await d.rpc<MasterFacts>("master_answer_facts", {}).catch(() => null); if (facts) { t = { ...t, brief: await dailyBrief(facts, m).catch(() => null), week: t.week ? (await weeklyReview(facts, m).catch(() => null)) ?? t.week : t.week }; } }
  return say.todayMessage(t, day, day?.stores.some((s) => s.orders) ? await visitors(d, t.yesterday) : null, b);
}
const PLAIN = (o: Out) => o.text.replace(/<\/?b>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/**
 * Sends what is waiting, oldest and most urgent first. Each message is taken for two minutes and marked after Telegram
 * has it, so a crash sends it again and never loses it. When Telegram is down, slows us or the bot is blocked, the whole
 * batch goes back and waits.
 */
export async function deliver(d: ChannelDeps, seconds = 45): Promise<{ sent: number; failed: number }> {
  const until = d.now() + seconds * 1000; let sent = 0, failed = 0;
  while (d.now() < until) {
    const items = await d.rpc<say.Item[]>("owner_channel_take", { p_limit: 15 }); if (!items?.length) break;
    let stop: { error: string; wait: number | null } | null = null;
    for (const i of items) {
      const done = (chat: number | null, message: number | null, error: string | null, wait: number | null = null) => d.rpc("owner_channel_sent", { p_id: i.id, p_chat: chat, p_tg_message: message, p_error: error, p_wait: wait });
      if (i.via === "email") {
        const e = d.email, bad = !i.message && i.kind !== "case" ? null : e ? await sendMail({ from: e.from, to: [e.to], subject: i.kind === "case" ? `${i.payload["why"] === "news" ? "News in case" : "New case"} ${i.payload["case"]}, ${say.store(i.store)}` : `Customer message, ${say.store(i.store)}`, text: PLAIN(say.render(i)) }, e.key, "owner-channel-" + i.id, d.fetch) : "email_not_connected";
        await done(null, null, bad, bad === "email_not_connected" ? 3600 : null); if (bad) failed++; else sent++;
        continue;
      }
      if (!stop && d.now() >= until + 30_000) stop = { error: "out_of_time", wait: 1 };
      if (!d.tg) stop ??= { error: "telegram_not_connected", wait: 600 };
      if (stop || !i.chat) { await done(null, null, stop?.error ?? "no_chat", stop?.wait ?? null); failed++; continue; }
      if (i.kind === "erase") {
        const a = await d.tg!.edit(i.chat, Number(i.payload["tg_message"]), say.ERASED, undefined), over = a.ok || a.code === 400 || a.code === 403;
        await done(i.chat, null, over ? null : a.error, a.ok ? null : a.wait); if (over) sent++; else { failed++; if (a.code === 0 || a.code === 429) stop = { error: a.error, wait: a.wait }; }
        continue;
      }
      // A summary that cannot be put together yet waits; it is never sent half empty.
      const out = i.kind === "summary" ? await summary(d, String(i.payload["day"])).catch(() => null) : i.kind === "today" ? await plan(d, i.payload as unknown as Today, i.buttons) : say.render(await openItem(i, d.mailKey ?? null));
      if (!out) { await done(null, null, "summary_not_ready", 300); failed++; continue; }
      const file = i.kind === "social_file" ? i.payload["file"] : null, a = typeof file === "string" ? await d.tg!.sendFile(i.chat, file, out.text) : await d.tg!.send(i.chat, out);
      if (a.ok) { await done(i.chat, a.result.message_id, null); sent++; await sleep(d, 60); continue; }
      failed++;
      const wait = a.code === 403 ? 3600 : a.wait; await done(null, null, a.error, wait);
      if (a.code === 0 || a.code === 401 || a.code === 403 || a.code === 429 || a.code >= 500) stop = { error: a.error, wait };
    }
    if (stop) break;
  }
  return { sent, failed };
}

/**
 * Is the site up? Every ten minutes one small file that needs no database (the whole site), and one store's front page in
 * turn, so each store is opened once an hour: opening five pages every ten minutes would use up the database's traffic.
 */
export async function checkSite(d: ChannelDeps): Promise<void> {
  const opens = async (path: string) => { try { const r = await d.fetch(BRAND_ORIGIN + path, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(20_000) }); return r.status < 400; } catch { return false; } };
  const up = await opens("/robots.txt"); await d.rpc("owner_channel_site", { p_store: null, p_ok: up }); if (!up) return;
  const store = STORES[Math.floor(d.now() / 600_000) % 6]; if (!store) return;
  let ok = await opens("/" + store); await d.rpc("owner_channel_site", { p_store: store, p_ok: ok });
  // The next look at this store is an hour away: a failure is confirmed now.
  if (!ok) { await sleep(d, 5000); ok = await opens("/" + store); await d.rpc("owner_channel_site", { p_store: store, p_ok: ok }); }
}

export async function onTick(d: ChannelDeps, check: boolean): Promise<Record<string, unknown>> {
  const said: Record<string, unknown> = {}, run = async (name: string, f: () => Promise<unknown>) => { try { said[name] = (await f()) ?? "ok"; } catch (e) { said[name] = "failed"; console.error("owner_channel_" + name, e instanceof Error ? e.message.slice(0, 160) : "error"); } };
  await Promise.all([run("moves", async () => (await runMoves(d)).length), ...(check ? [run("site", () => checkSite(d))] : [])]);
  await run("messages", () => deliver(d));
  return said;
}

// ---- "Connect Telegram" in the admin page ---------------------------------------------------------------------------------
export class ConnectError extends Error { constructor(readonly code: string, readonly status: number) { super(code); } }
/** `asOwner` runs with the signed-in owner's own token: the database refuses anybody else before Telegram is touched. */
export async function connect(d: ChannelDeps, asOwner: Rpc, token: string, hook: string): Promise<{ code: string; until: string; bot: string; link: string }> {
  const now = await asOwner<{ linked: boolean }>("owner_channel_status", {}); if (now.linked) throw new ConnectError("already_linked", 409);
  const me = await d.tg!.call<{ username?: string }>("getMe", {}), bot = me.ok ? me.result.username ?? "" : ""; if (!me.ok || !bot) throw new ConnectError(!me.ok && me.code === 0 ? "telegram_down" : "bad_token", 502);
  const set = await d.tg!.call("setWebhook", { url: hook, secret_token: await webhookSecret(token), allowed_updates: ["message", "callback_query"], max_connections: 1, drop_pending_updates: true }); if (!set.ok) throw new ConnectError("telegram_down", 502);
  const code = newCode(), until = await asOwner<string>("owner_channel_code", { p_hash: await sha256(code), p_bot: bot });
  return { code, until, bot, link: `https://t.me/${bot}?start=${code}` };
}
