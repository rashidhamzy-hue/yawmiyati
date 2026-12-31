// The e-mail that leaves (docs/handoff/EMAIL-CASES.md): the name, the text, the case number. No picture, no link that follows anybody, one column, 17 px, right to left.
// Written with tables and inline styles only, because that is all every mail program understands.
import { BRAND } from "../brand.ts";
import { AR, EN } from "./words.ts";
export type Outgoing = { to: string; subject: string; text: string; html: string; headers: Record<string, string> };
const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const english = (t: string): boolean => !/[\u0621-\u064a]/.test(t);
export function outgoing(p: { to: string; subject: string; id: string; thread: string[]; text: string; caseNumber: string }): Outgoing {
  const en = english(p.text), w = en ? EN : AR, dir = en ? "ltr" : "rtl", side = en ? "left" : "right", name = en ? BRAND.nameLatin : BRAND.nameAr, foot = [w.by, w.caseLine(p.caseNumber)];
  const about = p.subject.replace(/[\r\n]+/g, " ").replace(/^(?:\s*(?:re|رد|fwd?)\s*:\s*)+/i, "").trim().slice(0, 150).toWellFormed(), font = "font-family:Tahoma,Arial,sans-serif";
  const body = p.text.split(/\n{2,}/).map((x) => `<p dir="${dir}" style="margin:0 0 16px;text-align:${side}">${esc(x).replace(/\n/g, "<br>")}</p>`).join("");
  const html = `<!DOCTYPE html><html lang="${en ? "en" : "ar"}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(name)}</title></head>`
    + `<body style="margin:0;padding:0;background:#f6f4f1"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f6f4f1"><tr><td align="center" style="padding:16px 8px">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" dir="${dir}" style="max-width:560px;background:#ffffff;border-radius:12px">`
    + `<tr><td dir="${dir}" style="padding:20px 20px 12px;border-bottom:1px solid #e6e1da;text-align:${side};${font};font-size:20px;font-weight:bold;color:#1f1f1f">${esc(name)}</td></tr>`
    + `<tr><td dir="${dir}" style="padding:20px 20px 4px;text-align:${side};${font};font-size:17px;line-height:1.7;color:#1f1f1f;word-break:break-word">${body}</td></tr>`
    + `<tr><td dir="${dir}" style="padding:12px 20px 20px;border-top:1px solid #e6e1da;text-align:${side};${font};font-size:13px;line-height:1.6;color:#5c5650">${foot.map(esc).join("<br>")}</td></tr></table></td></tr></table></body></html>`;
  // A whole address in <>, nothing else: a header of ours can never be widened by a header of theirs. The line may hold 2,048 bytes.
  const ids = [...p.thread, p.id].filter((x) => /^<[\x21-\x3b\x3d\x3f-\x7e]{3,300}>$/.test(x)), refs = ids.slice(-6), headers: Record<string, string> = {}, last = ids.includes(p.id) ? p.id : "";
  if (last) headers["In-Reply-To"] = last; if (refs.length) headers["References"] = [...new Set(refs)].join(" ");
  return { to: p.to, subject: "Re: " + (about || w.subject), text: p.text + "\n\n--\n" + foot.join("\n"), html, headers };
}
