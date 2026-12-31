// Mails that hold a key to something (docs/handoff/EMAIL-CASES.md): a sign-in code, a password, a reset link. They are never copied anywhere. The
// mail program itself decides it, so such a mail does not even reach our function: only "one more of them" does.
import type { Mail } from "./mime.ts";
export const plain = (t: string): string => t.replace(/[\u064b-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0)).toLowerCase();
const CODE = /\b(?:(?:verification|security|confirmation|log-?in|sign-?in|access|auth(?:entication)?|one[- ]time|recovery|backup|activation|2fa|two[- ]factor) (?:codes?|pin|passwords?|passcodes?|links?)|otps?|passcodes?|magic link|reset (?:your |the |my )?password|password reset|(?:new|temporary|your|my|the) password|verify (?:your|this) (?:e-?mail|account|identity|device)|confirm (?:your|this) (?:e-?mail|account|sign|log)|(?:new|unusual) (?:sign|log)-?in|is your .{0,40}\bcode|your .{0,40}\bcode is)\b|(?:رمز|كود|رقم) (?:ال)?(?:تحقق|تفعيل|تاكيد|دخول|امان|سري|مرور|مره واحده)|(?:كلمه|كلمات) (?:ال)?(?:مرور|سر)|الرمز السري|(?:رمزك|كودك) (?:هو|لل)|اعاده تعيين (?:كلمه|الرمز|رمز)|رابط (?:الدخول|التفعيل|تسجيل الدخول)/;
const TOKEN = /(?:^|[^\d+-])\d{3}[ -]?\d{1,5}(?!\d|[.,]\d)|\b(?=[a-z]*\d)(?=\d*[a-z])[a-z0-9]{6,10}\b/;
/** Code words and either a machine that wrote them, or something that looks like the code or the link itself. */
export function isSecret(m: Pick<Mail, "subject" | "text" | "auto" | "list" | "links">): boolean {
  const t = plain(m.subject + "\n" + m.text), at = CODE.exec(t); if (!at) return false;
  if (m.auto || m.list) return true;
  const near = t.slice(Math.max(0, at.index - 80), at.index + at[0].length + 160).replace(/\b(?:sa|ae|om|eg|iq)[ _#-]{0,3}\d{7}\b/g, " ");
  return TOKEN.test(near) || m.links.length > 0;
}
/** In a customer's own mail: card numbers, their three digits and passwords are blacked out before anything is kept. Order and phone numbers stay. */
export function maskSecrets(text: string): string {
  const D = "[\\d٠-٩۰-۹]";
  // Written in one piece, in fours, or 4-6-5 (Amex). An order number with a phone after it has as many digits and is not a card.
  const G = "[ -]", four = `${D}{4}`;
  return text.replace(new RegExp(`(^|[^\\d+٠-٩۰-۹])(?:${D}{13,19}|${four}${G}${four}${G}${four}(?:${G}${D}{1,4}){1,2}|${four}${G}${D}{6}${G}${D}{5})(?!${D})`, "g"), "$1[card number removed]")
    .replace(new RegExp(`((?:cvv2?|cvc2?|security code|رمز الأمان|الرقم السري|رمز التحقق|كود التحقق|verification code|\\botp\\b|\\bpin\\b)[^\\d٠-٩۰-۹\\n]{0,20})${D}{3,8}(?!${D})`, "gi"), "$1[removed]")
    .replace(/((?:pass(?:word|code)|كلمة (?:المرور|السر)|كلمه (?:المرور|السر)|الباسورد)\s*(?:is|هي|هو)?\s*[:=：]?\s*)(?=\S*[\d!@#$%^&*])\S{4,60}/gi, "$1[removed]");
}
