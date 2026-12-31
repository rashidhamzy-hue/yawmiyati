// The two consent sentences of the order form, in ONE place (owner, 31 Dec 2026; docs/handoff/CUSTOMER-DATA.md). The order form shows them, the
// privacy page quotes them, and the server stores the very sentence beside each tick, with its version, the date and the store.
// NOT CHECKED BY A LAWYER. Version 2 (31 Dec 2026) was read against the official Saudi and UAE texts: docs/handoff/PRIVACY-WORDS.md.
// TO CHANGE A SENTENCE (a lawyer's reading, a new platform): add a NEW version below and raise CONSENT_VERSION. Never edit an old version: it is
// what earlier customers agreed to, and src/test/consent-boxes.test.tsx fails when an old one changes. Standard Arabic, general address.
import { BRAND } from "../brand.ts";

export const CONSENT_KINDS = ["offers", "ads"] as const;
export type ConsentKind = (typeof CONSENT_KINDS)[number];
export const CONSENT_VERSION = 2;
/** The stores whose order forms show the boxes (owner: Saudi Arabia and the UAE first). Elsewhere no tick is shown and none is taken. */
export const CONSENT_STORES: readonly string[] = ["sa", "ae"];
export const CONSENT_WORDS: Readonly<Record<number, Readonly<Record<ConsentKind, string>>>> = {
  1: {
    offers: "أوافق على أن تصلني عروض المتجر برسائل على رقم هاتفي. يمكنني إيقافها متى شئت.",
    ads: "أوافق على مشاركة رمز مشفّر لرقم هاتفي مع سناب شات وتيك توك وميتا (فيسبوك وإنستغرام) لعرض إعلانات المتجر لي. يمكنني سحب موافقتي متى شئت.",
  },
  // Who sends, about what, and that the companies may work outside her country (Saudi regulation, articles 11, 28 and 29; UAE law, articles 6 and 23).
  2: {
    offers: `أوافق على أن يرسل إليّ متجر ${BRAND.nameAr} رسائل إعلانية على رقم هاتفي عن عروضه ومنتجاته وعن طلباتي السابقة. يمكنني إيقافها متى شئت.`,
    ads: `أوافق على أن يشارك متجر ${BRAND.nameAr} رمزًا مشفّرًا لرقم هاتفي مع سناب شات وتيك توك وميتا (فيسبوك وإنستغرام)، وقد تعالجه خارج بلدي، لتعرض لي إعلانات المتجر. يمكنني سحب موافقتي متى شئت.`,
  },
};
export const consentShown = (store: string): boolean => CONSENT_STORES.includes(store);
export const consentWords = (version: number = CONSENT_VERSION): Readonly<Record<ConsentKind, string>> => CONSENT_WORDS[version] ?? CONSENT_WORDS[CONSENT_VERSION]!;
export type Tick = { kind: ConsentKind; version: number; wording: string };
/** What the browser sent, read strictly: only a real `true`, only a version the server knows, only in a store that shows the boxes. The wording is the server's own. */
export function ticksOf(store: string, sent: unknown): Tick[] {
  if (!consentShown(store) || !sent || typeof sent !== "object" || Array.isArray(sent)) return [];
  const s = sent as Record<string, unknown>, version = s["version"];
  if (typeof version !== "number" || !Number.isInteger(version) || !CONSENT_WORDS[version]) return [];
  return CONSENT_KINDS.filter((k) => s[k] === true).map((kind) => ({ kind, version, wording: CONSENT_WORDS[version]![kind] }));
}
