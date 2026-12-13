#!/usr/bin/env node
// Picture studio (session 16): copies approved studio pictures into the public Storage bucket "product-media".
// A session cannot reach Supabase Storage and must never commit a photo to git, so the files travel as assets of a
// DRAFT GitHub release (not part of the repository); this script, run by the workflow "Studio pictures upload":
//   1. reads the manifest (a JSON file on the branch brain-session: [{"id":"studio-<uuid>.jpg","sha256","sha256_360"}]),
//   2. downloads each file and its card-size copy from the release, refuses any whose sha256 differs from the manifest,
//   3. creates the bucket if it is missing (public, JPEG only, 5 MB a file),
//   4. uploads studio/<uuid>.jpg and studio/360/<uuid>.jpg (never overwrites a different file),
//   5. reads each back from the public address and compares the sha256 again,
//   6. deletes the release assets it copied, and the draft release when it is empty.
// Writes nothing to the database: the session's migration registers the pictures and uses them (studio_restore).
// Usage: node studio-upload.mjs <manifest.json> <release tag>
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const PROJECT = "skhtunkknshvolturqlm", ORIGIN = `https://${PROJECT}.supabase.co`, BUCKET = "product-media";
const REPO = process.env.GITHUB_REPOSITORY, GH = process.env.GH_TOKEN, MGMT = process.env.SUPABASE_ACCESS_TOKEN;
const ID = /^studio-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.jpg$/;
const sha = (buf) => createHash("sha256").update(Buffer.from(buf)).digest("hex");

export function readManifest(text) {
  const items = JSON.parse(text);
  if (!Array.isArray(items) || !items.length) throw Error("the manifest must be a non-empty array");
  for (const it of items) {
    if (!ID.test(it.id ?? "") || !/^[0-9a-f]{64}$/.test(it.sha256 ?? "") || !/^[0-9a-f]{64}$/.test(it.sha256_360 ?? ""))
      throw Error("bad manifest entry: " + JSON.stringify(it).slice(0, 200));
  }
  return items;
}
async function gh(path, init = {}) {
  const r = await fetch(`https://api.github.com/repos/${REPO}${path}`, { ...init,
    headers: { authorization: "Bearer " + GH, accept: "application/vnd.github+json", ...(init.headers ?? {}) } });
  if (!r.ok && r.status !== 204) throw Error(`GitHub ${path}: ${r.status} ${(await r.text()).slice(0, 300)}`);
  return r;
}
async function serviceKey() {
  const r = await fetch(`https://api.supabase.com/v1/projects/${PROJECT}/api-keys?reveal=true`, { headers: { authorization: "Bearer " + MGMT } });
  if (!r.ok) throw Error("could not read the project's keys: " + r.status);
  const keys = await r.json();
  const k = keys.find((x) => x.type === "secret" && x.api_key) ?? keys.find((x) => x.name === "service_role" && x.api_key);
  if (!k) throw Error("no server key found for the project");
  return k.api_key;
}
async function main() {
  const [manifestPath, tag] = process.argv.slice(2);
  if (!manifestPath || !/^studio-[a-z0-9-]{1,60}$/.test(tag ?? "")) throw Error("usage: studio-upload.mjs <manifest.json> <studio-… tag>");
  const items = readManifest(readFileSync(manifestPath, "utf8"));
  const releases = await (await gh("/releases?per_page=100")).json();
  const rel = releases.find((x) => x.tag_name === tag && x.draft);
  if (!rel) throw Error("no draft release with the tag " + tag);
  const assets = new Map(rel.assets.map((a) => [a.name, a]));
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
  const copied = [];
  for (const it of items) {
    const uuid = ID.exec(it.id)[1];
    try {
      for (const [name, path, want] of [[`${uuid}.jpg`, `studio/${uuid}.jpg`, it.sha256], [`${uuid}.360.jpg`, `studio/360/${uuid}.jpg`, it.sha256_360]]) {
        const pub = await fetch(`${ORIGIN}/storage/v1/object/public/${BUCKET}/${path}`);
        if (pub.ok && sha(await pub.arrayBuffer()) === want) { continue; }   // already there, the same file
        const a = assets.get(name);
        if (!a) throw Error("not in the release: " + name);
        const body = await (await gh(`/releases/assets/${a.id}`, { headers: { accept: "application/octet-stream" } })).arrayBuffer();
        if (sha(body) !== want) throw Error("checksum differs from the manifest: " + name);
        const up = await fetch(`${ORIGIN}/storage/v1/object/${BUCKET}/${path}`, { method: "POST",
          headers: { ...auth, "content-type": "image/jpeg", "cache-control": "max-age=31536000", "x-upsert": "false" }, body: Buffer.from(body) });
        if (!up.ok) throw Error(`upload ${path}: ${up.status} ${(await up.text()).slice(0, 200)}`);
        const back = await fetch(`${ORIGIN}/storage/v1/object/public/${BUCKET}/${path}`);
        if (!back.ok || sha(await back.arrayBuffer()) !== want) throw Error("read back differs: " + path);
      }
      done++; copied.push(uuid);
      console.log(`${it.id}: uploaded and read back`);
    } catch (e) { failed++; console.log(`${it.id}: FAILED ${e.message}`); }
  }
  for (const uuid of copied) for (const name of [`${uuid}.jpg`, `${uuid}.360.jpg`]) {
    const a = assets.get(name);
    if (a) { await gh(`/releases/assets/${a.id}`, { method: "DELETE" }); assets.delete(name); }
  }
  if (assets.size === 0) { await gh(`/releases/${rel.id}`, { method: "DELETE" }); console.log("draft release " + tag + " emptied and deleted"); }
  console.log(`${done} written of ${items.length}, ${failed} failed`);
  if (failed) process.exit(1);
}
if (import.meta.url === "file://" + process.argv[1]) main().catch((e) => { console.error("FAILED: " + e.message); process.exit(1); });
