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

## 3. The three points for the order path (repaired 30 December 2026, session 33)

1. **An old phone could not order at all.** Repaired, with much more behind it: `docs/handoff/OLD-PHONES.md`.
2. **Storage refused: after a good order the page said «لم نجد بيانات هذا الطلب».** The order number and the totals now go along in the tab's own name (`tab-store.ts`), and so does the id of the attempt, with a fingerprint
   of the basket alone. So a second press, also after the page was read again, carries the same id and the server answers with the order it already has. Nothing about the shopper, and nothing worked out from her phone, is ever in that name:
   a page of another address opened in the same tab could read it. Proven in the browser with storage blocked (`in-app-walk.cjs`, way `blocked`) and in `src/test/storage-refused.test.ts`.
3. **If the phone throws the page away during the call, what she typed was gone.** The owner's decision (30 Dec 2026): it is kept for this tab only (`sessionStorage`), two hours at most, and deleted at once when the order is
   accepted (`typed-form.ts`). Never in analytics, never on our server before she sends, and where storage is refused nothing is kept, as before. The privacy page says so.
