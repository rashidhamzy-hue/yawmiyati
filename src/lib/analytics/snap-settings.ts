/**
 * The public half of the Snapchat settings: the Snap Pixel ID(s). A Pixel ID is public (it is printed in every page
 * that uses it), so it is ordinary build configuration: one ID for all five stores (`VITE_SNAP_PIXEL_ID`) and,
 * optionally, a store's own (`VITE_SNAP_PIXEL_ID_SA`, `_AE`, `_OM`, `_EG`, `_IQ`), which wins for that store.
 * The browser and the Worker read the SAME values from here, so both halves of an event go to the same Pixel.
 * The Conversions API token is NOT here and never in a module the browser can import: see `snap-capi.server.ts`.
 * Missing or malformed settings mean "not configured": everything stays silent and nothing throws.
 * There is no Snap switch: the one ads switch (`ads-switch.ts`) gates every channel, and a channel is active when that
 * switch is on AND its own settings exist. So the owner can run Snapchat alone, Meta alone, or both.
 */
import {ADS_LIVE} from "./ads-switch";
import type {MarketCode} from "@/lib/store/markets";
import {STORES,type PixelIds} from "./meta-settings";

export type SnapPixelIds=PixelIds;
/** A Snap Pixel ID is a UUID (Ads Manager → Events Manager shows it with dashes). */
export const validSnapPixelId=(id:unknown):id is string=>typeof id==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

/** Read at call time (not at import), with static names so the build can inline them. */
export function snapPixelIdsFromBuild():SnapPixelIds{
 const env=(import.meta.env??{}) as Record<string,string|undefined>;
 return {default:env["VITE_SNAP_PIXEL_ID"],sa:env["VITE_SNAP_PIXEL_ID_SA"],ae:env["VITE_SNAP_PIXEL_ID_AE"],om:env["VITE_SNAP_PIXEL_ID_OM"],eg:env["VITE_SNAP_PIXEL_ID_EG"],iq:env["VITE_SNAP_PIXEL_ID_IQ"]};
}
/** The store's Snap Pixel: its own when one is set and well-formed, else the shared one, else null. */
export function snapPixelIdFor(market:MarketCode,ids:SnapPixelIds=snapPixelIdsFromBuild()):string|null{
 const own=ids[market];
 return validSnapPixelId(own)?own.toLowerCase():validSnapPixelId(ids.default)?ids.default.toLowerCase():null;
}
/** Is anything allowed to go to Snapchat at all? The switch is on AND at least one store has a Snap Pixel. */
export function snapConfigured(ids:SnapPixelIds=snapPixelIdsFromBuild()):boolean{
 return ADS_LIVE&&STORES.some(m=>snapPixelIdFor(m,ids)!==null);
}
