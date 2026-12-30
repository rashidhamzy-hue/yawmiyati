/**
 * The public half of the TikTok settings: the Pixel ID(s) (Events Manager → the web event source; a code of capital letters
 * and digits). It is printed in every page that uses it, so it is ordinary build configuration: one ID for all five stores
 * (`VITE_TIKTOK_PIXEL_ID`) and, optionally, a store's own (`VITE_TIKTOK_PIXEL_ID_SA`, `_AE`, `_OM`, `_EG`, `_IQ`).
 * The Events API token is NOT here and never in a module the browser can import: see `tiktok-capi.server.ts`.
 * TikTok is active when the ads switch is on (`ads-switch.ts`), its Pixel ID exists AND the owner's own switch "TikTok" in
 * Settings is on (`tracking-switches.ts`). Any one missing: nothing loads, nothing is sent, nothing throws.
 */
import {ADS_LIVE} from "./ads-switch";
import type {MarketCode} from "@/lib/store/markets";
import {STORES,type PixelIds} from "./meta-settings";

export const validTiktokPixelId=(id:unknown):id is string=>typeof id==="string"&&/^[A-Z0-9]{16,24}$/.test(id);
/** Read at call time (not at import), with static names so the build can inline them. */
export function tiktokPixelIdsFromBuild():PixelIds{
 const env=(import.meta.env??{}) as Record<string,string|undefined>;
 return {default:env["VITE_TIKTOK_PIXEL_ID"],sa:env["VITE_TIKTOK_PIXEL_ID_SA"],ae:env["VITE_TIKTOK_PIXEL_ID_AE"],om:env["VITE_TIKTOK_PIXEL_ID_OM"],eg:env["VITE_TIKTOK_PIXEL_ID_EG"],iq:env["VITE_TIKTOK_PIXEL_ID_IQ"]};
}
/** The store's Pixel: its own when one is set and well-formed, else the shared one, else null. */
export function tiktokPixelIdFor(market:MarketCode,ids:PixelIds=tiktokPixelIdsFromBuild()):string|null{
 const own=ids[market];
 return validTiktokPixelId(own)?own:validTiktokPixelId(ids.default)?ids.default:null;
}
/** The build allows TikTok: the ads switch is on and at least one store has a Pixel. The owner's own switch is asked for separately. */
export function tiktokConfigured(ids:PixelIds=tiktokPixelIdsFromBuild()):boolean{
 return ADS_LIVE&&STORES.some(m=>tiktokPixelIdFor(m,ids)!==null);
}
