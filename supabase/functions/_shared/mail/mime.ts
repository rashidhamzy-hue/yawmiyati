// Reads one raw e-mail (docs/handoff/EMAIL-CASES.md). Runs in the mail program (workers/mail), before anything leaves it. Everything here is data
// from a stranger: no regular expression that can run for ever, a limit on every loop, and nothing is executed, opened or fetched.
// An attachment is counted, never decoded. Hidden text of an HTML mail is dropped: what a person cannot see must not steer anything.
export type Checks = { /** Cloudflare's own result was there and readable. */ known: boolean; spf: string; dkim: string; dmarc: string };
export type Mail = {
  id: string; from: string; name: string; /** More than one sender in the header: nobody honest does that. */ manyFrom: boolean; replyElsewhere: boolean; subject: string; text: string; cut: boolean;
  thread: string[]; date: string; attachments: number; checks: Checks; /** Sent by a machine: an answer could start a loop. */ auto: boolean; bounce: boolean; list: boolean;
  /** Hosts of the links in it, and whether one shows another address than it opens. */ links: string[]; oddLink: boolean; hidden: boolean; readable: boolean;
};
export const TEXT_MAX = 6000, HEADER_MAX = 65_536, HTML_MAX = 400_000, PARTS_MAX = 60, DEPTH_MAX = 6;
type Headers = [string, string][];
const latin = (b: Uint8Array): string => { let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return s; };
const toBytes = (s: string): Uint8Array => Uint8Array.from(s, (c) => c.charCodeAt(0) & 255);
function charset(b: Uint8Array, name: string): string {
  const n = name.toLowerCase().replace(/[^a-z0-9_.:-]/g, "") || "utf-8";
  // Mail programs often say nothing, or "us-ascii", for UTF-8.
  if (/^(?:utf-?8|us-ascii|ascii)$/.test(n)) return new TextDecoder("utf-8").decode(b);
  try { return new TextDecoder(n).decode(b); } catch { return new TextDecoder("utf-8").decode(b); }
}
const raw8 = (s: string): string => (/[\x80-\xff]/.test(s) ? charset(toBytes(s), "utf-8") : s);
function base64(s: string): Uint8Array {
  const clean = s.replace(/[^A-Za-z0-9+/_-]/g, "").replace(/-/g, "+").replace(/_/g, "/"), whole = clean.slice(0, clean.length - (clean.length % 4 === 1 ? 1 : 0));
  try { return toBytes(atob(whole)); } catch { return new Uint8Array(); }
}
const quoted = (s: string, underscore = false): Uint8Array => toBytes((underscore ? s.replace(/_/g, " ") : s.replace(/[ \t]+(?=\r?\n)/g, "").replace(/=\r?\n/g, "")).replace(/=([0-9A-Fa-f]{2})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16))));
/** "=?utf-8?B?…?=": neighbours are joined before decoding, because some programs cut a letter in two. */
export function words(s: string): string {
  const parts = s.slice(0, 8000).replace(/(\?=)\s+(?==\?)/g, "$1").split(/(=\?[^?\s]{1,40}\?[BbQq]\?[^?\s]*\?=)/); let out = "", hold: Uint8Array[] = [], set = "";
  const flush = () => { if (hold.length) { const all = new Uint8Array(hold.reduce((n, x) => n + x.length, 0)); let at = 0; for (const x of hold) { all.set(x, at); at += x.length; } out += charset(all, set); hold = []; } };
  for (const p of parts) {
    const m = /^=\?([^?*]+)(?:\*[^?]*)?\?([BbQq])\?([^?]*)\?=$/.exec(p);
    if (!m) { if (p) { flush(); out += raw8(p); } continue; }
    if (m[1]!.toLowerCase() !== set) flush(); set = m[1]!.toLowerCase(); hold.push(m[2]!.toLowerCase() === "b" ? base64(m[3]!) : quoted(m[3]!, true));
  }
  flush(); return out;
}
/** Letters nobody sees (zero width, direction marks, tag letters), broken halves and control characters go; the rest stays as written. */
export const seen = (s: string): string => s.toWellFormed().replace(/\ufffd+/g, " ").replace(/[\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufe00-\ufe0f\ufeff\u{e0000}-\u{e0fff}]/gu, "").replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, " ").normalize("NFC");
const line = (s: string, max: number): string => seen(s).replace(/\s+/g, " ").trim().slice(0, max).toWellFormed().replace(/\ufffd$/, "");

function split(s: string): { head: Headers; body: string } {
  const m = /\r?\n\r?\n/.exec(s.slice(0, HEADER_MAX)), end = m ? m.index : Math.min(s.length, HEADER_MAX), head: Headers = [];
  for (const l of s.slice(0, end).replace(/\r?\n[ \t]+/g, " ").split(/\r?\n/).slice(0, 400)) { const i = l.indexOf(":"); if (i > 0 && /^[!-9;-~]+$/.test(l.slice(0, i))) head.push([l.slice(0, i).toLowerCase(), l.slice(i + 1).trim()]); }
  return { head, body: m ? s.slice(end + m[0].length) : "" };
}
const get = (h: Headers, name: string): string => h.find((x) => x[0] === name)?.[1] ?? "";
function param(v: string, name: string): string { const m = new RegExp("(?:^|;)\\s*" + name + "\\*?=\\s*(?:\"([^\"]*)\"|([^;\\s]*))", "i").exec(v); return m ? m[1] ?? m[2] ?? "" : ""; }

/** One address of a header. Null when there is none or it is not an ordinary one. */
export function address(v: string): { address: string; name: string; many: boolean } | null {
  const bare = v.slice(0, 4000).replace(/"(?:[^"\\]|\\.)*"/g, (q) => q.replace(/[<>@,]/g, " ")), all = bare.match(/[^\s<>,;:"()[\]]{1,64}@[A-Za-z0-9.-]{1,253}/g) ?? [], inside = /<\s*([^\s<>]{1,64}@[A-Za-z0-9.-]{1,253})\s*>/.exec(bare)?.[1];
  // «real@bank.com <thief@x.y>»: the address in the brackets counts, and a second address in the name is a trick worth knowing.
  const found = (inside ?? all[0] ?? "").toLowerCase().replace(/\.$/, ""); if (!/^[a-z0-9._%+'=-]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*$/.test(found)) return null;
  return { address: found, name: line(words(v.replace(/<[^>]*>/g, " ").replace(/"/g, " ")), 120), many: new Set((bare.match(/<[^>]*@[^>]*>/g) ?? []).map((x) => x.toLowerCase())).size > 1 };
}
/** Only the first Authentication-Results field, and only when Cloudflare wrote it: a sender can add as many of their own below it. */
export function checksOf(head: Headers): Checks {
  const none: Checks = { known: false, spf: "none", dkim: "none", dmarc: "none" }, v = get(head, "authentication-results").replace(/\((?:[^()]|\([^()]*\))*\)/g, " ").replace(/"[^"]*"/g, " ");
  const [server = "", ...rest] = v.split(";"); if (!/^\s*mx\.cloudflare\.net(?:\s+\d+)?\s*$/i.test(server)) return none;
  const all = (k: string) => rest.flatMap((r) => { const m = new RegExp("^\\s*" + k + "\\s*=\\s*([a-z]+)", "i").exec(r); return m ? [m[1]!.toLowerCase()] : []; });
  const best = (k: string) => { const a = all(k); return a.includes("pass") ? "pass" : a[0] ?? "none"; }, dm = all("dmarc");
  // DMARC speaks about the address people see. Written for another domain, it says nothing here.
  const aligned = /header\.from\s*=\s*([a-z0-9.-]+)/i.exec(rest.find((r) => /^\s*dmarc\s*=/i.test(r)) ?? "")?.[1]?.toLowerCase(), from = address(get(head, "from"))?.address.split("@")[1] ?? "";
  return { known: true, spf: best("spf"), dkim: best("dkim"), dmarc: dm.length !== 1 ? "none" : dm[0] === "pass" && aligned && from !== aligned && !from.endsWith("." + aligned) ? "fail" : dm[0]! };
}

// ---- HTML: what a reader sees, as text --------------------------------------------------------------------------------------
const VOID = new Set(["br", "hr", "img", "input", "meta", "link", "area", "base", "col", "embed", "source", "track", "wbr"]), SILENT = new Set(["script", "style", "head", "title", "template", "noscript", "object", "svg", "select", "textarea", "iframe"]), BLOCK = /^(?:p|div|tr|li|ul|ol|table|h[1-6]|blockquote|section|article|header|footer|pre)$/;
const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", zwnj: "", zwj: "", shy: "", rlm: "", lrm: "", laquo: "«", raquo: "»", hellip: "…", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", copy: "©", reg: "®" };
const entities = (s: string): string => s.replace(/&(?:#(\d{1,7})|#[xX]([0-9a-fA-F]{1,6})|([A-Za-z]{2,10}));?/g, (all, d?: string, h?: string, n?: string) => { if (n) return ENT[n.toLowerCase()] ?? all; const c = d ? Number(d) : parseInt(h!, 16); return c > 0 && c <= 0x10ffff && !(c >= 0xd800 && c <= 0xdfff) ? String.fromCodePoint(c) : " "; });
function invisible(attrs: string): boolean {
  if (/(?:^|\s)hidden(?:\s|=|$)/i.test(attrs) || /aria-hidden\s*=\s*["']?true/i.test(attrs)) return true;
  const st = entities(/(?:^|\s)style\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs)?.slice(1).find(Boolean) ?? "").toLowerCase().replace(/\/\*.*?\*\//g, "").replace(/\s+/g, "");
  if (/display:none|visibility:(?:hidden|collapse)|mso-hide:all|(?:^|;)opacity:0(?:\.0*\d?)?(?:;|!|$)|font-size:(?:0|[01](?:\.\d+)?px|0?\.\d+(?:em|rem|pt)|1pt)|(?:max-)?(?:height|width):0(?:px|;|!|$)|text-indent:-\d{3,}|(?:left|top|right):-\d{3,}px|clip:rect\(0/.test(st)) return true;
  const c = /(?:^|;)color:([^;!]+)/.exec(st)?.[1], bg = /background(?:-color)?:([^;!]+)/.exec(st)?.[1], white = (x?: string) => !!x && /^(?:#fff(?:fff)?|white|transparent|rgba?\((?:255,){2}255|rgba\(.*,0(?:\.0+)?\))/.test(x);
  return !!c && (white(c) && (!bg || white(bg)) || c === bg);
}
const QUOTE = /gmail_quote|yahoo_quoted|moz-cite-prefix|divRplyFwdMsg|appendonsend|protonmail_quote/;
export const hostOf = (u: string): string => { const m = /^\s*(?:https?:)?\/\/(?:[^/?#@\s]*@)?([^/?#:\s]+)/i.exec(u); return m ? m[1]!.toLowerCase() : ""; };
export function htmlText(html: string): { text: string; links: string[]; oddLink: boolean; hidden: boolean } {
  const s = html.slice(0, HTML_MAX), out: string[] = [], links: string[] = [], stack: { tag: string; off: boolean }[] = []; let off = 0, i = 0, oddLink = false, hidden = false, a: { host: string; at: number } | null = null;
  const put = (t: string) => { if (!off) out.push(t); };
  while (i < s.length) {
    const lt = s.indexOf("<", i), t = s.slice(i, lt < 0 ? s.length : lt);
    if (t) { if (!off) put(entities(t.replace(/\s+/g, " "))); else if (!hidden && /\p{L}{3}/u.test(t) && !stack.some((x) => x.off && (SILENT.has(x.tag) || x.tag === "blockquote" || x.tag === "quote"))) hidden = true; }
    if (lt < 0) break;
    if (s.startsWith("<!--", lt)) { const e = s.indexOf("-->", lt + 4); i = e < 0 ? s.length : e + 3; continue; }
    const m = /^<(\/?)([A-Za-z][A-Za-z0-9:-]*)/.exec(s.slice(lt, lt + 40)); if (!m) { if (s[lt + 1] === "!" || s[lt + 1] === "?") { const e = s.indexOf(">", lt); i = e < 0 ? s.length : e + 1; } else { put("<"); i = lt + 1; } continue; }
    // The end of the tag, past quoted values that hold a ">".
    let e = lt + m[0].length, q = ""; for (; e < s.length; e++) { const c = s[e]!; if (q) { if (c === q) q = ""; } else if (c === '"' || c === "'") q = c; else if (c === ">") break; }
    if (e >= s.length && q) e = Math.max(s.indexOf(">", lt), lt + 1);
    const tag = m[2]!.toLowerCase(), attrs = s.slice(lt + m[0].length, e); i = e + 1;
    if (m[1]) {
      const at = stack.map((x) => x.tag === tag || (tag === "div" && x.tag === "quote")).lastIndexOf(true); if (at >= 0) for (const x of stack.splice(at)) if (x.off) off--;
      if (tag === "a" && a) { const shown = /(?:https?:\/\/)?((?:[a-z0-9-]+\.)+[a-z]{2,})/i.exec(out.slice(a.at).join("").trim()); if (shown && a.host && !sameSite(shown[1]!.toLowerCase(), a.host)) oddLink = true; a = null; }
      if (BLOCK.test(tag)) put("\n"); else if (tag === "td" || tag === "th") put(" "); continue;
    }
    if (tag === "br" || tag === "hr") put("\n"); else if (BLOCK.test(tag)) put("\n");
    if (tag === "a") { const href = entities(/(?:^|\s)href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs)?.slice(1).find(Boolean) ?? ""), host = hostOf(href); if (host && links.length < 40) links.push(host); if (/^\s*(?:javascript|data|vbscript):/i.test(href)) oddLink = true; a = { host, at: out.length }; }
    if (VOID.has(tag) || /\/\s*$/.test(attrs)) continue;
    const quote = tag === "blockquote" || QUOTE.test(attrs), o = SILENT.has(tag) || quote || invisible(attrs); if (stack.length < 400) { stack.push({ tag: quote && tag === "div" ? "quote" : tag, off: o }); if (o) off++; }
  }
  return { text: out.join("").replace(/[ \t\u00a0]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim(), links, oddLink, hidden };
}
const site = (h: string): string => h.split(".").slice(/\.(?:com|co|net|org|gov|edu)\.[a-z]{2}$/.test(h) ? -3 : -2).join(".");
export const sameSite = (a: string, b: string): boolean => site(a) === site(b);

// ---- The parts of the message -----------------------------------------------------------------------------------------------
type Found = { plain: string[]; html: string[]; attachments: number; parts: number; bad: boolean };
function walk(head: Headers, body: string, f: Found, depth: number): void {
  if (++f.parts > PARTS_MAX || depth > DEPTH_MAX) { f.bad = true; return; }
  const type = (get(head, "content-type") || "text/plain").toLowerCase(), raw = get(head, "content-type"), place = get(head, "content-disposition").toLowerCase(), kind = type.split(";")[0]!.trim();
  if (kind.startsWith("multipart/")) {
    const b = param(raw, "boundary"); if (!b || b.length > 200) { f.bad = true; return; }
    const mark = "--" + b, at: number[] = []; for (let i = body.startsWith(mark) ? 0 : body.indexOf("\n" + mark) + 1; at.length <= PARTS_MAX && (i > 0 || (i === 0 && body.startsWith(mark)));) { at.push(i); const n = body.indexOf("\n" + mark, i + mark.length); if (n < 0) break; i = n + 1; }
    if (!at.length) { f.bad = true; return; }
    for (let k = 0; k < at.length; k++) { const from = at[k]! + mark.length; if (body.startsWith("--", from)) break; const nl = body.indexOf("\n", from); if (nl < 0) break; const p = split(body.slice(nl + 1, at[k + 1] ?? body.length).replace(/\r?\n$/, "")); const lead = /^\r?\n/.exec(body.slice(nl + 1, nl + 3)); if (lead) walk([], body.slice(nl + 1 + lead[0].length, at[k + 1] ?? body.length), f, depth + 1); else walk(p.head, p.body, f, depth + 1); }
    return;
  }
  if (/^\s*attachment/.test(place) || !/^text\/(?:plain|html)$/.test(kind) || /filename/.test(place)) { if (!/^(?:message\/delivery-status|text\/rfc822-headers)$/.test(kind)) f.attachments++; return; }
  const how = get(head, "content-transfer-encoding").toLowerCase().trim(), cut = body.slice(0, HTML_MAX * 2), b = how === "base64" ? base64(cut) : how === "quoted-printable" ? quoted(cut) : toBytes(cut);
  (kind === "text/html" ? f.html : f.plain).push(charset(b, param(raw, "charset")));
}
/** What came before the answer: the older mails quoted under it. */
const OLD = /^(?:-{2,}\s*(?:original message|forwarded message|الرسالة الأصلية|رسالة معاد توجيهها)|_{20,}|on .{6,200} wrote:|في .{4,200}(?:كتب|كتبت).{0,120}:?|بتاريخ .{4,200}(?:كتب|كتبت).{0,120}|(?:from|من): .{0,200}@.{0,200})\s*$/iu;
export function newest(t: string): string {
  const all = t.split("\n"), at = all.findIndex((l, i) => OLD.test(l.trim().slice(0, 500)) || /^on .{6,200}$/i.test(l.trim().slice(0, 300)) && /^.{0,200}wrote:\s*$/i.test((all[i + 1] ?? "").trim().slice(0, 300)));
  const own = (at < 0 ? all : all.slice(0, at)).filter((l) => !/^\s*>/.test(l)).join("\n").trim(); return own;
}
const cutText = (t: string, max: number): string => (t.length <= max ? t : t.slice(0, max).toWellFormed().replace(/\ufffd$/, "").trimEnd());

/** `envelope`: the sender of the delivery itself, "" for a returned mail. */
export function readMail(bytes: Uint8Array, envelope: string, whole = true): Mail {
  const { head, body } = split(latin(bytes)), froms = head.filter((h) => h[0] === "from"), from = address(froms[0]?.[1] ?? ""), reply = address(get(head, "reply-to")), f: Found = { plain: [], html: [], attachments: 0, parts: 0, bad: false };
  walk(head, body, f, 0);
  const pages = f.html.slice(0, 5).map(htmlText), page = { text: pages.map((p) => p.text).join("\n"), links: pages.flatMap((p) => p.links), odd: pages.some((p) => p.oddLink), hidden: pages.some((p) => p.hidden) };
  const plain = seen(f.plain.join("\n").slice(0, HTML_MAX)).replace(/[ \t\u00a0]+/g, " ").trim(), full = plain || seen(page.text), text = (newest(full) || (/^\s*(?:fwd?|إعادة توجيه)\s*:/i.test(words(get(head, "subject"))) ? full : "")).replace(/\n{3,}/g, "\n\n").trim();
  const links = [...new Set([...page.links, ...(full.slice(0, 50_000).match(/https?:\/\/[^\s<>"')\]]{3,300}/gi) ?? []).map(hostOf)])].filter(Boolean).slice(0, 30);
  const bounce = envelope.trim() === "" || envelope.trim() === "<>" || /multipart\/report|message\/delivery-status/i.test(get(head, "content-type")) || /^(?:mailer-daemon|postmaster)@/.test(from?.address ?? ""), said = get(head, "auto-submitted").toLowerCase();
  return {
    id: line(get(head, "message-id"), 400), from: from?.address ?? "", name: from?.name ?? "", manyFrom: froms.length > 1 || !!from?.many, replyElsewhere: !!reply && !!from && !sameSite(reply.address.split("@")[1]!, from.address.split("@")[1]!),
    subject: line(words(get(head, "subject")), 300), text: cutText(text, TEXT_MAX), cut: text.length > TEXT_MAX || !whole, thread: [...new Set((get(head, "in-reply-to") + " " + get(head, "references")).match(/<[^<>\s]{3,300}>/g) ?? [])].slice(0, 10), date: line(get(head, "date"), 60), attachments: Math.min(f.attachments, 99),
    checks: froms.length > 1 || from?.many ? { ...checksOf(head), dmarc: "fail" } : checksOf(head), bounce,
    auto: bounce || (!!said && !/^no(?:\s|;|$)/.test(said)) || ["x-autoreply", "x-autorespond", "x-auto-response-suppress"].some((h) => get(head, h) !== "") && /auto|out of office|تلقائي/i.test(get(head, "subject") + get(head, "x-autoreply")) || /auto_reply|junk/i.test(get(head, "precedence")) || /^(?:no-?_?-?reply|donotreply|do-not-reply|notifications?|mailer|bounces?|alerts?|newsletter|automated?)(?:[+._-]|@)/.test(from?.address ?? ""),
    list: head.some((h) => h[0] === "list-unsubscribe" || h[0] === "list-id") || /bulk|list/i.test(get(head, "precedence")), links, oddLink: page.odd || links.some((h) => /^\d+(?:\.\d+){3}$|^xn--|\.xn--/.test(h)), hidden: page.hidden, readable: !f.bad && !!(text || page.text || f.attachments || get(head, "subject")),
  };
}
