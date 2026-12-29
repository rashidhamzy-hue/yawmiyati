/**
 * Which ad channels are active. One switch for all (`ads-switch.ts`); under it a channel is active when its own Pixel
 * ID is set: Snapchat (`snap-settings.ts`), Meta (`meta-settings.ts`), TikTok (`tiktok-settings.ts`; it also needs
 * the owner's own switch in Settings), any of them, or none. Build-time settings, so the
 * server and the browser give the same answer.
 */
import {adsConfigured as metaConfigured} from "./meta-settings";
import {snapConfigured} from "./snap-settings";
import {tiktokConfigured} from "./tiktok-settings";

export type AdChannel="snap"|"meta"|"tiktok";
export function activeAdChannels():AdChannel[]{
 return [...(snapConfigured()?["snap" as const]:[]),...(metaConfigured()?["meta" as const]:[]),...(tiktokConfigured()?["tiktok" as const]:[])];
}
/** Is anything allowed to go to any ad platform at all? */
export function anyAdsConfigured():boolean{return snapConfigured()||metaConfigured()||tiktokConfigured();}
