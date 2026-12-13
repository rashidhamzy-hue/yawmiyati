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
