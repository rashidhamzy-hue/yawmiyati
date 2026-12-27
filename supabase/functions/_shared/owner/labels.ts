// Words both the owner function and the owner's pages use. No other module is imported here: the pages load this file.
export type Channel = "snapchat" | "meta" | "google" | "tiktok" | "direct" | "other";
export const CHANNEL_NAME: Record<Channel, string> = { snapchat: "Snapchat", meta: "Meta", google: "Google", tiktok: "TikTok", direct: "Direct", other: "Other" };
export type OfferType = "quantity" | "set" | "daily" | "free_delivery";
export const OFFER_WORDS: Record<OfferType, string> = { quantity: "Quantity price", set: "In a set", daily: "Daily offer", free_delivery: "Free delivery" };
