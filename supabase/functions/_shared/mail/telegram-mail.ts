// E-mails and drafts in the owner's Telegram chat (docs/handoff/EMAIL-CASES.md). Opened for one message, shown to the one linked account, never logged.
import type { Item } from "../channel/messages.ts";
import type { MailView } from "../channel/cases.ts";
import { openAnswer, openMail, sealAnswer, shortAddress } from "./boxes.ts";
import { ANSWER_MAX, ownText } from "./draft.ts";
type Rpc = <T>(fn: string, args: Record<string, unknown>) => Promise<T>;
export async function openItem(i: Item, key: Uint8Array | null): Promise<Item> {
  if (!i.mail) return i;
  const m = key ? await openMail(i.mail.box, key, i.mail.id).catch(() => null) : null, draft = key && i.draft ? await openAnswer(i.draft.box, key, i.draft.id).catch(() => null) : null;
  const view: MailView = { text: m?.text ?? "", from: shortAddress(m?.from ?? ""), subject: m?.subject ?? "", failed: i.mail.failed, attachments: i.mail.attachments, draft: m ? draft : null, readable: !!m };
  return { ...i, view };
}
/** null = these words are not an answer. "sent on" = the new draft is on its way as a message with its buttons. */
export async function typedAnswer(rpc: Rpc, key: Uint8Array | null, user: number, typed: string): Promise<string | null> {
  if (!key) return null;
  const cancel = /^\/?cancel$/i.test(typed.trim()), t = await rpc<{ state: string; reply?: string; rev?: number } | null>("mail_typed", { p_user: user, p_cancel: cancel });
  if (!t) return null; if (t.state === "cancelled") return "The draft stays as it was."; if (t.state !== "type" || !t.reply) return "That draft was changed or answered meanwhile. Type <b>cases</b> for the newest one.";
  const text = ownText(typed); if (!text) return `That was not saved: an answer has 2 to ${ANSWER_MAX.toLocaleString("en-US")} characters. Press Change again.`;
  const rev = await rpc<number | null>("mail_draft_set", { p_reply: t.reply, p_rev: t.rev, p_box: await sealAnswer(text, key, t.reply) }); return rev ? "sent on" : "That draft was changed or answered meanwhile. Type <b>cases</b> for the newest one.";
}
