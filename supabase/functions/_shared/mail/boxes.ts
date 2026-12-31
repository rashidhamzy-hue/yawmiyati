// What of an e-mail is kept, and only sealed: AES with a key of its own (function secret CASE_MAIL_KEY), outside the database, bound to its row.
import { open, seal } from "../crypto/sealed.ts";
export type Kept = { from: string; name: string; subject: string; text: string; cut: boolean; id: string; thread: string[]; date: string; why: string; hidden: boolean; elsewhere: boolean };
const bytes = (s: string) => new TextEncoder().encode(JSON.stringify(s)).length;
/** A box holds 20,000 bytes; an e-mail in a script of three or four bytes a letter is cut a little earlier. */
export function fit(text: string, max = 14_000): string { let t = text; while (bytes(t) > max) t = t.slice(0, Math.floor(t.length * Math.min(0.95, max / bytes(t)))).toWellFormed().replace(/\ufffd$/, ""); return t; }
export const sealMail = (m: Kept, key: Uint8Array, id: string) => seal({ ...m, text: fit(m.text), subject: fit(m.subject, 1200), name: fit(m.name, 600) }, key, "case mail", [id]);
export const openMail = (box: string, key: Uint8Array, id: string) => open<Kept>(box, [key], "case mail", [id]);
export const sealAnswer = (text: string, key: Uint8Array, id: string) => seal({ text }, key, "case answer", [id]);
export const openAnswer = async (box: string, key: Uint8Array, id: string) => (await open<{ text: string }>(box, [key], "case answer", [id])).text;
export const shortAddress = (a: string): string => { const [n = "", h = ""] = a.split("@"); return h ? `${n.slice(0, 2)}•••@${h}` : "an unknown sender"; };
