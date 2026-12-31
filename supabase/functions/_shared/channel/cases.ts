// Support cases as the owner reads them (docs/handoff/SUPPORT-2026-12-28.md): in Telegram, by e-mail and, with the same
// words, in the admin page. Built from support_card() of the database: no name, phone or address is in a card; a customer's
// own words and contact come beside it, from the message that is deleted after 90 days.
import { STORE_TITLE } from "../owner/analytics.ts";
import { isMarket } from "../brain/markets.ts";
import { esc, type Out } from "./telegram.ts";
import type { CustomerMessage } from "./messages.ts";

export type CaseCard = {
  case: string; store: string; kind: string; title: string; todo: string; source: "customer" | "orders"; state: string; opened_at: string; due_at: string; late: boolean; told: number; why?: string;
  order?: string; phone_matches?: boolean; order_known?: boolean; order_state?: string; delivered_at?: string; usd?: number; items?: { quantity: number; title: string }[]; lines?: number;
  return_until?: string; any_reason?: boolean; refund_page?: string; reason?: string; outcome?: string; refund_usd?: number;
  mail?: { mails: number; failed?: boolean; store_unknown?: boolean; attachments?: number; draft?: boolean; emptied?: boolean };
};
const store = (s: unknown): string => (isMarket(s) ? STORE_TITLE[s] : String(s ?? "").toUpperCase());
const usd = (n: number): string => (n < 0 ? "-$" : "$") + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const many = (n: number, one: string, more = one + "s"): string => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;
const when = (iso: string): string => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Beirut", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso)).replace(",", "");
const day = (iso: string): string => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Beirut", day: "numeric", month: "short" }).format(new Date(iso));

const STATE: Record<string, string> = { placed: "with Taager, not confirmed yet", failed: "never reached Taager", confirmed: "confirmed, not shipped yet", shipped: "on its way", delivered: "delivered", refused: "refused at the door, nothing was paid", returned: "back at Taager", cancelled: "cancelled", unreachable: "customer did not answer Taager", lost: "lost", unknown: "status unclear" };
/** What the owner must know to act, one short line each. */
export function caseFacts(c: CaseCard): string[] {
  const out: string[] = [];
  if (c.items?.length) out.push(...c.items.slice(0, 3).map((i) => `${i.quantity} × ${i.title}`), ...((c.lines ?? 0) > Math.min(3, c.items.length) ? [`and ${(c.lines ?? 0) - Math.min(3, c.items.length)} more`] : []));
  if (c.order_known === false) out.push("No order with this number exists. Ask the customer for the right one.");
  else if (c.order_state) out.push(`Order: ${STATE[c.order_state] ?? c.order_state}${c.delivered_at && c.order_state === "delivered" ? " on " + day(c.delivered_at) : ""}.`);
  if (c.phone_matches === false) out.push("Careful: the phone in the message is not the phone of this order. Tell this person nothing about the order.");
  if (c.source === "customer" && c.order_known && c.phone_matches === undefined) out.push("The contact is an e-mail address or could not be checked. Ask for the order's phone first.");
  if (c.return_until && c.state !== "refund") out.push(`Our return time runs until ${day(c.return_until)}${c.any_reason ? "." : ", for a faulty or different product only."}`);
  if (c.refund_page) out.push(`${c.refund_page} Not proven on a real order yet.`);
  return out;
}
export const caseHead = (c: CaseCard): string => c.state === "refund" ? "Money must go back" : c.title;
// ---- What the customer needs, in one sentence (31 Dec 2026) ---------------------------------------------------------------
const plain = (t: string): string => t.replace(/[\u064b-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").toLowerCase();
const WISH: Record<string, string> = {
  damaged: "a broken or faulty product put right", wrong: "the product that was ordered: another one came", missing_item: "the missing piece", return: "to send the product back", refund: "money back",
  warranty: "help with a product that stopped working after some time", late: "the parcel, which is late", lost_parcel: "the parcel: it is marked as delivered, but the customer says it never came", cancel: "the order cancelled",
  change: "a change to the order or the address", call_again: "another confirmation call", person: "to speak to a person", complaint: "an answer to a complaint", other: "an answer from a person",
};
/** Most serious first: these come before the wish itself. */
const URGENT: readonly (readonly [RegExp, string])[] = [
  [/حريق|حريقه|احترق|انحرق|ولع|دخان|شرار|شياط|انفجر|فرقع|\b(?:fire|smoke|burn(?:t|ed|ing)?|spark(?:s|ed)?|explod)/u, "Fire or smoke is mentioned."],
  [/كهربني|كهربتني|تكهرب|اتكهرب|صعق|جرح|انجرح|مستشفي|تورم|انتفخ|نزيف|(?:^| )الدم|حساسيه|تسمم|\b(?:shock(?:ed)?|injur|hurt|bleed|hospital)/u, "Somebody may be hurt."],
  [/محامي|محكمه|قضيه|بلاغ|شرطه|نيابه|حمايه المستهلك|وزاره التجاره|الامن الاقتصادي|\b(?:lawyer|court|police|sue|legal)\b/u, "A legal step is mentioned."],
  [/نصاب|حرامي|احتيال|كذاب|حسبي الله|فضيحه|افضح|اسوا(?!ن)|زعلان|قهر|\b(?:scam|fraud|thie(?:f|ves)|angry|furious|worst)\b/u, "The customer is angry."],
];
export function caseNeed(kind: string, text?: string | null): string {
  const t = plain(text ?? ""), first = URGENT.find(([re]) => re.test(t))?.[1];
  return `${first ? first + " " : ""}The customer wants ${WISH[kind] ?? WISH["other"]}.`;
}
/** An e-mail of the case, opened for this one message (mail/telegram-mail.ts). The address is shown shortened: Gmail has it whole. */
export type MailView = { text: string; from: string; subject: string; failed: boolean; attachments: number; /** The drafted answer, word for word as it would leave; null = none, or no longer the newest. */ draft: string | null; readable: boolean };
const CUT = 900;
/** Every line a stranger wrote carries a mark, so that no e-mail can look like a line of ours ("Drafted answer", "Sent"). */
const theirs = (t: string): string => t.replace(/[\ud800-\udbff]$/, "").split(/\r?\n|[\u2028\u2029\u0085\v\f]/).filter((x) => x.trim()).map((x) => "│ " + esc(x)).join("\n");
export const mailLines = (m: MailView): string[] => [
  ...(m.failed ? ["<b>Sender check failed</b>: this person may not be who they say. Nothing of an order is in the draft."] : []),
  m.readable ? (m.subject ? theirs(m.subject.slice(0, 150)) + "\n" : "") + (m.text ? theirs(m.text.slice(0, CUT)) + (m.text.length > CUT ? "\nThe rest is in Gmail." : "") : "The e-mail has no text.") : "I cannot open the text here. Read it in Gmail.",
  `By e-mail from ${esc(m.from)}.${m.attachments ? ` ${many(m.attachments, "attachment")}, see Gmail.` : ""}`];
export function caseMessage(c: CaseCard, m?: CustomerMessage | null, mail?: MailView | null, answered = false): string {
  const why = c.why === "reminder" ? "Reminder: " : c.why === "news" ? "Customer wrote again: " : "", head = caseHead(c);
  const todo = c.state === "refund" ? "Make sure the customer gets the money, then press what was paid back." : c.todo;
  return [`<b>${why}${esc(why ? head.charAt(0).toLowerCase() + head.slice(1) : head)}</b>`, `${store(c.store)}, case ${esc(c.case)}${c.order ? ", order " + esc(c.order) : ""}${typeof c.usd === "number" ? ", " + usd(c.usd) : ""}`, "",
    ...((m ?? mail) && c.state !== "refund" && c.kind !== "notice" ? [esc(caseNeed(c.kind, (m ?? mail)!.text)), ""] : []), ...(m ? [esc(m.text), "Answer: " + esc(m.contact), ""] : []), ...(mail ? [...mailLines(mail), ""] : []), ...caseFacts(c).map(esc), ...(caseFacts(c).length ? [""] : []), answered && mail?.draft ? `<b>Drafted answer</b>\n${esc(mail.draft)}\n` : `<b>To do</b>: ${esc(todo)}`, c.late ? `Late since ${when(c.due_at)}.` : `By ${when(c.due_at)}.`].join("\n");
}
const NO: Record<string, string> = { closed: "This case is already closed.", not_a_step: "This case has moved on. Type cases for its new buttons.", shipped: "The order already left, so it cannot be cancelled. Press “Too late, already shipped”.", no_order: "No order is linked to this case, so I cannot do that here.",
  mail_off: "Sending e-mails is switched off. Switch it on in the admin page, Settings, E-mails to the store. The draft stays.", mail_limit: "The 100 answers of 24 hours are used up. The draft stays: press Send again tomorrow, or answer in Gmail.", mail_changed: "This draft was changed or replaced. Use the newest message.",
  mail_already: "This answer was already sent, or is leaving now.", mail_gone: "This e-mail was emptied after 90 days.", mail_no_reply: "This sender cannot get an answer.", mail_type: "Type the new answer now, as one message. I show it to you before anything leaves. Type cancel to keep the draft.",
  no_amount: "The amount does not fit what was paid for this order.", not_paid: "This order was not paid: it is not marked as delivered. Nothing can go back." };
export const caseNo = (why: string | null | undefined): string => NO[why ?? ""] ?? "That does not fit this case. Nothing was changed.";
const AFTER: Record<string, string> = { taager: "I ask again in 2 days.", agreed: "I ask in 3 days whether the customer has the money.", answered: "I ask again in 3 days.", moving: "I ask again in 3 days.", later: "I write again tomorrow at 9:00.", lost: "The customer sees that the parcel did not arrive." };
export const caseAfter = (choice: string): string => AFTER[choice] ?? "The case is closed.";

export type CasesCount = { open: number; late: number; shown: number };
export const casesMessage = (c: CasesCount): Out => ({ text: !c.open ? "No open cases. Nothing is waiting." : `<b>${many(c.open, "open case")}</b>${c.late ? `, ${c.late} late` : ""}${c.open > c.shown ? `\nThe ${c.shown} most urgent are below. Type cases again for the rest.` : ""}` });

export type Figures = { cases_open: number; cases_late: number; stores: { store: string; ordering: boolean; orders_today: number; on_way_orders: number; on_way_usd: number; earned_usd: number; received_usd: number; received_30_usd: number; expected_usd: number; last_payout: string | null; no_cost: number; refunds_open: number; refunds_open_usd: number; last_sync: string | null }[] };
export function moneyMessage(f: Figures): Out {
  const sum = (k: "on_way_usd" | "expected_usd" | "received_30_usd" | "refunds_open_usd") => f.stores.reduce((n, s) => n + s[k], 0), used = f.stores.filter((s) => s.on_way_orders || s.earned_usd || s.received_usd || s.refunds_open), blind = f.stores.reduce((n, s) => n + s.no_cost, 0);
  if (!used.length) return { text: "<b>Money</b>\nNo order has earned anything yet." };
  return { text: ["<b>Money</b>", "Your profit, not the price the customer pays.", `Expected from Taager: <b>${usd(sum("expected_usd"))}</b>`, `Still on its way: ${usd(sum("on_way_usd"))}`, `Received in 30 days: <b>${usd(sum("received_30_usd"))}</b>`, ...(sum("refunds_open_usd") ? [`To give back to customers: ${usd(sum("refunds_open_usd"))}`] : []), "",
    ...used.map((s) => `<b>${store(s.store)}</b>: expected ${usd(s.expected_usd)}, on its way ${usd(s.on_way_usd)}, received ${usd(s.received_30_usd)}`), ...(blind ? [`${many(blind, "order")} without a known profit ${blind === 1 ? "is" : "are"} not counted.`] : []), "", "When Taager pays, type for example: <b>paid sa 120</b>"].join("\n") };
}
const REASON: Record<string, string> = { damaged: "broken or faulty", wrong: "wrong product", missing_item: "something missing", changed_mind: "changed their mind", late: "late or never arrived", other: "no reason known" };
export const reasonWord = (r: string): string => REASON[r] ?? r;
export type ReturnRow = { store: string; title: string; reason: string; cases: number; open: number; refunded_usd: number | null };
export const returnsMessage = (rows: ReturnRow[]): Out => ({ text: rows.length ? ["<b>Returns, last 60 days</b>", ...rows.slice(0, 15).map((r) => `${r.cases} × ${esc(r.title)}, ${store(r.store)}: ${reasonWord(r.reason)}${r.open ? `, ${r.open} open` : ""}${r.refunded_usd ? `, ${usd(r.refunded_usd)} paid back` : ""}`)].join("\n") : "<b>Returns</b>\nNone in the last 60 days." });
export type NearlyRow = { store: string; title: string; taager_id: number; pieces: number | null };
export const nearlyMessage = (rows: NearlyRow[]): Out => ({ text: rows.length ? ["<b>Nearly out at Taager</b>", ...rows.slice(0, 20).map((r) => `${esc(r.title)}, ${store(r.store)}: ${r.pieces === null ? "few left" : many(r.pieces, "piece") + " left"}`), ...(rows.length > 20 ? [`and ${rows.length - 20} more`] : [])].join("\n") : "<b>Nearly out</b>\nNo product on sale is nearly out." });
export type RefusedRows = { judge_orders: number; rows: { store: string; kind: "product" | "city"; title: string; finished: number; refused: number }[] };
export function refusedMessage(r: RefusedRows): Out {
  const part = (kind: string, head: string) => { const x = r.rows.filter((y) => y.kind === kind).slice(0, 7); return x.length ? ["", `<b>${head}</b>`, ...x.map((y) => `${esc(y.title)}, ${store(y.store)}: ${y.refused} of ${y.finished}`)] : []; };
  return { text: r.rows.length ? ["<b>Refused at the door, last 60 days</b>", ...part("product", "By product"), ...part("city", "By city"), "", `Do not judge a product or a city before ${r.judge_orders} finished orders.`].join("\n") : "<b>Refused at the door</b>\nNone in the last 60 days." };
}
/** "paid sa 120", "paid saudi arabia 120.50" */
export function paidLine(line: string): { store: string; usd: number } | null {
  const m = /^paid\s+([a-z ]+?)\s+(-?)\$?(\d{1,6}(?:\.\d{1,2})?)$/i.exec(line.replace(/,(?=\d{3}\b)/g, "")); if (!m) return null;
  const name = m[1]!.toLowerCase(), found = ({ sa: "sa", saudi: "sa", "saudi arabia": "sa", ksa: "sa", ae: "ae", uae: "ae", om: "om", oman: "om", eg: "eg", egypt: "eg", iq: "iq", iraq: "iq" } as Record<string, string>)[name], n = Number(m[3]) * (m[2] ? -1 : 1);
  return found && n ? { store: found, usd: n } : null;
}
