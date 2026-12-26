# Consistency review, 26 December 2026: one look, one voice, one set of components

The owner's request: "Final consistency review: one look, one voice, one set of components across every page and
store." Several helpers changed the storefront in two days; this pass found where they disagreed and made it one.
Everything here was done and measured locally (the dev server reading the local stand-in; no live site, no database).
Status of the code: **CI-PASSED locally** (build, 211 test files, guards, browser QA 25/25). Not deployed by this pass.

## 1. Inventory: what existed twice, and what it is now

| Job | Before | Now |
|---|---|---|
| Top strip | the same markup written in three frames, two spacings and two weights | `TopStrip` (StoreChrome), used by all three frames |
| Breadcrumb | 7 hand-made paths (section, story, cart/order, product, fallback product, set, preview cart); 3 began with the brand name, 4 with «الرئيسية»; two colours | `Crumbs` (PageParts); every path starts at «الرئيسية» and ends with the page itself |
| Facts box on a selling page | product page and set page each wrote their own rows (the set page had no "details" fold and no policies link) | `DoorFacts` (PageParts) on both |
| Icon for cash on delivery | coin hand (product page, home cards, set page), banknote (help, checkout form), shield (cart) | `FACT_ICON` (banknote); the cart is left (section 5) |
| Closed questions | 4 copies: help (one card), section page, product page, set page (separate cards, three spacings) | `QuestionList` (PageParts); the home page keeps its two-column form on wide screens |
| "Nothing here" | `EmptyProducts` in the home frame, a hand-made card on the section and set not-found | `EmptyState` everywhere |
| Text link that stands alone | three looks (ink underline, berry underline, `btn-link`), five class strings | `ym-link` (one utility) |
| Headings | about 20 headings sized by hand (`font-display text-2xl font-extrabold`, plum ink) beside `ym-h1/2/3` (berry) | `ym-h1/2/3`; `ym-display` for the two photo heroes |
| Small line above a heading | `text-xs font-extrabold text-primary` and `ym-eyebrow` | `ym-eyebrow` |
| Wordmark | the chooser and the footer drew their own sizes | `ym-wordmark` |
| Daily-offer card | title 13 px and price 15 px beside the product card's 14 px and 16 px; picture without the card's padding | the product card's sizes and padding |
| Assistant | robot icon in the sheet header, speech bubble on the tab bar and buttons; a bag icon on its "add" button beside the store's plus | the speech bubble; the plus |
| Home questions | `saudiHomeQuestions` for Saudi Arabia, the dictionary for the others (the same list) | the dictionary for all five |

The full list of parts, where each is used and its allowed variants is in `docs/DESIGN-SYSTEM.md`, "Component
inventory".

## 2. Glossary: one name per thing

| Thing | The store says | Never |
|---|---|---|
| Basket | السلة | العربة، عربة التسوق |
| Order | الطلب | الطلبية |
| Department | القسم / الأقسام | الفئة، التصنيف |
| Bringing the order | التوصيل، رسوم التوصيل، توصيل مجاني | رسوم الشحن، شحن مجاني («الشحن» stays the act: «قبل الشحن», «تم شحن الطلب») |
| Paying | label: «الدفع عند الاستلام»; sentence: «الدفع نقدًا عند الاستلام» | كاش، الدفع عند التسليم، الدفع عند الباب |
| Returning | الاسترجاع | المرتجعات، سياسة الإرجاع |
| Shoppers | العملاء (only in the privacy text) | الزبون، الزبائن |
| Home | الرئيسية | the brand name as the first step of a path |
| Buttons | «أضف إلى السلة», «اطلب الآن», «أكمل الطلب», «إرسال الطلب», «عرض السلة», «تسوّق الآن» | a second verb for the same step |
| Page titles | `<page> | يومياتي <country>`; the home page leads with the store | |

The "never" column is now checked by `scripts/check-market-dictionaries.ts` (`ONE_WORD`, reported as `[one word]`).
The top strip question is settled by the words audit, section 10: a label is short («الدفع عند الاستلام»), a sentence
says «نقدًا». The strip is a label, so it stays; no owner decision is needed.
**Changed by the owner on 26 Dec 2026** ("Top strip: yes, «الدفع نقدًا عند الاستلام»"): the top strip alone now says «نقدًا»
(`paymentStrip` in `payment-policy.ts`); every other label keeps «الدفع عند الاستلام». The same day the brand story was removed
(the story page and its breadcrumb named in sections 1 and 7 no longer exist), and the facts box of a selling page shows the
short delivery time (`deliveryShort`) in its row with the full sentence in its fold.

22 labels live in two dictionaries with the same words (for example `shop.sortLow` and `pages.sortLow`). They were
left in place and are now held equal by a test, in all five stores.

## 3. Canonical fact sentences (unchanged; only where they are shown was unified)

| Store | Top strip | Delivery, short | Returns, short | Order note |
|---|---|---|---|---|
| sa | الدفع نقدًا عند الاستلام · التوصيل 28 ر.س | 28 ريالًا للطلب كله | خلال 7 أيام | none |
| ae | الدفع نقدًا عند الاستلام · التوصيل 19 د.إ | 19 درهمًا للطلب كله | خلال 7 أيام | none |
| om | الدفع نقدًا عند الاستلام · التوصيل 3 ر.ع | 3 ريالات عُمانية للطلب كله | للمعيب أو المختلف خلال 15 يومًا | none |
| eg | الدفع نقدًا عند الاستلام · التوصيل من 95 ج.م | من 95 جنيهًا للطلب كله | للمعيب أو المختلف خلال 14 يومًا | لا يمكن فتح الطرد قبل الدفع. |
| iq | الدفع نقدًا عند الاستلام · التوصيل 7,000 د.ع | 7,000 دينار عراقي للطلب كله | للمعيب أو المختلف خلال 14 يومًا | none |

- Short forms: `TopStrip` (every page), `ServiceFacts` (help, delivery page), `DoorFacts` rows (product, set), the home
  page's three promise cards, the checkout form's three lines.
- Full sentences (`payment`, `shipping`, `returns` in `customer-service-copy.ts`): the fold of `DoorFacts`, the delivery
  page, the help centre, the home questions, the assistant's answers.
- The call: «نتصل بك لتأكيد الطلب قبل الشحن» (full), «نتصل بك قبل الشحن» (short).

## 4. Five stores

The structure of 16 page types was compared between the five stores at 390 and 1280 px (data attributes, heading
levels, header, footer, tab bar, order bar, page overflow). Every difference found is the store's own data or a
confirmed per-country fact: the catalogue and the day's offers (which shelves, badges and sub-sections exist), Egypt's
fee table on the delivery page, Egypt's order note in the facts box, and the quantity options a product has. No page
overflows; every page has one h1. Left: the footer is 6 px taller on some pages (a link wraps); not fixed.

## 5. Left for the three files this pass could not touch

- `src/components/store/ShopCartPage.tsx` (cart and checkout): no `Crumbs` (every other page has the path); its h1 is
  `ym-h2` where other pages use `ym-h1`; the payment line uses the shield icon (should be `FACT_ICON.payment`; the
  shield means "no card needed"); the returns line imports its own icon (`FACT_ICON.returns`); two links are styled by
  hand (lines 174 and 228: `ym-link`); its fold uses its own summary classes.
- `src/components/store/ApprovedCategoryProductGrid.tsx`: the two "show all" buttons of an empty filter (lines 149-150)
  are underlined by hand (`btn-link` or `ym-link`); `shop.sortLow/sortHigh/sortLabel/priceRangeError` duplicate the
  `pages.*` keys the search page reads (held equal by the test).
- `src/lib/store/product-media.ts`: nothing found.
The consistency test lists these three files as `PENDING`; take a file off the list when it is brought in line.

## 6. What changed

- Parts: `TopStrip`, `Crumbs`, `DoorFacts`, `QuestionList`, `FACT_ICON` and the `ym-link` utility are new; 13 duplicate
  parts were merged into them (3 strips, 6 breadcrumbs beside the kept one, 1 facts box, 3 question lists; plus
  `EmptyProducts`, `SectionIntro` and `ShopCard` removed from the home frame).
- Words: 18 strings removed from each store's dictionary (886 to 868), all proven unread: `discoverDescription`,
  `breadcrumb`, `breadcrumbHome`, `chooserCod`, `deliversIn`, `notFoundBrowse`, `notFoundAlt`, `crumbPath`, the four
  `infoAlt*`, `detailsOf`, `answersEyebrow`, `answersTitle`, `assistantWhere`, and the preview's `crumbs` and `brand`.
  No sentence was reworded. `shop.orderConfirmButton` is unread but kept (it waits for the WhatsApp number).
- Dead code removed: `src/components/ui/` (46 unused shadcn files), `src/hooks/use-mobile.tsx`, `src/lib/utils.ts`,
  the CSS rules `.storefront-hero` and `.storefront-hero-title`, the `--all` switch of the style census (it only read
  the deleted folder). Old test-only modules under `src/lib/store/` (`offline-*`, `simulation/`) were left: tests read them.
- Tests: `src/test/consistency.test.tsx` (23 tests); the dictionary guard's `ONE_WORD` list.

## 7. What a shopper will see differently

- Every path now starts with «الرئيسية» (the section, story, cart and order pages began with «يومياتي»).
- Headings on the section page, the story page, the home page's story and questions blocks, the search sheet, the empty
  cart and the store chooser are now the berry heading colour and the shared sizes (some were plum and heavier). The
  section banner's title is a little larger on wide screens.
- The set page's facts box now has the product page's rows, fold and policies link; the product and set pages show the
  banknote for payment.
- Section, product and set questions are one joined card (they were separate cards).
- "See all", "policy details" and similar links are all berry and underlined.
- The day's-offer cards have the product card's title and price sizes.
- The top strip is the same height and weight on every page (it was slightly taller and lighter on some).
- The assistant's sheet shows the speech bubble; its "add" button shows the plus.

## 8. Questions for the owner

1. The "this store delivers only inside <country>" notice appears on pages inside `StoreFrame` but not on the home page
   or the product page (their own frames). Show it everywhere, or keep it off the two pages where a first-time visitor lands?
2. The cart and the order page's path says «سلة يومياتي» while the tab bar and header say «السلة». Use «السلة» in the path?
3. `shop.orderConfirmButton` (the WhatsApp confirmation button) is unread: keep it for the WhatsApp number, or remove it?
