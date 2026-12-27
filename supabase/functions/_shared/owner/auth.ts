/** Constant-time comparison of two secrets. */
export function same(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}
/**
 * Is this a bearer token that has not run out? The signature is not checked here: the database checks it on every read, and
 * an answer kept in memory is found only by the exact token the database accepted when it was read.
 */
export function tokenAlive(header: string, now: number): boolean {
  const m = /^Bearer\s+[\w-]+\.([\w-]+)\.[\w-]+$/i.exec(header); if (!m) return false;
  try { const exp = (JSON.parse(atob(m[1]!.replace(/-/g, "+").replace(/_/g, "/"))) as { exp?: unknown }).exp; return typeof exp === "number" && exp * 1000 > now; } catch { return false; }
}
