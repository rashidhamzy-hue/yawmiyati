// Every link of an ad or a post (docs/handoff/ADS-SOCIAL-2026-12-28.md). The four utm values are what an order keeps and what
// order_ad_stops() names back ("source | campaign | content"), so each order is tied to its video. Lower case, letters, digits
// and hyphens only: the storefront keeps those exactly as they are.
import { BRAND_ORIGIN } from "../brand.ts";
import type { Market } from "../brain/markets.ts";

export type AdChannel = "snapchat" | "meta" | "tiktok";
export type Network = "instagram" | "facebook" | "snapchat" | "tiktok";
const word = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const link = (path: string, source: string, medium: "paid" | "organic", campaign: string, content: string) =>
  `${BRAND_ORIGIN}${path}?${new URLSearchParams({ utm_source: source, utm_medium: medium, utm_campaign: campaign, utm_content: content })}`;
/** A video's file name (owner, 28 Dec 2026): product or theme, country, ad or reel, opening, version: 16772-sa-ad-a-v1. */
export const videoKey = (what: string | number, store: Market, version: "ad" | "reel", opening: string, n: number): string => [word(String(what)).slice(0, 30), store, version, opening, "v" + n].join("-");
export const keyParts = (key: string): { what: string; store: Market; version: "ad" | "reel"; opening: string; n: number } | null => { const m = /^([a-z0-9-]+)-(sa|ae|om|eg|iq)-(ad|reel)-([a-z])-v(\d{1,2})$/.exec(key); return m ? { what: m[1]!, store: m[2] as Market, version: m[3] as "ad" | "reel", opening: m[4]!, n: Number(m[5]) } : null; };
const MONTH = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** 16772-sa-ad-a-v1-snapchat-28dec26: the video's file name, the platform and the day. The product comes first: the Analytics page looks for its number there. */
export const campaignName = (video: string, channel: AdChannel, day: string): string => `${word(video)}-${channel}-${day.slice(8, 10)}${MONTH[Number(day.slice(5, 7)) - 1]}${day.slice(2, 4)}`;
export const adLink = (store: Market, slug: string | null, channel: AdChannel, campaign: string, video: string): string => link(slug ? `/${store}/p/${encodeURIComponent(slug)}` : `/${store}`, channel, "paid", campaign, video);
/** A free post. "organic", never "social": the order checks and the Analytics page read "social" as an ad. */
export const postLink = (path: string, network: Network, day: string, video: string): string => link(path, network, "organic", `posts-${day.slice(0, 7)}`, word(video));
/** The key order_ad_stops uses. */
export const stopKey = (channel: AdChannel, campaign: string, video?: string): string => [channel, campaign, ...(video ? [video] : [])].join(" | ");
