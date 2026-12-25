#!/usr/bin/env node
/* Style census: how far the storefront's markup is from the design system (docs/DESIGN-SYSTEM.md).
   Counts, across src (components, routes and the components kept under src/lib and src/test): corner radii, buttons
   that are styled by hand, colours written in a component, font sizes outside the type scale, shadows and one-off
   spacing values.

   node scripts/style-census.mjs           the table
   node scripts/style-census.mjs --list    the table, then every finding with its file and line
   node scripts/style-census.mjs --check   exit 1 on a colour written in a component, a radius or font size off the
                                           scale, a shadow that is not a token, or a button styled by hand (CI: verify)
   node scripts/style-census.mjs --all     also read the unused shadcn primitives in src/components/ui

   What is read is what the stylesheet reads (src/styles.css: `@source`): src/components/ui is left out, because the
   store imports nothing from it and its classes are not in the CSS. Comments are not read. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = new Set(process.argv.slice(2));
const ALL = args.has("--all"), CHECK = args.has("--check"), LIST = args.has("--list");

// The scale (docs/DESIGN-SYSTEM.md, "Radius", "Type", "Shadows"). Keep in step with src/styles.css.
export const RADIUS_SCALE = ["none", "mark", "control", "card", "media", "full", "[inherit]"];
export const SHADOW_TOKENS = ["shadow-soft", "shadow-lift", "shadow-bar", "shadow-none"];
const PALETTE = "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
const COLOUR_PREFIX = "bg|text|border|ring|ring-offset|outline|from|via|to|fill|stroke|decoration|divide|accent|caret|placeholder|shadow";
const SPACING_PREFIX = "p[xytblrse]?|m[xytblrse]?|gap(?:-[xy])?|space-[xy]|w|h|size|min-w|min-h|max-w|max-h|top|bottom|left|right|start|end|inset(?:-[xy])?|basis|translate-[xy]|leading|tracking|scroll-m[tb]?|scroll-p[tb]?";

function files(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files(full, out);
    else if (/\.(tsx|ts)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) && entry.name !== "routeTree.gen.ts") out.push(full);
  }
  return out;
}
// Stands alone on purpose: the 500 page is served when the app (and its stylesheet) has failed, so it carries its own CSS.
const STANDALONE = [path.join("src", "lib", "error-page.ts")];
const shipped = (file) => !STANDALONE.some((name) => file.endsWith(name)) && (ALL || !file.includes(path.join("src", "components", "ui") + path.sep));
// Comments blanked out, character for character, so line numbers hold. `//` counts only after a space or punctuation
// (never the one in https://).
const blank = (m) => m.replace(/[^\n]/g, " ");
const withoutComments = (text) => text.replace(/\/\*[\s\S]*?\*\//g, blank).replace(/(^|[\s;{}(),])\/\/[^\n]*/g, blank);

/* The opening tag that starts at `start` (`<button`, `<a`, `<Link`): JSX holds `>` inside braces and strings, so the
   end is the first `>` outside both. */
function openingTag(text, start) {
  let depth = 0, quote = "";
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (quote) { if (c === quote && text[i - 1] !== "\\") quote = ""; continue; }
    if (c === '"' || c === "'" || c === "`") { quote = c; continue; }
    if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (c === ">" && depth === 0 && text[i - 1] !== "=") return text.slice(start, i + 1);
  }
  return text.slice(start, start + 400);
}
const lineOf = (text, index) => text.slice(0, index).split("\n").length;

/* A button styled by hand: a <button>, or a link dressed as one, that paints its own fill or frame with its own height
   or padding instead of taking a shared class (btn-primary, btn-outline, btn-quiet, btn-link, btn-icon, ym-chip, field,
   ym-tab, ym-option) or the Button component. A bare text button (no fill, no frame) is not counted. */
const SHARED = /\b(btn-(primary|outline|quiet|link|icon)|ym-chip|ym-option|ym-menu-row|field|skip-link)\b/;
function buttonFinding(tag) {
  const isButton = /^<button\b/.test(tag);
  if (SHARED.test(tag)) return null;
  const fill = /\bbg-(primary|foreground|gold|blush|accent|secondary|muted|card|background|surface|success|destructive|photo-foreground|photo-scrim)\b(?!\/)/.test(tag) || /\bbg-(black|white)\b/.test(tag);
  const frame = /(^|[\s"'`])border(-2)?[\s"'`]/.test(tag) || /\bborder-(primary|input|border|foreground)\b/.test(tag);
  const sized = /\b(h-(9|10|11|12|14)|min-h-(\[[^\]]+\]|9|10|11|12|14)|py-(1\.5|2|2\.5|3|3\.5|4)|px-(3|4|5|6|8))\b/.test(tag);
  const rounded = /\brounded(-[a-z0-9[\]._-]+)?\b/.test(tag);
  if (!(fill || frame) || !sized || !rounded) return null;
  if (!isButton && !/\b(font-bold|font-semibold|font-extrabold|justify-center)\b/.test(tag)) return null;
  const signature = (tag.match(/\b(bg-[a-z-]+(\/\d+)?|border(-[a-z0-9-]+)?|rounded(-[a-z0-9[\]._]+)?|h-\d+|min-h-(\[[^\]]+\]|\d+)|px-[\d.]+|py-[\d.]+)\b/g) || []).filter((t, i, a) => a.indexOf(t) === i).sort().join(" ");
  return signature;
}

export function census() {
  const rows = { radius: new Map(), offRadius: [], rawColour: [], namedColour: [], fontSize: new Map(), fontFindings: [], shadow: new Map(), offShadow: [], spacing: new Map(), handButtons: [], buttons: 0, sharedButtons: 0, files: 0 };
  const add = (map, key) => map.set(key, (map.get(key) || 0) + 1);
  for (const dir of ["src"]) {
    for (const file of files(path.join(ROOT, dir)).filter(shipped)) {
      rows.files++;
      const text = withoutComments(fs.readFileSync(file, "utf8")), rel = path.relative(ROOT, file);
      const at = (i) => `${rel}:${lineOf(text, i)}`;
      // Radii: every rounded-* utility, with or without a side (rounded-t-card) or a breakpoint.
      for (const m of text.matchAll(/(?<![\w-])rounded(?:-(?:[trblse]{1,2}))?(?:-(\[[^\]]+\]|[a-z0-9]+))?(?![\w-])/g)) {
        if (/^rounded-(?:[trblse]{1,2})$/.test(m[0]) && !/^rounded-(sm|md|lg|xl)$/.test(m[0])) { add(rows.radius, m[0]); rows.offRadius.push(`${at(m.index)} ${m[0]}`); continue; }
        const size = /^rounded-(sm|md|lg|xl)$/.test(m[0]) ? m[0].slice(8) : m[1] ?? "(bare)";
        add(rows.radius, m[0]);
        if (!RADIUS_SCALE.includes(size)) rows.offRadius.push(`${at(m.index)} ${m[0]}`);
      }
      // Colours written in a component: a literal value, an arbitrary colour utility, or Tailwind's own palette.
      for (const m of text.matchAll(/(?<![&\w/])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])|(?<![a-zA-Z-])(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/g)) rows.rawColour.push(`${at(m.index)} ${text.slice(m.index, m.index + 28).split(/[\s"'`]/)[0]}`);
      for (const m of text.matchAll(new RegExp(`(?<![\\w-])(?:${COLOUR_PREFIX})-(?:black|white|(?:${PALETTE})-\\d{2,3})(?:\\/\\d+)?(?![\\w-])`, "g"))) rows.namedColour.push(`${at(m.index)} ${m[0]}`);
      // Font sizes outside the scale: text-[11px], text-[1.9rem], text-[clamp(…)].
      for (const m of text.matchAll(/(?<![\w-])text-\[(?:[\d.]+(?:px|rem|em|vw)|clamp\([^\]]+\))\]/g)) { add(rows.fontSize, m[0]); rows.fontFindings.push(`${at(m.index)} ${m[0]}`); }
      for (const m of text.matchAll(/(?<![\w-])(?:drop-)?shadow(?:-(?:\[[^\]]+\]|sm|md|lg|xl|2xl|inner|none|soft|lift|bar))?(?![\w-])/g)) {
        if (/["'`\s:]$/.test(text[m.index - 1] ?? " ") === false) continue;
        add(rows.shadow, m[0]);
        if (!SHADOW_TOKENS.includes(m[0])) rows.offShadow.push(`${at(m.index)} ${m[0]}`);
      }
      for (const m of text.matchAll(new RegExp(`(?<![\\w-])-?(?:${SPACING_PREFIX})-\\[[^\\]]+\\]`, "g"))) add(rows.spacing, m[0]);
      // One field style: an input, select or textarea takes `field` or the control radius, never a card's.
      for (const m of text.matchAll(/<(input|select|textarea)\b/g)) {
        const tag = openingTag(text, m.index), wrong = /(?<![\w-])rounded-(card|media|full)(?![\w-])/.exec(tag);
        if (wrong) rows.offRadius.push(`${at(m.index)} <${m[1]}> ${wrong[0]} (a field takes rounded-control)`);
      }
      for (const m of text.matchAll(/<(button|a|Link)\b/g)) {
        const tag = openingTag(text, m.index);
        if (m[1] === "button") { rows.buttons++; if (SHARED.test(tag)) rows.sharedButtons++; }
        const signature = buttonFinding(tag);
        if (signature !== null) rows.handButtons.push(`${at(m.index)} <${m[1]}> ${signature}`);
      }
    }
  }
  return rows;
}

function table(r) {
  const sum = (map) => [...map.values()].reduce((a, b) => a + b, 0);
  const top = (map, n = 8) => [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k}×${v}`).join(", ");
  const signatures = new Set(r.handButtons.map((line) => line.split("> ")[1]));
  const lines = [
    ["Files read", r.files, ALL ? "src, with the unused primitives in src/components/ui" : "src, as the stylesheet reads it (without src/components/ui)"],
    ["Radius utilities, distinct", r.radius.size, top(r.radius, 12)],
    ["Radius uses off the scale", r.offRadius.length, `of ${sum(r.radius)} uses`],
    ["Buttons (<button>)", r.buttons, `${r.sharedButtons} on a shared class`],
    ["Buttons styled by hand", r.handButtons.length, `${signatures.size} distinct styles`],
    ["Colour values in a component", r.rawColour.length, "hex, rgb(), hsl(), oklch()"],
    ["Tailwind palette colours", r.namedColour.length, "black, white, amber-50 … instead of a token"],
    ["Font sizes off the scale, distinct", r.fontSize.size, `${sum(r.fontSize)} uses: ${top(r.fontSize, 6)}`],
    ["Shadow utilities, distinct", r.shadow.size, top(r.shadow, 12)],
    ["Shadow uses that are not a token", r.offShadow.length, `of ${sum(r.shadow)} uses`],
    ["One-off spacing values, distinct", r.spacing.size, `${sum(r.spacing)} uses (reported, not checked)`],
  ];
  const w0 = Math.max(...lines.map((l) => l[0].length)), w1 = Math.max(...lines.map((l) => String(l[1]).length));
  return lines.map((l) => `${l[0].padEnd(w0)}  ${String(l[1]).padStart(w1)}  ${l[2]}`).join("\n");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = census();
  console.log(table(r));
  const failing = [["radius off the scale", r.offRadius], ["colour value in a component", r.rawColour], ["Tailwind palette colour", r.namedColour], ["font size off the scale", r.fontFindings], ["shadow that is not a token", r.offShadow], ["button styled by hand", r.handButtons]];
  if (LIST || CHECK) for (const [name, found] of failing) if (found.length) console.log(`\n${name} (${found.length})\n` + found.join("\n"));
  if (LIST) console.log("\nspacing one-offs\n" + [...r.spacing.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${v}  ${k}`).join("\n"));
  if (CHECK) {
    const total = failing.reduce((n, [, found]) => n + found.length, 0);
    if (total) { console.error(`\nSTYLE CHECK FAILED: ${total} finding(s). Use a token or a shared class (docs/DESIGN-SYSTEM.md).`); process.exit(1); }
    console.log("\nStyle check passed: tokens only, one radius scale, one button set.");
  }
}
