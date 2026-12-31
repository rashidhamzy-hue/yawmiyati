// Builds the generated files of the e-mail cases (docs/handoff/EMAIL-CASES.md):
//   supabase/functions/_shared/mail/helper.gen.js   the helper's own words and rules, for the function (the name still comes from brand.ts)
//   workers/mail/built/mail.js                       the whole mail program in one file, ready for Cloudflare
//   workers/mail/built/wrangler.json                 its settings (the address comes from brand.ts; the two secrets are set by hand)
// bun scripts/mail/build.ts --write    after a change to the helper, the brand or the mail program
// bun scripts/mail/build.ts --check    (CI) fails when a file is older than its sources
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { mailAddress } from "../../supabase/functions/_shared/mail/words";
const root = resolve(import.meta.dir, "../.."), write = process.argv.includes("--write");
async function bundle(entry: string, keepBrand: boolean): Promise<string> {
  const out = await Bun.build({ entrypoints: [resolve(root, entry)], target: "browser", format: "esm", minify: { whitespace: true, syntax: true, identifiers: false },
    ...(keepBrand ? { plugins: [{ name: "brand", setup(b) { b.onResolve({ filter: /(?:^|\/)brand(?:\.ts)?$/ }, () => ({ path: "../brand.ts", external: true })); } }] } : {}) });
  if (!out.success) throw new AggregateError(out.logs, "build failed"); 
  // Bun keeps the spelling of the source ("../brand"); the builder of Supabase finds a file only by its full name, and deno check does not notice (31 Dec 2026).
  const text = keepBrand ? (await out.outputs[0]!.text()).replace(/(\bfrom\s*|\bimport\s*\(?\s*)"\.\.\/brand"/g, '$1"../brand.ts"') : await out.outputs[0]!.text();
  const short = text.match(/\b(?:from|import)\s*\(?\s*"\.{1,2}\/[^"]*"/g)?.filter((v) => !/\.(?:ts|js)"$/.test(v)); if (short?.length) throw new Error(entry + ": an import without its ending: " + short[0]);
  return text;
}
const HEAD = (from: string) => `// Generated from ${from} by scripts/mail/build.ts. Do not edit: bun scripts/mail/build.ts --write\n`;
const FILES = [
  { out: "supabase/functions/_shared/mail/helper.gen.js", entry: "scripts/mail/helper-entry.ts", keepBrand: true },
  { out: "workers/mail/built/mail.js", entry: "workers/mail/src/index.ts", keepBrand: false },
];
const BUN = "1.3.14"; // the version of the CI: another one writes other bytes
if (Bun.version !== BUN) { console.error(`This needs Bun ${BUN}, not ${Bun.version}. Run: npx --yes bun@${BUN} scripts/mail/build.ts ${write ? "--write" : "--check"}`); process.exit(1); }
/** Cloudflare's settings for the mail program. The address comes from brand.ts; no secret is in it. */
const SETTINGS = JSON.stringify({ name: "store-mail", main: "mail.js", no_bundle: true, compatibility_date: "2026-12-01", workers_dev: false, preview_urls: false, triggers: { crons: ["* * * * *"] }, observability: { enabled: true },
  send_email: [{ name: "EMAIL", allowed_sender_addresses: [mailAddress()] }], vars: { FUNCTION_URL: "https://skhtunkknshvolturqlm.supabase.co/functions/v1/yawmiyati-mail" } }, null, 2) + "\n";
let old = 0;
for (const f of [...FILES, { out: "workers/mail/built/wrangler.json", entry: "", keepBrand: false }]) {
  const text = f.entry ? HEAD(f.entry) + await bundle(f.entry, f.keepBrand) : SETTINGS, path = resolve(root, f.out); let now = ""; try { now = readFileSync(path, "utf8"); } catch { /* not built yet */ }
  if (/\bprocess\.env\b|import\.meta/.test(text)) throw new Error(f.out + " would read something only the store has");
  if (now === text) continue;
  if (write) { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, text); console.log(`written: ${f.out} (${Math.round(text.length / 1024)} KB)`); } else { old++; console.error(`out of date: ${f.out}. Run: bun scripts/mail/build.ts --write`); }
}
if (old) process.exit(1); if (!write) console.log("The built files are up to date.");
