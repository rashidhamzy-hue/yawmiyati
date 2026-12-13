# Session 15 (13 Dec 2026): the shopping experience, from the two outside reviews

Every point of the ChatGPT and Kimi reviews (12 Dec) was first checked on main and on the live store, with a new
read-only workflow, **"Shopping probe (live)"** (`scripts/shop-probe.cjs`): it prints the consent prompt's size and what
it covers, where the first product starts, what a section page offers, card sizes, how unknown addresses answer and what
the sitemaps list. Numbers below are from that probe on yawmiyati.shop (phone 390 x 844, desktop 1280 x 800), before
and after PR #506. Status words as in CLAUDE.md.

## 1. What the reviews said, and what was true

| # | Review point | Checked on the live store | Result |
|---|---|---|---|
| 1 | Consent too tall, text twice in the page | TRUE: 105 px on a phone (12% of the screen); a short and a long copy of the sentence were both in the HTML (one hidden); on product pages it covered the logo, the country switch and the menu | fixed |
| 2 | First products pushed down | TRUE: the first product started at 720-752 px on a phone (0.85-0.89 of the screen, behind the consent prompt and the tab bar), 1043-1085 px on a desktop | fixed |
| 3 | Section pages need sort, filters, paging | PARTLY: sort (3 choices), sub-section chips, price range and "show more" by 16 already existed; "newest", "offers first" and an on-offer filter did not | completed |
| 4 | Product cards | PARTLY: frames were already identical squares (ratio 1, same background, whole picture, never cropped), add button 44 x 44; but two-line titles cut 6 to 10 of the first 12 titles on a phone | fixed |
| 5 | Same living-room hero in UAE, Oman, Egypt, Iraq | NOT TRUE today: each store already has its own photograph (see section 3) | nothing changed |
| 6 | `/kw`, `/qa`, `/bh` hang | NOT REPRODUCED: they answered 404 in 20-230 ms. But a real fault was next to it: unknown sections, products, sets and info topics answered **200** with an empty page | fixed |
| 7 | Product pages in the sitemaps | A REAL FAULT the reviews did not see: every sitemap, `llms.txt` and both feeds listed **no product at all** on the live store | fixed |
| 8 | Search in the smaller stores untested | TRUE, and it was weaker there (0.79-0.92) | fixed, measured |
| 9 | Similar products / complete the set | Mostly sound; a few unrelated picks found on real pages | fixed |
| 10 | README and CLAUDE.md policies | TRUE: README said Iraq returns were «with the order number» and Egypt any return within 14 days | fixed, guarded by a test |

## 2. What changed (PR #506, VERIFIED LIVE unless marked)

**Consent prompt.** One bar: one sentence, «أوافق», «أرفض», «خيارات» (each 44 px high). «خيارات» opens the full
explanation and the privacy page. The sentence is in the page once. On product, set, cart and order pages (phones) and
on the store chooser it is an ordinary block at the top, so it covers no control; elsewhere it floats above the tab
bar. The consent rules are untouched: memory-only measuring before an answer, both answers one tap, stored as before.

**Home page.** The first shelf («اختيارات تناسب يومك», eight picks, in the first HTML) sits right under the hero, one
row to swipe on a phone. The hero keeps its photograph, headline and both buttons and is shorter. One order at every
width: hero, first shelf, sections, today's offers, the three promises, then the shelves by section and a closing grid
of what no shelf has shown.

**Section pages.** Sort: store's picks, newest, price up, price down, offers first. A switch «عليه عرض» with its count,
shown only when the section has such a product today (a lower price now, or delivery inside the price; a quantity deal
is not counted, since 296 of 343 Saudi products have one). The count follows the filters; "show more" says «32 / 73».
Rules and tests: `src/lib/store/section-browse.ts`, `section-browse.test.ts`.
"Newest" means: the supplier's «جديد» mark first, then the later supplier numbers. The public catalogue carries no
"added to our store" date; adding one is a database change left for later.

**Cards.** Titles up to three lines with a kept height, so every title in the five stores (35-66 letters) is read whole
in a grid and prices line up.

**Unknown addresses.** Real 404 for an unknown section, a product the database says it does not have (a failed read
is not a 404), an unknown set (only when the server read the offers) and an unknown info topic. Product and section
404s keep the store's header and offer the sections. A 404 outside any store offers the five stores, not Saudi.

**Sitemaps, llms.txt, feeds.** They read the catalogue with a fetch the Workers runtime refuses (`cache`, `redirect`);
the error was caught and read as an empty catalogue. They now read through the Worker's own copy. The every-product QA
now also checks each product page's Product structured data (name, image, price, currency, in stock, address, no
ratings) and that the store's sitemap lists exactly the catalogue's products. Indexing stays OFF (`INDEXING_LIVE`,
robots.txt disallows everything, every page noindex).

**Search.** 131 queries written from the UAE, Oman, Egypt and Iraq titles (`search-relevance-markets.test.ts`), with a
stricter precision@5 (an unrelated answer counts against it). Fixes: a word answers by section only when it names the
section itself («قهوة» answered an ice maker; «عطر», not sold in Iraq, answered a knee massager); «بيتزا» no longer
matches «البيت»; a lamp and "has lights" are separate; new synonyms (vegetables, pizza, espresso, diapers, ice, ice
cream, Quran, rice, cooking, grill, stove, juice and others).

**Similar products.** Words about power, size or material no longer make two products similar (Oman: a food processor
beside a grill); the same first word with different uses does not (UAE: a hair brush beside a shower brush); a title
opening with «جهاز», «ماكينة», «علبة» needs a shared word about its use (Saudi: a mosquito zapper beside a Quran device
and a knitting machine). Sub-sections: «وعاء طهي» is a cooker, a protein shaker is fitness, a Quran player is not décor.

**Documents.** README's policy table repeats the store's own sentences (`readme-policies.test.ts` fails when they
differ); CLAUDE.md names every store's returns window and the new rules and tools.

## 3. What was already fine

- **Heroes per store**: Saudi a living room (Abaddy Ghanem), UAE another interior (Brian Zajac), Oman a coffee corner in
  a kitchen, Egypt towels and a candle, Iraq shelves with jars. All five are different photographs from
  `docs/EDITORIAL-IMAGE-SOURCES.md`. Nothing was bought. If the owner wants photographs that feel more local, that is a
  choice of new free pictures, not a fault to fix.
- `/kw`, `/qa`, `/bh`: fast 404s. Card frames, add-button size, Product structured data on product pages (it was there;
  only the sitemaps were empty). Lighthouse accessibility and best practices already 100.

## 4. Before and after

| Measure | Before | After |
|---|---|---|
| Consent height, phone | 105 px | 66 px |
| Consent height, desktop | 98 px | 66 px |
| Copies of the consent sentence in the page | 2 | 1 |
| Controls it covered on a product page (phone) | 3 (logo, country, menu) | 0 |
| First product starts, phone (sa / ae / om / eg / iq) | 734 / 720 / 723 / 739 / 752 px | 370 px in all five (0.44 of the screen; the whole first card is visible) |
| First product starts, desktop | 1043-1085 px (second screen) | 591 px (first screen) |
| Hero height, phone | 250 px | 188 px |
| Section sort choices | 3 | 5, plus the on-offer switch |
| Unknown section / product / set / info topic | 200 | 404 |
| Products in the sitemaps (sa / ae / om / eg / iq) | 0 / 0 / 0 / 0 / 0 | 343 / 18 / 20 / 11 / 14 |
| Search precision@5, strict (ae / om / eg / iq) | 0.843 / 0.817 / 0.915 / 0.786 | 1.000 in all four |
| Search, first answer right (ae / om / eg / iq) | 0.946 / 0.886 / 0.963 / 0.875 | 1.000 in all four |
| Search, Saudi (132 queries) | 0.9746, first answer 1.000 | 0.9701, first answer 0.992 (one query lost: «علب تخزين») |
| Lighthouse performance, 27 pages | 90-98 | 94-99 |
| Lighthouse accessibility / best practices | 100 / 100 | 100 / 100 (SEO 66-69: noindex on purpose) |

Similar-products shelves, computed with the store's own code on the live catalogue of 13 Dec, read by eye on 20 pages
per store (every product of the four smaller stores): Saudi 298 of 343 products have a shelf (318 before the stricter
rules), UAE 7 of 18, Oman 8 of 20, Egypt 0 of 11, Iraq 0 of 14. The small stores mostly show no shelf: they do not hold
two products for the same use yet. That is the rule working, and it fills as the daily task adds products.

Checks: CI green (`verify`, `database`, `responsive`); live QA after the deploy, five stores: 180 checks, 0 problems;
unit tests 1,260+ passing.
Every-product live QA after the deploy, one store at a time (each page at 390 and 1280 px, now with the structured-data
and sitemap checks): Saudi 343 products, UAE 18, Oman 20, Egypt 11, Iraq 14: 0 problems in every store, and each
sitemap lists exactly its store's products. (The first runs failed on a slip in the new check itself, two values it
was not given; fixed in PR #507 and rerun.)

## 5. What remains

- Today's-offers cards still cut long titles at two lines (a different card from the product card).
- A link to change a consent answer later (the prompt shows until answered; after that only clearing the browser asks again).
- "Newest" by our own publish date needs a field in `public_catalog` (database change).
- From session 14: the quantity-deal proposer does not see live deals it did not propose that night.
- The reviews' rejected items stay rejected: online payment, accounts, wishlist, reviews, tracking, WhatsApp button.

## 6. What still blocks launch (unchanged)

The owner's G1 test order through each store, proof that Taager applies its quantity prices and delivery fee, a
WhatsApp number, then the owner's switches (ordering, indexing). Sitemaps and structured data are now ready for the
indexing switch.

## 7. What the owner must do

Nothing for this session. Still open from session 14: "Taager add all" for Saudi, Oman and Iraq.
