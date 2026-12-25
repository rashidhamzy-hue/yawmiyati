#!/usr/bin/env node
// Picture studio (session 16): copies studio pictures into the public Storage bucket "product-media".
// A session cannot reach Supabase Storage and must never commit a photo to git. So the workflow "Studio pictures upload"
// first re-makes each approved picture from the supplier's photo (scripts/picture-studio.py reproduce: same pinned model
// and settings, kept only when it matches the outline the session approved), then this script:
//   1. reads the results (one JSON line per picture: id, ok, sha256, sha256_360) and the files in <dir>,
//   2. refuses any file whose sha256 differs from its result line,
//   3. creates the bucket if it is missing (public, JPEG only, 5 MB a file),
//   4. uploads studio/<uuid>.jpg and studio/360/<uuid>.jpg (never overwrites a different file),
//   5. asks for the stored file's headers and compares its MD5 (the ETag) and size with ours. Nothing is downloaded: reading every
//      picture back counted as egress (session 22).
// Writes nothing to the database: the session's migration registers the pictures and uses them (studio_restore).
// Usage: node studio-upload.mjs <results.jsonl> <dir>
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const PROJECT = "skhtunkknshvolturqlm", ORIGIN = `https://${PROJECT}.supabase.co`, BUCKET = "product-media";
const MGMT = process.env.SUPABASE_ACCESS_TOKEN;
const ID = /^studio-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.jpg$/;
const md5 = (buf) => createHash("md5").update(Buffer.from(buf)).digest("hex");
/** True when the public file is ours: same MD5 (ETag of a single-part upload) and same size, read from the headers only. */
export async function sameStored(url, body, fetcher = fetch) {
  const r = await fetcher(url, { method: "HEAD", headers: { "cache-control": "no-cache" } });
  if (!r.ok) return false;
  const size = r.headers.get("content-length");
  return (r.headers.get("etag") ?? "").replace(/^W\//, "").replace(/"/g, "") === md5(body) && (size === null || Number(size) === body.length);
}
const sha = (buf) => createHash("sha256").update(Buffer.from(buf)).digest("hex");

async function serviceKey() {
  const r = await fetch(`https://api.supabase.com/v1/projects/${PROJECT}/api-keys?reveal=true`, { headers: { authorization: "Bearer " + MGMT } });
  if (!r.ok) throw Error("could not read the project's keys: " + r.status);
  const keys = await r.json();
  const k = keys.find((x) => x.type === "secret" && x.api_key) ?? keys.find((x) => x.name === "service_role" && x.api_key);
  if (!k) throw Error("no server key found for the project");
  return k.api_key;
}
export function readResults(text) {
  return text.split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l)).filter((r) => r.ok === true).map((r) => {
    if (!ID.test(r.id ?? "") || !/^[0-9a-f]{64}$/.test(r.sha256 ?? "") || !/^[0-9a-f]{64}$/.test(r.sha256_360 ?? "")) throw Error("bad result line: " + JSON.stringify(r).slice(0, 200));
    return r;
  });
}
async function main() {
  const [resultsPath, dir] = process.argv.slice(2);
  if (!resultsPath || !dir) throw Error("usage: studio-upload.mjs <results.jsonl> <dir>");
  const items = readResults(readFileSync(resultsPath, "utf8"));
  const key = await serviceKey();
  const auth = { authorization: "Bearer " + key, apikey: key };
  const b = await fetch(`${ORIGIN}/storage/v1/bucket/${BUCKET}`, { headers: auth });
  if (b.status !== 200) {
    const c = await fetch(`${ORIGIN}/storage/v1/bucket`, { method: "POST", headers: { ...auth, "content-type": "application/json" },
      body: JSON.stringify({ id: BUCKET, name: BUCKET, public: true, file_size_limit: 5 * 1024 * 1024, allowed_mime_types: ["image/jpeg"] }) });
    if (!c.ok) throw Error("could not create the bucket: " + c.status + " " + (await c.text()).slice(0, 300));
    console.log("bucket product-media created (public, JPEG only)");
  }
  let done = 0, failed = 0;
  for (const it of items) {
    const uuid = ID.exec(it.id)[1];
    try {
      for (const [file, path, want] of [[`${uuid}.jpg`, `studio/${uuid}.jpg`, it.sha256], [`${uuid}.360.jpg`, `studio/360/${uuid}.jpg`, it.sha256_360]]) {
        const body = readFileSync(join(dir, file));
        if (sha(body) !== want) throw Error("file differs from its result line: " + file);
        const url = `${ORIGIN}/storage/v1/object/public/${BUCKET}/${path}`;
        if (await sameStored(url, body)) continue;   // already there, the same file
        const up = await fetch(`${ORIGIN}/storage/v1/object/${BUCKET}/${path}`, { method: "POST",
          headers: { ...auth, "content-type": "image/jpeg", "cache-control": "max-age=31536000", "x-upsert": "false" }, body });
        if (!up.ok) throw Error(`upload ${path}: ${up.status} ${(await up.text()).slice(0, 200)}`);
        if (!(await sameStored(url, body))) throw Error("the stored file differs: " + path);
      }
      done++;
      console.log(`${it.id}: uploaded and checked`);
    } catch (e) { failed++; console.log(`${it.id}: FAILED ${e.message}`); }
  }
  console.log(`${done} written of ${items.length}, ${failed} failed`);
  if (failed) process.exit(1);
}
if (import.meta.url === "file://" + process.argv[1]) main().catch((e) => { console.error("FAILED: " + e.message); process.exit(1); });
