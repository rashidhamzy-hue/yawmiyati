/**
 * Ad traffic opens inside the ad platform's own browser (a web view inside the TikTok, Snapchat, Instagram or Facebook app),
 * not in Safari or Chrome. This names it from the browser's user-agent text, for analytics properties only: the shopper
 * sees and gets exactly the same page whatever this answers.
 */
export type InAppBrowser="tiktok"|"snapchat"|"instagram"|"facebook";
export function inAppBrowser(userAgent:unknown):InAppBrowser|null{
 if(typeof userAgent!=="string"||!userAgent)return null;
 const ua=userAgent.slice(0,1000);
 // TikTok's own names for itself: "musical_ly_35.1.0" on iPhone, "trill_350003" or "musical_ly_…" on Android, with "BytedanceWebview/…".
 if(/\b(?:musical_ly|trill)_\d|\bBytedanceWebview\/|\bTikTok[ /]\d/.test(ua))return "tiktok";
 // "Snapchat/12.92…" (on Android it follows "Safari/537.36" with no space) and "Instagram 340.0…".
 if(/Snapchat\/\d/.test(ua))return "snapchat";
 if(/\bInstagram[ /]\d/.test(ua))return "instagram";
 // Facebook's apps mark their web view with FBAN/… or FBAV/… (in "[FBAN/FBIOS;…]" on iPhone, "[FB_IAB/FB4A;FBAV/…]" on Android);
 // Messenger uses the same marks. A Facebook crawler ("facebookexternalhit") is not a shopper's browser.
 if(/\bFBAN\/|\bFBAV\/|\bFB_IAB\//.test(ua))return "facebook";
 return null;
}
