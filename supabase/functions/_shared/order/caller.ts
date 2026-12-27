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
