#!/usr/bin/env bun
// Session mode: checks a session's page answers with the build's own checker (parseContent) BEFORE they are sent,
// so a page that breaks a rule is fixed in the session instead of coming back as an "f_" rewrite request.
//   bun scripts/session-check.ts <answers.json> <requests.json> <market>
// answers.json : the answers file (array of {batch_id, custom_id, answer}); only c_ and f_ answers are checked.
// requests.json: [{custom_id, user}] where user is the request's user message (params.messages[0].content).
// Prints one line per page: "ok c_1_2" or the issues and the checker's exact notes. Exit 1 when any page fails.
import { readFileSync } from "node:fs";
import { parseContent, type SetPiece } from "../supabase/functions/_shared/brain/prompts.ts";
import { extractJson } from "../supabase/functions/_shared/brain/anthropic.ts";

const [answersPath, requestsPath, market] = process.argv.slice(2);
if (!answersPath || !requestsPath || !market) { console.error("usage: session-check.ts <answers.json> <requests.json> <market>"); process.exit(2); }
const answers = JSON.parse(readFileSync(answersPath, "utf8")) as { custom_id: string; answer: { content?: { type: string; text?: string }[] } }[];
const requests = new Map((JSON.parse(readFileSync(requestsPath, "utf8")) as { custom_id: string; user: string }[]).map((r) => [r.custom_id.replace(/^f_/, "c_"), r.user]));

/** The product JSON inside <product>…</product>, for its set pieces. */
function piecesOf(user: string): SetPiece[] {
  const m = /<product>([\s\S]*?)<\/product>/.exec(user);
  if (!m) return [];
  try {
    const p = JSON.parse(m[1]) as { bundle_contents?: { sku?: string; quantity?: number; name?: string; about?: string }[] };
    return (p.bundle_contents ?? []).filter((b) => typeof b.sku === "string").map((b) => ({ sku: b.sku!, quantity: Number(b.quantity ?? 1), name: b.name ?? null, about: b.about ?? null }));
  } catch { return []; }
}

let bad = 0;
for (const a of answers) {
  if (!/^[cf]_/.test(a.custom_id) || !Array.isArray(a.answer?.content)) continue;
  const user = requests.get(a.custom_id.replace(/^f_/, "c_"));
  if (!user) { console.log(`?? ${a.custom_id}: no request text given`); bad++; continue; }
  const text = a.answer.content.filter((b) => b.type === "text").map((b) => b.text ?? "").join("");
  const pieces = piecesOf(user);
  const aboutText = pieces.map((p) => p.about ?? "").join(" ");
  const page = parseContent(extractJson(text), { market: market as never, sourceText: user + " " + aboutText, setPieces: pieces });
  if (page.issues.length) { bad++; console.log(`FIX ${a.custom_id}: ${page.issues.join(", ")}\n  ${page.language_notes.join("\n  ")}`); }
  else console.log(`ok  ${a.custom_id}${page.removed_claims.length ? "  (removed: " + page.removed_claims.join("; ") + ")" : ""}`);
}
process.exit(bad ? 1 : 0);
