/**
 * Session mode, page rewrites: reads export/<store>/pages.json, and for every page that addresses the shopper in the
 * feminine prints what is left after scripts/session-voice.py. Usage:
 *   bun scripts/session-voice-check.ts <revise file>          every page in a revise file must come out clean
 *   bun scripts/session-voice-check.ts --count <pages.json>   how many exported pages still need the rewrite
 * A page is clean when no text the shopper reads has a feminine form, dialect, banned wording or a spelling fault.
 */
import { readFileSync } from "node:fs";
import { languageFindings } from "../supabase/functions/_shared/brain/language-rules";

type Page = { listing_id: string; sku?: string; store?: string; content: Record<string, unknown> };
const TEXT_KEYS = ["title", "subtitle", "benefit_line", "description", "bullets", "specs", "in_box", "how_to_use", "faq", "image_alt", "set_pieces", "seo"];
function texts(v: unknown, out: string[] = []): string[] {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => texts(x, out));
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) if (k !== "keywords" && k !== "slug" && k !== "sku") texts(x, out);
  return out;
}
export function pageFindings(content: Record<string, unknown>): string[] {
  const text = TEXT_KEYS.flatMap((k) => texts(content[k])).join("\n");
  return languageFindings(text, "sa", { address: true }).map((f) => f.why + ": «" + f.hit + "»");
}
if (import.meta.main) {
  const count = process.argv[2] === "--count", file = process.argv[count ? 3 : 2]!;
  const pages = JSON.parse(readFileSync(file, "utf8")) as Page[];
  let bad = 0;
  for (const p of pages) {
    const f = pageFindings(p.content);
    if (!f.length) continue;
    bad++;
    if (!count) console.log((p.sku ?? p.listing_id) + ": " + [...new Set(f)].slice(0, 6).join(" · "));
  }
  console.log(`${pages.length} pages, ${bad} with findings`);
  if (!count && bad) process.exit(1);
}
