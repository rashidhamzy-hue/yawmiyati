/**
 * THE ads switch: the one place that says whether anything is sent to Meta (Facebook / Instagram ads).
 *
 * OFF. With it off no Meta script is loaded, no request leaves the browser or the Worker towards Meta and no Meta
 * cookie (_fbp, _fbc) is written, whatever the settings say. It gates both halves: the browser Pixel
 * (`meta-events.ts`) and the server Conversions API (`meta-capi.server.ts`). Turning it on is the owner's launch
 * decision; the guard `src/test/ads-switch-off.test.ts` fails while it is not `false`, so the launch change is this line
 * and that guard, and nothing else. How to switch on, and the settings it needs: `docs/handoff/ADS-READINESS.md`.
 *
 * This file holds the constants alone so that a test can put the switch on (vi.mock) without touching the rules.
 */
export const ADS_LIVE=false as boolean;
/**
 * Not a second launch switch: a privacy lock under the first. The consent prompt promises "shopping events" and an
 * "anonymous id" (chrome-copy `consentOptional`); it does not mention a phone number. So the shopper's phone and name,
 * even hashed, are not sent with a Purchase until the prompt's sentence says so and this is set to `true` with it.
 * The hashing itself is built and tested (`meta-hash.ts`).
 */
export const ADS_HASHED_CONTACT=false as boolean;
