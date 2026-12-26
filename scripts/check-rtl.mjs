#!/usr/bin/env node
/* Right-to-left guard (26 Dec 2026, docs/handoff/ACCESSIBILITY-RTL-2026-12-26.md).
   The store is Arabic and right to left, so its layout is written with logical properties: `ms-`/`me-`, `ps-`/`pe-`,
   `start-`/`end-`, `text-start`/`text-end`, `rounded-s-`/`rounded-e-`, `border-s`/`border-e`. A physical class
   (`ml-4`, `left-0`, `text-right`, `rounded-tl-…`, `space-x-…`) only looks right by accident and breaks the moment
   the same component is reused in the other direction.

   node scripts/check-rtl.mjs           the counts
   node scripts/check-rtl.mjs --list    every finding with its file and line
   node scripts/check-rtl.mjs --check   exit 1 on a finding (CI: verify)

   What it fails, in the storefront's code (src, without tests and the unused shadcn primitives):
   1. a physical-direction utility class;
   2. a physical property in src/styles.css (`left:`, `margin-right:`, `text-align: left` …);
   3. a right-pointing arrow icon (in a right-to-left page "forward" points left, so the store uses ArrowLeft and
      ChevronLeft for "more" and "next").
   A line that must stay physical says why with `rtl-ok` in a comment on that line (CSS: the line or the one above).
   Comments are not read otherwise. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = new Set(process.argv.slice(2));
const CHECK = args.has("--check"), LIST = args.has("--list");

/* Left to right on purpose, or not part of the store a shopper sees. */
export const ALLOW = [
  ["src/components/owner/", "the owner's pages are English and left to right"],
  ["src/routes/admin.tsx", "the owner's dashboard is English and left to right"],
  ["src/routes/admin_.details.tsx", "the owner's older dashboard is English and left to right"],
  ["src/lib/store/simulation/", "offline demonstrations, not imported by any store page"],
  ["src/lib/error-page.ts", "the 500 page carries its own CSS"],
  ["src/routeTree.gen.ts", "generated"],
  ["src/test/", "tests"],
];

const VARIANT = "(?:[a-z0-9\\[\\]()=:>&*@_.-]+:)*";
// A physical utility with a value (ml-4, -left-1, sm:rounded-tl-card, space-x-2) or one that stands alone (text-left).
export const PHYSICAL_CLASS = new RegExp(
  "(?<![\\w-])" + VARIANT + "!?-?(?:left|right|ml|mr|pl|pr|rounded-[lr]|rounded-[tb][lr]|border-[lr]|scroll-m[lr]|scroll-p[lr]|space-x|divide-x)-[a-z0-9\\[\\]./%()+_,-]+"
  + "|(?<![\\w-])" + VARIANT + "(?:text-left|text-right|float-left|float-right|clear-left|clear-right|border-l|border-r|origin-left|origin-right)(?![\\w-])", "g");
export const PHYSICAL_CSS = /(?:^|[\s;{])(?:(?:margin|padding|border)-(?:left|right)(?:-[a-z]+)?|left|right)\s*:|(?:text-align|float|clear)\s*:\s*(?:left|right)\b/;
export const RIGHT_ARROW = /<(?:ArrowRight|ChevronRight|ChevronsRight|ArrowUpRight|ArrowDownRight|MoveRight|ArrowBigRight|CircleArrowRight|ChevronRightCircle)\b/g; // drawn icons only: the key name "ArrowRight" is not one

/** Comments out, line numbers kept. `rtl-ok` survives as a marker on its line. */
export function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, (m) => (m.includes("rtl-ok") ? "/*rtl-ok*/" : "") + m.replace(/[^\n]/g, ""))
    .replace(/(?<![:"'`\w\\])\/\/.*$/gm, (m) => (m.includes("rtl-ok") ? "/*rtl-ok*/" : ""));
}
/** Findings of one source file: [{line, kind, text}]. */
export function scanSource(source) {
  const out = [];
  stripComments(source).split("\n").forEach((line, i) => {
    if (line.includes("rtl-ok")) return;
    for (const m of line.matchAll(PHYSICAL_CLASS)) out.push({ line: i + 1, kind: "class", text: m[0] });
    for (const m of line.matchAll(RIGHT_ARROW)) out.push({ line: i + 1, kind: "arrow", text: m[0] });
  });
  return out;
}
/** Findings of a stylesheet. */
export function scanCss(source) {
  const out = [], lines = stripComments(source).split("\n");
  lines.forEach((line, i) => {
    if (line.includes("rtl-ok") || (i > 0 && lines[i - 1].includes("rtl-ok") && !lines[i - 1].replace("/*rtl-ok*/", "").trim())) return;
    const m = PHYSICAL_CSS.exec(line);
    if (m) out.push({ line: i + 1, kind: "css", text: m[0].trim() });
  });
  return out;
}

function files(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files(full, out);
    else if (/\.(tsx|ts|css)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) out.push(full);
  }
  return out;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const findings = [];
  let read = 0;
  for (const file of files(path.join(ROOT, "src"))) {
    const rel = path.relative(ROOT, file).split(path.sep).join("/");
    if (ALLOW.some(([prefix]) => rel.startsWith(prefix))) continue;
    read++;
    const source = fs.readFileSync(file, "utf8");
    for (const f of rel.endsWith(".css") ? scanCss(source) : scanSource(source)) findings.push({ file: rel, ...f });
  }
  const count = (kind) => findings.filter((f) => f.kind === kind).length;
  console.log(`right-to-left guard: ${read} files read; physical classes ${count("class")}, physical CSS properties ${count("css")}, right-pointing arrows ${count("arrow")}`);
  if (LIST || (CHECK && findings.length)) for (const f of findings) console.log(`  ${f.file}:${f.line}  ${f.kind}  ${f.text}`);
  if (CHECK && findings.length) {
    console.error(`\nright-to-left guard: ${findings.length} finding(s). Use the logical class (ms-/me-, ps-/pe-, start-/end-, text-start/text-end, rounded-s-/rounded-e-, border-s/border-e) or, where the physical side is meant, say why with "rtl-ok" in a comment on that line.`);
    process.exit(1);
  }
}
