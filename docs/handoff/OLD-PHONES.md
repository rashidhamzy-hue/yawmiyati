# The oldest phones that can order (30 December 2026)

**The line: iPhone with iOS 14.5, and Android with a browser (Chrome) 88, or newer.** Both are from early 2021. The whole way, from opening the
store to "order received", works from there up. Below the line she gets one polite Arabic page (`/old-phone`), with no button on it, instead of a store whose
buttons do nothing.

Why there: what we cannot give an older browser (`:is()` in the stylesheet, `WeakRef`) begins at those versions. iPhones that
stop at iOS 15.8 (iPhone 6s, 7) are far above it.

## What was wrong

| Fault | Who was hit | Repair |
|---|---|---|
| The order's id was made with `crypto.randomUUID` | iOS before 15.4, Chrome before 92: "sending" for ever | `newEventId()`, which has another way |
| `AbortSignal.timeout` around "is the store open" and "send the order" | iOS before 16, Chrome before 103: the store looked closed, or every order said "try again" | put in place by the head script |
| Patterns that look back (`(?<=…)`) in three files | iOS before 16.4: the whole file could not be read, so the page stayed dead | written another way; same answers |
| `Object.hasOwn`, `.at()` | iOS before 15.4, Chrome before 92-93 | put in place by the head script |
| The whole stylesheet stood in `@layer` | iOS before 15.4, Chrome before 99: no styles at all | those phones load the same rules rewritten, `/old-phone.css` |
| The build wrote code for iOS 16.4 and newer | everyone below | target set to the line in `vite.config.ts` |
| Any failure while sending left the button on "sending" | everyone | the button always comes back with "try again" |

## How it works

- `src/lib/old-phones.ts` holds everything: the head script (old words only), the rewriting of the stylesheet, and the polite page. A new phone runs the
  script's few checks and nothing else; it downloads nothing extra.
- `node scripts/check-old-phones.mjs` reads every file the shopper's browser may load after a build and fails on a function or a way of writing newer than the
  line, unless it is given by the head script or asked for first. It is part of `verify`. Moving the line: change the list there, the test in the head script and the build target together.

## Proof

- `scripts/in-app-walk.cjs`, way `old`: the newer functions are taken away and the store is walked to "order received".
- Real old browsers on the local shop (Chromium 88, 91 and 99): 84 checks each, 0 problems. Chromium 85 and 87 land on the polite page.
- Home, product and section page side by side, Chromium 88 and today's: the same layout, colours, prices and buttons.
- Not tried: a real iPhone with iOS 14 or 15. Its missing functions were taken away in Chromium instead.
- To run it with an old browser: `CHROME=<path to its chrome> PLAIN_NAME=1 MODES=plain BASE=… node scripts/in-app-walk.cjs <folder>`.
