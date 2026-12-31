// The few words of an e-mail that the helper does not have already: how it begins, how it ends. Everything else in an answer comes from the helper
// (helper.gen.js) and the store's published facts. Checked by the page checker's own language rules in src/test/mail-draft.test.ts.
import { BRAND } from "../brand.ts";
export const signature = (): string => [BRAND.guideName, BRAND.nameAr].filter(Boolean).join("، ");
export const mailAddress = (): string => BRAND.contact || "hi@" + BRAND.domain;
export const AR = {
  hello: "أهلًا بك،", writeBoth: "اكتب الرقمين في ردّك على هذه الرسالة.", writeIt: "اكتبه في ردّك على هذه الرسالة.", subject: "ردّ على رسالتك",
  by: "أعدّ هذا الرد مساعد آلي، وراجعه فريقنا قبل إرساله.", caseLine: (n: string) => `رقم الحالة: ${n}`, thanks: "شكرًا على رسالتك.",
};
export const EN = {
  hello: "Hello,", writeBoth: "Please write both numbers in your reply to this e-mail.", writeIt: "Please write it in your reply to this e-mail.", subject: "Our answer to your message",
  by: "Prepared by our AI helper and checked by our team before it was sent.", caseLine: (n: string) => `Case number: ${n}`, thanks: "Thank you for your message.",
};
