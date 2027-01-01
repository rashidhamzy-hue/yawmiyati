/**
 * The brand guard's reading of one source file (used by `scripts/check-brand.ts` and by `src/test/brand-config.test.ts`).
 * It reads strings, template texts, JSX text and regular expressions through the TypeScript parser, so a comment that
 * names the store is not a finding and an address inside a string is not mistaken for a comment.
 */
import ts from "typescript";
import { BRAND } from "../supabase/functions/_shared/brand";

/** The one file that may write the brand. */
export const CONFIG = "supabase/functions/_shared/brand.ts";
/** Not scanned: tests and fixtures (they assert today's words on purpose) and generated code. */
export const SKIP = /(^|\/)(test|fixtures|__tests__)\/|\.test\.tsx?$|routeTree\.gen\.ts$|\.d\.ts$/;

/**
 * The names this guard looks for: today's configuration AND the name the code was written with, so that after a
 * rename both a forgotten old literal and a newly typed new one are caught.
 */
const LEGACY = { nameAr: "يومياتي", nameLatin: "Yawmiyati", domain: "yawmiyati.shop" };
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const uniq = (list: string[]) => [...new Set(list.filter(Boolean))];
const DISPLAY: { what: string; re: RegExp }[] = [
  { what: "the Arabic name", re: new RegExp(uniq([LEGACY.nameAr, BRAND.nameAr, ...BRAND.former.map((f) => f.nameAr)]).map(esc).join("|")) },
  { what: "the Latin name", re: new RegExp("(?<![A-Za-z_])(?:" + uniq([LEGACY.nameLatin, BRAND.nameLatin, ...BRAND.former.map((f) => f.nameLatin)]).map(esc).join("|") + ")(?![A-Za-z_])") },
  { what: "the domain", re: new RegExp("(?<![a-z0-9-])(?:" + uniq([LEGACY.domain, BRAND.domain, "yawmiyati.com", ...BRAND.former.map((f) => f.domain)]).map(esc).join("|") + ")(?![a-z0-9-])", "i") },
];

/**
 * Identifier classes: a lowercase `yawmiyati` inside one of these is a technical name, not the brand. None of them is
 * shown to a customer; each stays as it is on a rename (docs/handoff/BRAND-RENAME.md says what changing it would cost).
 */
const IDENTIFIERS: { why: string; re: RegExp }[] = [
  { why: "browser storage key (renaming loses stored carts, consent, the chosen store)", re: /yawmiyati\.(?!shop\b|com\b)[a-z_]+(?:\.[a-z0-9_]*)*/g },
  { why: "storage key, DOM id, body class, fixture or draft id written with a hyphen", re: /(?:mobile-|data-|x-)?yawmiyati-[a-z0-9-]+(?::v\d+)?/g },
  { why: "browser event name or storage namespace", re: /yawmiyati:[a-z-]*/g },
  { why: "environment variable name", re: /(?:VITE_)?YAWMIYATI_[A-Z_]+/g },
  { why: "internal cache address that never leaves the Worker", re: /public-copy\.yawmiyati\.invalid/g },
  { why: "data kind tag of an offline report", re: /yawmiyati_[a-z_]+/g },
];
export type Finding = { file: string; line: number; what: string; text: string };

/** Arabic vowel marks are no letters: «يوميّاتي» is the same name as «يومياتي» (it stood in seven search titles unseen until 1 Jan 2027). */
const VOWEL_MARKS = /[\u064b-\u0652\u0670\u0640]/g;
const bare = (s: string) => s.replace(VOWEL_MARKS, "");

function checkText(findings: Finding[], file: string, line: number, text: string) {
  for (const d of DISPLAY) if (d.re.test(bare(text))) { findings.push({ file, line, what: d.what, text }); return; }
  if (!/yawmiyati/i.test(text)) return;
  let rest = text;
  for (const id of IDENTIFIERS) rest = rest.replace(id.re, "");
  if (/yawmiyati/i.test(rest)) findings.push({ file, line, what: "a `yawmiyati` that is not a known identifier", text });
}

/** Brand literals in one source file (`file` is its path from the repository root, with forward slashes). */
export function scanSource(file: string, source: string): Finding[] {
  const findings: Finding[] = [];
  if (file === CONFIG || SKIP.test(file)) return findings;
  if (!/yawmiyati/i.test(source) && !DISPLAY.some((d) => d.re.test(bare(source)))) return findings;
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const visit = (node: ts.Node) => {
    const text = ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node) || ts.isJsxText(node) || ts.isRegularExpressionLiteral(node)
      ? node.text : null;
    if (text) checkText(findings, file, sf.getLineAndCharacterOfPosition(node.getStart()).line + 1, text);
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return findings;
}

