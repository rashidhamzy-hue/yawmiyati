// Who is calling, as far as the network says. Cloudflare stands in front of Supabase and writes cf-connecting-ip itself; the
// first entry of x-forwarded-for can be typed by the caller, so it is only the last resort. Never stored: hashed with the key.
export function callerAddress(h: { get(name: string): string | null }): string {
  const one = (name: string) => (h.get(name) ?? "").split(",")[0]!.trim().slice(0, 64);
  return one("cf-connecting-ip") || one("x-real-ip") || one("x-forwarded-for");
}
/** One internet connection: the address, or for IPv6 the household's block (a phone changes the rest by itself). "" when unknown. */
export function connectionOf(address: string): string {
  const a = address.toLowerCase().split("%")[0]!;
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(a); if (mapped) return mapped[1]!;
  if (!a.includes(":")) return a;
  const [head = "", tail] = a.split("::"), left = head ? head.split(":") : [], right = tail ? tail.split(":") : [];
  const all = tail === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  return all.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "")).join(":") + "::/64";
}
/**
 * Presses a minute, counted in memory only and never kept. One phone number on one connection: a finger that presses again and again
 * (a stranger elsewhere who types her number does not use up her presses). One address: only a
 * number no crowd reaches, against a program that would keep the server busy; a whole mobile network can be behind one address, and that
 * alone never turns an order away (docs/handoff/ORDER-NEVER-LOST.md, section 6). A question about an order's status counts per device, as before.
 */
export function callLimit(perPhone = 6, perAddress = 300) {
  const hits = new Map<string, number[]>();
  const under = (key: string, most: number, now: number) => {
    const recent = (hits.get(key) ?? []).filter((t) => now - t < 60_000);
    if (recent.length < most) recent.push(now); // a crowd at the limit is not kept waiting longer by its own tries
    else return false;
    hits.set(key, recent); if (hits.size > 5000) for (const [k, v] of hits) if (now - v[v.length - 1]! >= 60_000) hits.delete(k);
    return true;
  };
  return (input: unknown, address: string, device: string, now = Date.now()): boolean => {
    const at = connectionOf(address), body = (input && typeof input === "object" ? input : {}) as { action?: unknown; form?: { phone?: unknown } | null };
    const phone = typeof body.form?.phone === "string" ? body.form.phone.normalize("NFKC").replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x6f0)).replace(/\D/g, "").slice(-9) : "";
    const who = body.action === undefined && phone ? "p:" + phone + "|" + at : "d:" + address + "|" + device.slice(0, 200);
    return under("a:" + at, perAddress, now) && under(who, perPhone, now);
  };
}
