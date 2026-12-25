/**
 * The public half of the Meta settings: the Pixel ID(s). A Pixel ID is public (it is printed in every page that
 * uses it), so it is ordinary build configuration: one ID for all five stores (`VITE_META_PIXEL_ID`) and, optionally,
 * a store's own (`VITE_META_PIXEL_ID_SA`, `_AE`, `_OM`, `_EG`, `_IQ`), which wins for that store.
 * The browser and the Worker read the SAME values from here, so both halves of an event go to the same Pixel.
 * The access token is NOT here and never in a module the browser can import: see `meta-capi.server.ts`.
 * Missing or malformed settings mean "not configured": everything stays silent and nothing throws.
 */
import {ADS_LIVE} from "./ads-switch";
import type {MarketCode} from "@/lib/store/markets";

export type PixelIds={default?:string|undefined;sa?:string|undefined;ae?:string|undefined;om?:string|undefined;eg?:string|undefined;iq?:string|undefined};
export const STORES=["sa","ae","om","eg","iq"] as const satisfies readonly MarketCode[];
export const validPixelId=(id:unknown):id is string=>typeof id==="string"&&/^\d{8,20}$/.test(id);

/** Read at call time (not at import), with static names so the build can inline them. */
export function pixelIdsFromBuild():PixelIds{
 const env=(import.meta.env??{}) as Record<string,string|undefined>;
 return {default:env["VITE_META_PIXEL_ID"],sa:env["VITE_META_PIXEL_ID_SA"],ae:env["VITE_META_PIXEL_ID_AE"],om:env["VITE_META_PIXEL_ID_OM"],eg:env["VITE_META_PIXEL_ID_EG"],iq:env["VITE_META_PIXEL_ID_IQ"]};
}
/** The store's Pixel: its own when one is set and well-formed, else the shared one, else null. */
export function pixelIdFor(market:MarketCode,ids:PixelIds=pixelIdsFromBuild()):string|null{
 const own=ids[market];
 return validPixelId(own)?own:validPixelId(ids.default)?ids.default:null;
}
/** Is anything allowed to go to Meta at all? The switch is on AND at least one store has a Pixel. */
export function adsConfigured(ids:PixelIds=pixelIdsFromBuild()):boolean{
 return ADS_LIVE&&STORES.some(m=>pixelIdFor(m,ids)!==null);
}
