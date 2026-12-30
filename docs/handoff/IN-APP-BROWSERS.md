# The store inside TikTok, Snapchat and Instagram (30 December 2026)

Most customers will open the store inside one of these apps. Their browsers are smaller, may refuse storage, may be old, and open on slow mobile internet.

## 1. How it was walked

`scripts/in-app-walk.cjs` walks home → product → add to cart → cart → order form → "order received", on the local shop with ordering switched on in a stand-in database.
**No order is ever sent**: the answer is made up inside the browser. The names are those the apps really send, on Android and iPhone, at 360×560 and 390×664.

| Way | What it means |
|---|---|
| plain | the page as it is |
| slow | about 1.6 Mbit/s with a long delay |
| blocked | the browser refuses every kind of storage |

In each walk the keyboard opens (the page becomes 270 px shorter), and in the middle of the form she leaves for a call and comes back.
Checked at each step: the button is on the screen and nothing covers it, the field she types in is not covered, nothing scrolls sideways, what she typed is still there, the product is still in the cart, the order page shows its number.

Result after the repairs: **0 problems**, in all five stores and with all six app names (not every app in every store).

It is Chromium with the apps' names, sizes and limits. **It is not the apps themselves**: a real phone with each app has not been tried.

To run it:

1. Build with `VITE_YAWMIYATI_SUPABASE_URL=<the stand-in>` and serve it locally.
2. `BASE=http://127.0.0.1:<port> APPS=tiktok-android,snapchat-iphone STORES=sa,om node scripts/in-app-walk.cjs <folder for pictures>`

## 2. Repaired (only the page)

| Problem | Cause | Repair |
|---|---|---|
| A tap on «اطلب الآن» in the first seconds did nothing | The server draws the page at once, but a button works only when its code is there: about 5.7 seconds after opening on the slow 4G test line, 14.5 on 3G | A small script in the page's head remembers the tap, shows it was heard, and presses the button as soon as it can answer (`early-tap.ts`). Never the button that sends an order |
| The bar with the total and the button lay over the phone field while the keyboard was open | Android's apps make the page shorter; the bar stayed fixed | While the page is that short, the bar stands at the end of the order page; it is back at the bottom when the keyboard closes (`styles.css`) |
| Storage refused: the cart was empty on the next page | The cart lived only in the browser's storage | The cart then goes along in the tab's own name, products and quantities only (`shop-cart.ts`) |
| TikTok was not recognised in our own figures | It was missing from the list | Added (`in-app-browser.ts`); a label for analytics only |
| The message form did nothing on an old phone | It asked the browser for an id that old browsers cannot make | It uses the id maker we already had for this case |

## 3. For the session that owns the order path (nothing was changed there)

1. **An old phone cannot order at all.** `src/lib/store/order-attempt.ts`, line 29, calls `crypto.randomUUID()` without another way. iPhones before iOS 15.4 and Android browsers before version 92 do not have it.
   The call fails after `use-order-send.ts` has set "sending", and nothing sets it back: the button says «جارٍ إرسال طلبك…» for ever, no request leaves, no message appears. Seen in the browser with the function taken away: 0 requests.
   Repair: use `newEventId()` from `src/lib/analytics/ads-event.ts` (it already has the other way, and its id has the same form), and put the sending part in `try … finally` so that any failure gives the button back with "try again".
2. **Storage refused: after a good order the page says «لم نجد بيانات هذا الطلب».** The order number stands in the look-up form below, but the words can make her order again.
   Cause: `rememberPlacedOrder` (`order-client.ts`) keeps the result in `sessionStorage` only, and the order page is a full page load, so nothing is left. The attempt's id (`order-attempt.ts`) is lost in the same way, so a second order would get a new id;
   whether the server's own check for doubles stops it was not tested here.
   Repair: hand the order number and totals over in the tab's own name, as the cart does now, and never a name, phone or address.
3. **If the phone throws the page away during the call, what she typed is gone.** The form is kept in the page's memory only, on purpose, for privacy. As long as the page stays open nothing is lost (walked). Changing this is the owner's decision.
