// Messages to customers who ticked the first box, prepared and OFF (owner, 31 Dec 2026; docs/handoff/CUSTOMER-MESSAGES.md).
// THE ONE PLACE for the three messages' sentences. A change is a new version number: the old sentences stay, so that it can always be said
// which words a customer received. NOT CHECKED BY A LAWYER: read against the official texts only (docs/handoff/PRIVACY-WORDS.md). There is no sender in this repository: this file writes
// a text, it sends nothing.
// Rules the sentences keep: general address (never the feminine form); no price, no percent, no "offer ends", no urgency; nothing that shows
// we know something private; the store's name from brand.ts; every message ends with the way to stop.
import { BRAND, BRAND_ORIGIN } from "../brand.ts";

export const MESSAGE_KINDS = ["after_delivery", "refill", "back"] as const;
export type MessageKind = (typeof MESSAGE_KINDS)[number];
export const MESSAGE_VERSION = 1;
type Words = Readonly<Record<MessageKind, (f: { brand: string; about: string; link: string }) => string>>;
export const MESSAGE_WORDS: Readonly<Record<number, Words>> = {
  1: {
    after_delivery: (f) => `مرحبًا، وصل طلبك رقم ${f.about} من ${f.brand}. هل كل شيء على ما يرام؟ إن كانت لديك ملاحظة فاكتب لنا من هنا: ${f.link}`,
    refill: (f) => `مرحبًا من ${f.brand}. مرّ شهر على وصول «${f.about}». إن احتجت إليه مرة أخرى تجده هنا: ${f.link}`,
    back: (f) => `مرحبًا من ${f.brand}. «${f.about}» متوفر الآن من جديد: ${f.link}`,
  },
};
export const STOP_WORDS: Readonly<Record<number, (link: string) => string>> = { 1: (link) => `لإيقاف هذه الرسائل: ${link}` };

/** The stop link of one message: the privacy page of her store, where one button stops the messages. */
export const stopLink = (store: string, token: string): string => `${BRAND_ORIGIN}/${store}/info/privacy?stop=${token}`;

export type DueMessage = { id: string; kind: MessageKind; about: string; title: string | null; stop_token: string };
/** The text of one message, or null when it cannot be written honestly (a product without a title, a token that is not one). */
export function messageText(store: string, m: DueMessage, version: number = MESSAGE_VERSION): string | null {
  const words = MESSAGE_WORDS[version], stop = STOP_WORDS[version];
  if (!words || !stop || !/^[0-9a-f-]{36}$/.test(m.stop_token) || !/^(sa|ae|om|eg|iq)$/.test(store)) return null;
  const product = m.kind !== "after_delivery";
  if (product && !(m.title ?? "").trim()) return null;
  const link = product ? `${BRAND_ORIGIN}/${store}/p/${encodeURIComponent(m.about)}` : `${BRAND_ORIGIN}/${store}/help`;
  return words[m.kind]({ brand: BRAND.nameAr, about: product ? (m.title as string).trim().slice(0, 80) : m.about, link }) + "\n" + stop(stopLink(store, m.stop_token));
}
