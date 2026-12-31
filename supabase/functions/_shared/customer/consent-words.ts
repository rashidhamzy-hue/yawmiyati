// The two consent sentences of the order form, in ONE place (owner, 31 Dec 2026; docs/handoff/CUSTOMER-DATA.md). The order form shows them, the
// privacy page quotes them, and the server stores the very sentence beside each tick, with its version, the date and the store.
// TO CHANGE A SENTENCE (a lawyer's reading, a new platform): add a NEW version below and raise CONSENT_VERSION. Never edit an old version: it is
// what earlier customers agreed to, and src/test/consent-words.test.ts fails when an old one changes. Standard Arabic, general address.
export const CONSENT_KINDS = ["offers", "ads"] as const;
export type ConsentKind = (typeof CONSENT_KINDS)[number];
export const CONSENT_VERSION = 1;
/** The stores whose order forms show the boxes (owner: Saudi Arabia and the UAE first). Elsewhere no tick is shown and none is taken. */
export const CONSENT_STORES: readonly string[] = ["sa", "ae"];
export const CONSENT_WORDS: Readonly<Record<number, Readonly<Record<ConsentKind, string>>>> = {
  1: {
    offers: "أوافق على أن تصلني عروض المتجر برسائل على رقم هاتفي. يمكنني إيقافها متى شئت.",
    ads: "أوافق على مشاركة رمز مشفّر لرقم هاتفي مع سناب شات وتيك توك وميتا (فيسبوك وإنستغرام) لعرض إعلانات المتجر لي. يمكنني سحب موافقتي متى شئت.",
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
