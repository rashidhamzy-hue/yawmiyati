# Session 29: the owner's pages, the message form's phone check, Telegram (30 December 2026)

No migration. Nothing changed in the order path, the order form, stock rules or prices. To undo a point, revert its pull request (the page ones newest first: each stands on the one before).

| Point | Pull request |
|---|---|
| 7. Phone check in the message form | [896](https://github.com/rashidhamzy-hue/yawmiyati/pull/896) |
| 8. Telegram: one problem is one message | [898](https://github.com/rashidhamzy-hue/yawmiyati/pull/898) |
| 4. One menu of six pages | [900](https://github.com/rashidhamzy-hue/yawmiyati/pull/900) |
| 2. Settings, eight cards | [901](https://github.com/rashidhamzy-hue/yawmiyati/pull/901) |
| 3. Dangerous steps stand apart and ask | [902](https://github.com/rashidhamzy-hue/yawmiyati/pull/902) |
| 5. Money page | [903](https://github.com/rashidhamzy-hue/yawmiyati/pull/903) |
| 1. Home | [905](https://github.com/rashidhamzy-hue/yawmiyati/pull/905) |
| 6. Tools from the older page, guides corrected | [907](https://github.com/rashidhamzy-hue/yawmiyati/pull/907) |
| Analytics folded (not in the list, needed for "five seconds") | [909](https://github.com/rashidhamzy-hue/yawmiyati/pull/909) |

How the pages work, where each tool is now and what is still only on `/admin/details`: `ADMIN-2026-12-30.md`.

## Deployed by hand

"Deploy owner channel functions" ran on 30 December at 11:52 UTC, after 896 and 898, with no merge under way: succeeded. The later changes are storefront only and need no function.

## Checked on the live site (30 December, 13:10-13:19 UTC, after 909)

- Five stores, a sample of 4 products each: 45 checks, 0 with problems. Saudi Arabia, the usual pages: 39 checks, 0 with problems.
- `/admin` signed out, 1280 and 390 px: the sign-in form, no owner function called, 0 problems. Signed in it was checked only with invented data; the owner looks at the real pages.

## Found, not changed

- **The order form accepts a well-shaped fake.** `12345678` is refused, but one repeated digit in the right shape (such as `0555555555`) passes the form, is marked `unreal_phone` and the
  order is **held for the owner**. It is not sent to Taager by itself. The message form refuses both.
- In the message form a real number that looks like a fake (ending 1234567) is refused too; that customer can use e-mail.
- Iraq: the order form's browser check and its server check do not treat the prefixes 070 to 072 the same way. For the session that owns the order path.
- **Two checks of the order path fail now and then** (not in files of this session; for the session that owns the order path):
  1. `one-step-order.test.tsx`, "nothing is sent while a field is missing" (after 905 on `main`, and on 911). Cause proven: `OneStepOrder.tsx` clears its message in an effect that also runs when the form
     first appears, so a press in that very moment loses "complete your details". No order is affected; a second press shows it. Fix: skip that effect the first time (a `useRef(true)`). Tried here: a test
     that presses in that moment fails before and passes after, with the 32 others. Not committed, because the form was not this session's to change.
  2. `order-never-lost-sim.ts`, "reloaded in the middle: every safe copy is deleted" counted 1 copy left (after 907 on `main`). Cause not looked for. It is about a customer's saved details: find out
     whether the copy is only deleted a moment later or stays.
- The block "Orders not sent yet" (session of the order path, [899](https://github.com/rashidhamzy-hue/yawmiyati/pull/899)) stands on Home under "Do this now"; while an order waits there, Home never says that nothing needs the owner.

## Data wanted from the database, for later

1. The nightly result per step in the health record sent to Telegram, so the text can name the failed step without guessing.
2. The problems in `todo` with the steps they came from.
3. Dollar value per order status (placed, confirmed, refused), so Money can show more than counts for them.
4. A direct read of "Taager discounts proven" per store. Today it travels with the offers, so a store without an offer says "not available".

## Still open

- The first real orders: which Taager status words arrive. Orders asks what each means.
- Move the monthly AI budget and the assistant's paid answers before any paid AI returns; only then can `/admin/details` be thought about.
- Everything open in `SESSION-28.md` and `STOCK-CONTROL.md`, section 6, is unchanged.
