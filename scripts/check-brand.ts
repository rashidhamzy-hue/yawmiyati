/**
 * Brand guard (run in CI with `bun scripts/check-brand.ts --check`).
 *
 * The store's name, Latin name and domain are written ONCE, in `supabase/functions/_shared/brand.ts` (the storefront
 * reads it through `src/lib/brand.ts`). This guard fails when:
 *   1. one of them is written as a literal anywhere else in the code a customer, a search engine or the owner reads
 *      (strings, template texts and JSX text of `src/` and `supabase/functions/`; comments do not count);
 *   2. a lowercase `yawmiyati` appears in a string that is not one of the identifier classes below (a storage key,
 *      an event name, a function name…: things that are NOT the brand and are not renamed with it);
 *   3. a file that carries the brand and cannot import it (brand-files.ts: manifest, colour tokens, workflow addresses) says something else;
 *   4. a logo file the configuration names is missing from `public/`.
 *
 *   --check    (default) fail on any finding
 *   --phrases  print every customer phrase that carries the name, for the Arabic review a rename needs
 *   --rename "<Arabic name>" "<Latin name>" [domain]   the code half of a rename in one step: edits the configuration (today's
 *              name goes into `former`), writes those files, and puts the new words into the tests and README
 *   --write    write the configuration into those files
 * No network, no build needed.
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { CONFIG, SKIP, scanSource, type Finding } from "./brand-scan";
import { BRAND_FILES } from "./brand-files";
import { BRAND, BRAND_ASSISTANT, brandFrom } from "../supabase/functions/_shared/brand";
import { marketDictionary } from "../src/lib/store/dictionary";

const ROOT = join(import.meta.dir, "..");
const SCAN_DIRS = ["src", "supabase/functions"];
const findings: Finding[] = [];

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) { if (name !== "node_modules") files(path, out); }
    else if (/\.tsx?$/.test(name)) out.push(path);
  }
  return out;
}

/** Every customer phrase that carries the name: what a person reads again when the name changes. */
function phrases(): { key: string; text: string }[] {
  const out: { key: string; text: string }[] = [];
  const walk = (value: unknown, key: string) => {
    if (typeof value === "string") { if (value.includes(BRAND.nameAr)) out.push({ key, text: value }); }
    else if (typeof value === "function") {
      let text = "";
      try { text = String((value as (...a: unknown[]) => unknown)("السعودية", 5)); } catch { text = ""; }
      if (text.includes(BRAND.nameAr)) out.push({ key: key + "()", text });
    } else if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${key}[${i}]`));
    else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) walk(v, key ? `${key}.${k}` : k);
  };
  walk(marketDictionary("sa"), "");
  return out;
}

/**
 * The whole code change of a rename. Tests say today's name on purpose, so they are rewritten with it; technical names
 * (storage keys, function names, the order sites' addresses) are left alone. Then: the logo files and docs/handoff/BRAND-RENAME.md.
 */
function rename([nameAr, nameLatin, domain = BRAND.domain]: string[]) {
  if (!nameAr || !nameLatin || !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain) || /["\\]/.test(nameAr + nameLatin)) { console.error('usage: --rename "<Arabic name>" "<Latin name>" [domain]'); process.exit(2); }
  const path = join(ROOT, CONFIG), set = (s: string, field: string, value: string) => s.replace(new RegExp(`(\\n  ${field}: )"[^"]*"`), (_m, head: string) => head + JSON.stringify(value));
  let config = readFileSync(path, "utf8");
  const old = { nameAr: BRAND.nameAr, nameLatin: BRAND.nameLatin, domain: domain === BRAND.domain ? "" : BRAND.domain };
  config = set(set(set(config, "nameAr", nameAr), "nameLatin", nameLatin), "domain", domain)
    .replace(/(\n {2}former: )\[[^\n]*\] as FormerName\[\]/, (_m, head: string) => head + JSON.stringify([old, ...BRAND.former]) + " as FormerName[]");
  writeFileSync(path, config);
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), was = BRAND.domain, dots = (s: string) => s.replaceAll(".", "\\.");
  const words = (s: string) => s
    .replace(new RegExp(`(?<!ops-[a-z]{2}\\.)(?<![a-z0-9-])(not)?${esc(was)}(?![a-z0-9-])`, "g"), (_m, not = "") => not + domain)
    .replaceAll(dots(was), dots(domain)).replaceAll(was.toUpperCase(), domain.toUpperCase()).replaceAll(BRAND.nameAr, nameAr)
    .replace(new RegExp(`(?<![A-Za-z_])${esc(BRAND.nameLatin)}(?![A-Za-z_])`, "g"), nameLatin)
    .replace(new RegExp(`(?<![A-Za-z_])${esc(BRAND.nameLatin.toUpperCase())}(?![A-Za-z_])`, "g"), nameLatin.toUpperCase());
  let changed = 0;
  for (const f of [join(ROOT, "README.md"), ...files(join(ROOT, "src")).filter((p) => SKIP.test(relative(ROOT, p).replace(/\\/g, "/")) && !/brand-config\.test|routeTree/.test(p))]) {
    const now = readFileSync(f, "utf8"), want = words(now);
    if (now !== want) { writeFileSync(f, want); changed++; }
  }
  console.log(`Renamed in ${CONFIG}; ${changed} test files and README say the new name. Next: bun scripts/check-brand.ts --write`);
}

const mode = process.argv.includes("--phrases") ? "phrases" : process.argv.includes("--write") ? "write" : "check";
const derived = brandFrom(BRAND);

if (process.argv.includes("--rename")) { rename(process.argv.slice(process.argv.indexOf("--rename") + 1)); process.exit(0); }
if (mode === "phrases") {
  const list = phrases();
  console.log(`Customer phrases that carry the name «${BRAND.nameAr}» (Saudi dictionary; the other four differ only in local facts): ${list.length}`);
  console.log(`The assistant's name is «${BRAND_ASSISTANT}» in ${list.filter((p) => p.text.includes(BRAND_ASSISTANT)).length} of them.\n`);
  for (const p of list) console.log(`${p.key}\n    ${p.text.length > 160 ? p.text.slice(0, 160) + "…" : p.text}`);
  process.exit(0);
}
if (mode === "write") {
  for (const f of BRAND_FILES) {
    const now = readFileSync(join(ROOT, f.path), "utf8"), want = f.write(now, derived);
    if (now !== want) writeFileSync(join(ROOT, f.path), want);
    console.log((now === want ? "Already right: " : "Wrote ") + f.path);
  }
  process.exit(0);
}

for (const dir of SCAN_DIRS) for (const path of files(join(ROOT, dir))) findings.push(...scanSource(relative(ROOT, path).replace(/\\/g, "/"), readFileSync(path, "utf8")));

const problems: string[] = findings.map((f) => `[literal] ${f.file}:${f.line}: ${f.what} is written here: ${JSON.stringify(f.text.length > 90 ? f.text.slice(0, 90) + "…" : f.text)}. Read it from the brand configuration (src/lib/brand.ts).`);
// Files that cannot import the configuration must say what it says.
for (const f of BRAND_FILES) {
  const now = existsSync(join(ROOT, f.path)) ? readFileSync(join(ROOT, f.path), "utf8") : null;
  if (now === null || now !== f.write(now, derived)) problems.push(`[file] ${f.path} differs from the brand configuration. Run: bun scripts/check-brand.ts --write`);
}
for (const [token, colour] of Object.entries(BRAND.colours)) if (!readFileSync(join(ROOT, "src/styles.css"), "utf8").includes(`\n  --${token}: ${colour.css};`)) problems.push(`[colour] src/styles.css has no token --${token} with the configuration's value.`);
for (const [name, path] of Object.entries(BRAND.assets)) if (!existsSync(join(ROOT, "public", path))) problems.push(`[logo] ${name}: public${path} does not exist.`);
for (const s of BRAND.social) if (!/^https:\/\/\S+$/.test(s.url) || !s.label.trim()) problems.push(`[social] ${s.network}: needs an https address and an Arabic label.`);
if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(BRAND.domain)) problems.push("[domain] BRAND.domain must be a bare lowercase domain (no https://, no path).");

if (problems.length) {
  console.error(problems.join("\n"));
  console.error(`\nBrand guard failed: ${problems.length} finding(s).`);
  process.exit(1);
}
console.log(`Brand guard passed: the name, the Latin name and the domain are written only in ${CONFIG}; ${BRAND_FILES.length} files that cannot import it and ${Object.keys(BRAND.assets).length} logo files match it; ${phrases().length} customer phrases carry the name.`);
