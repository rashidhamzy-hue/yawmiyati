// Where a product picture id is read from (session 16, 13 Dec 2026). Supplier photos come from Taager's media host;
// studio pictures (`studio-<uuid>.jpg`, made by scripts/picture-studio.py from the supplier's own photo) come from our
// public Supabase Storage bucket `product-media`. Every server-side look at a picture (page review, picture checks,
// the nightly "main picture still loads" check) builds its address here.
export const STUDIO_ID = /^studio-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.jpg$/;
export const STUDIO_BASE = "https://skhtunkknshvolturqlm.supabase.co/storage/v1/object/public/product-media/studio/";
export function mediaUrl(id: string): string {
  const s = STUDIO_ID.exec(id);
  return s ? `${STUDIO_BASE}${s[1]}.jpg` : `https://media.taager.com/${id}`;
}

/**
 * Picture ids of the supplier (24 Dec 2026). Most are `<uuid>.jpg`; Taager also has `<uuid>.PNG`, and in Egypt old names such as
 * `01MSSS99%201.png` (the space stays encoded as Taager writes it) and photos listed under its old storage host, which its
 * media host serves under the same name. Letters, digits, `_`, `-` and `%20` only: no path, no dots, no other escape.
 * The database reads the same names in brain_publish_approved_core (migration 20261224090000).
 */
const SUPPLIER_NAME = String.raw`(?![Ss]tudio-)[A-Za-z0-9](?:[A-Za-z0-9_-]|%20){5,119}\.(?:[Jj][Pp][Ee]?[Gg]|[Pp][Nn][Gg]|[Ww][Ee][Bb][Pp])`;
export const SUPPLIER_PICTURE_ID = new RegExp(`^${SUPPLIER_NAME}$`);
const SUPPLIER_PICTURE_URL = new RegExp(String.raw`^https://(?:media\.taager\.com|tager-uploads\.s3\.eu-central-1\.amazonaws\.com)/(${SUPPLIER_NAME})$`);
/** The picture id of one of Taager's own picture addresses, or null (a video, another host, another shape). */
export const supplierPictureId = (url: unknown): string | null => (typeof url === "string" ? SUPPLIER_PICTURE_URL.exec(url)?.[1] ?? null : null);
