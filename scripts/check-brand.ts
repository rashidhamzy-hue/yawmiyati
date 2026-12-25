/**
 * Brand guard (run in CI with `bun scripts/check-brand.ts --check`).
 *
 * The store's name, Latin name and domain are written ONCE, in `supabase/functions/_shared/brand.ts` (the storefront
 * reads it through `src/lib/brand.ts`). This guard fails when:
 *   1. one of them is written as a literal anywhere else in the code a customer, a search engine or the owner reads
 *      (strings, template texts and JSX text of `src/` and `supabase/functions/`; comments do not count);
 *   2. a lowercase `yawmiyati` appears in a string that is not one of the identifier classes below (a storage key,
 *      an event name, a function name…: things that are NOT the brand and are not renamed with it);
 *   3. `public/site.webmanifest` no longer says what the configuration says;
 *   4. a logo file the configuration names is missing from `public/`.
 *
 *   --check    (default) fail on any finding
 *   --phrases  print every customer phrase that carries the name, for the Arabic review a rename needs
 *   --write    rewrite public/site.webmanifest from the configuration
 * No network, no build needed.
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { CONFIG, scanSource, type Finding } from "./brand-scan";
import { BRAND, BRAND_ASSISTANT, brandManifest } from "../supabase/functions/_shared/brand";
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

const mode = process.argv.includes("--phrases") ? "phrases" : process.argv.includes("--write") ? "write" : "check";
const manifestPath = join(ROOT, "public", BRAND.assets.manifest);

if (mode === "phrases") {
  const list = phrases();
  console.log(`Customer phrases that carry the name «${BRAND.nameAr}» (Saudi dictionary; the other four differ only in local facts): ${list.length}`);
  console.log(`The assistant's name is «${BRAND_ASSISTANT}» in ${list.filter((p) => p.text.includes(BRAND_ASSISTANT)).length} of them.\n`);
  for (const p of list) console.log(`${p.key}\n    ${p.text.length > 160 ? p.text.slice(0, 160) + "…" : p.text}`);
  process.exit(0);
}
if (mode === "write") {
  writeFileSync(manifestPath, brandManifest());
  console.log("Wrote public" + BRAND.assets.manifest + " from the brand configuration.");
  process.exit(0);
}

for (const dir of SCAN_DIRS) for (const path of files(join(ROOT, dir))) findings.push(...scanSource(relative(ROOT, path).replace(/\\/g, "/"), readFileSync(path, "utf8")));

const problems: string[] = findings.map((f) => `[literal] ${f.file}:${f.line}: ${f.what} is written here: ${JSON.stringify(f.text.length > 90 ? f.text.slice(0, 90) + "…" : f.text)}. Read it from the brand configuration (src/lib/brand.ts).`);
// The manifest is a static file: it must say what the configuration says.
try {
  const have = JSON.stringify(JSON.parse(readFileSync(manifestPath, "utf8"))), want = JSON.stringify(JSON.parse(brandManifest()));
  if (have !== want) problems.push("[manifest] public" + BRAND.assets.manifest + " differs from the brand configuration. Run: bun scripts/check-brand.ts --write");
} catch { problems.push("[manifest] public" + BRAND.assets.manifest + " is missing or is not JSON. Run: bun scripts/check-brand.ts --write"); }
for (const [name, path] of Object.entries(BRAND.assets)) if (!existsSync(join(ROOT, "public", path))) problems.push(`[logo] ${name}: public${path} does not exist.`);
for (const s of BRAND.social) if (!/^https:\/\/\S+$/.test(s.url) || !s.label.trim()) problems.push(`[social] ${s.network}: needs an https address and an Arabic label.`);
if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(BRAND.domain)) problems.push("[domain] BRAND.domain must be a bare lowercase domain (no https://, no path).");

if (problems.length) {
  console.error(problems.join("\n"));
  console.error(`\nBrand guard failed: ${problems.length} finding(s).`);
  process.exit(1);
}
console.log(`Brand guard passed: the name, the Latin name and the domain are written only in ${CONFIG}; the manifest and ${Object.keys(BRAND.assets).length} logo files match it; ${phrases().length} customer phrases carry the name.`);
