/**
 * THE ads switch: the one place that says whether anything is sent to an ad platform: Snapchat (the main channel) and
 * Meta (Facebook / Instagram ads). There is no second switch per channel.
 *
 * OFF. With it off no Snap or Meta script is loaded, no request leaves the browser or the Worker towards either and no
 * ad cookie (_scid, _fbp, _fbc) is written, whatever the settings say. It gates both halves of both channels: the
 * browser Pixels (`snap-events.ts`, `meta-events.ts`, through `ads-dispatch.ts`) and the server Conversions APIs
 * (`snap-capi.server.ts`, `meta-capi.server.ts`). With it on, a channel is active only when its own settings exist, so
 * Snapchat can run alone, Meta alone, or both. Turning it on is the owner's launch decision; the guard
 * `src/test/ads-switch-off.test.ts` fails while it is not `false`, so the launch change is this line and that guard,
 * and nothing else. How to switch on, and the settings it needs: `docs/handoff/ADS-READINESS.md`.
 *
 * This file holds the constants alone so that a test can put the switch on (vi.mock) without touching the rules.
 */
export const ADS_LIVE=false as boolean;
/**
 * Not a second launch switch: a privacy lock under the first. ON since the owner's yes of 26 Dec 2026 ("Hashed phone to
 * ad platforms at purchase: yes, hashed only, and say so on the privacy page"). What it allows, and nothing more: with a
 * Purchase, and only for a shopper who accepted the consent prompt, the phone typed in the order form goes to OUR server,
 * which sends its SHA-256 hash (digits with the country code) to the Conversions API of each active channel. The number
 * itself never leaves our server, never reaches a Pixel, PostHog or a log. No name, address or e-mail is sent in any
 * form. The privacy page says so (`pages.privacyGroups`, «رقم الهاتف وقياس الإعلانات»). While `ADS_LIVE` above is false this changes nothing:
 * nothing is sent at all.
 */
export const ADS_HASHED_CONTACT=true as boolean;
