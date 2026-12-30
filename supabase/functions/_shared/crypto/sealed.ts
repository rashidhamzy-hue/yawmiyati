// Personal data put away encrypted, with the key outside the database (30 Dec 2026, docs/handoff/ORDER-NEVER-LOST.md).
// One small module for everything of this kind: today the safe copy of an order; later, with the customer's consent, a customer record.
//   seal(value, key, purpose, context)  ->  "v1.<which key>.<iv>.<text>"      open(box, keys, purpose, context)  ->  the value, or an error
// AES-256-GCM. Every purpose gets its own key, worked out from the one secret (HKDF), so an order's box never opens as something else.
// `context` (the store and the order) is bound to the box: a box moved to another row does not open. The key is a function secret, 32 random
// bytes in base64, made by the workflow "Order copy key" and seen by nobody. Errors name no content and no key.
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const utf8 = new TextEncoder();
const MAX = 20_000;

/** The secret as 32 bytes, or null when it is missing or not a real key: nothing is ever sealed with a weak one. */
export function sealingKey(secret: string | null | undefined): Uint8Array | null {
  const s = (secret ?? "").trim();
  if (!/^[A-Za-z0-9+/_-]{43}=?$/.test(s)) return null;
  try { const k = bytes(s.replace(/=$/, "")); return k.length === 32 && new Set(k).size > 8 ? k : null; } catch { return null; }
}
async function keyId(key: Uint8Array) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new Uint8Array([...utf8.encode("sealed key id|"), ...key])));
  return [...h.slice(0, 4)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function purposeKey(key: Uint8Array, purpose: string) {
  const base = await crypto.subtle.importKey("raw", new Uint8Array(key), "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: utf8.encode("sealed v1"), info: utf8.encode(purpose) }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
const bound = (purpose: string, context: string[]) => utf8.encode(JSON.stringify(["v1", purpose, ...context]));

export async function seal(value: unknown, key: Uint8Array, purpose: string, context: string[]): Promise<string> {
  const plain = utf8.encode(JSON.stringify(value));
  if (plain.length > MAX) throw Error("sealed_too_big");
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const box = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: bound(purpose, context) }, await purposeKey(key, purpose), plain);
  return ["v1", await keyId(key), b64(iv), b64(new Uint8Array(box))].join(".");
}
/** `keys`: the key of today first, then an older one while its last boxes are still there. */
export async function open<T = unknown>(box: string, keys: (Uint8Array | null)[], purpose: string, context: string[]): Promise<T> {
  const p = box.split(".");
  if (p.length !== 4 || p[0] !== "v1") throw Error("sealed_unreadable");
  for (const k of keys) {
    if (!k || await keyId(k) !== p[1]) continue;
    let plain: ArrayBuffer;
    try { plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(p[2]!), additionalData: bound(purpose, context) }, await purposeKey(k, purpose), bytes(p[3]!)); } catch { throw Error("sealed_unreadable"); }
    return JSON.parse(new TextDecoder().decode(plain)) as T;
  }
  throw Error("sealed_other_key");
}
