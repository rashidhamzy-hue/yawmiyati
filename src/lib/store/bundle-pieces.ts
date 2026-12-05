/**
 * Packaging (a gift box, case or bag) is not a piece of a set. The same rule as the catalogue's card kind
 * (public.bundle_pieces): a product is a «طقم» only with 2+ real pieces (5 Dec 2026: a curling brush with its gift box).
 */
const PACKAGING = /^\s*(صندوق|علبة|كيس|حقيبة|غلاف|تغليف)\s*(ال)?هد(ية|ايا)/;
export function isPackaging(name: string | null | undefined): boolean { return PACKAGING.test(name ?? ""); }
export function bundlePieces(items: { name?: string | null; quantity: number }[]): number {
  return items.reduce((n, b) => n + (isPackaging(b.name) ? 0 : b.quantity), 0);
}
/** A set («طقم») is 2+ DIFFERENT real pieces: three bottles of one shampoo are a pack, not a set (public.bundle_kinds). */
export function bundleKinds(items: { name?: string | null; quantity: number }[]): number {
  return new Set(items.filter((b) => !isPackaging(b.name) && (b.name ?? "").trim()).map((b) => (b.name ?? "").trim().toLowerCase())).size;
}
