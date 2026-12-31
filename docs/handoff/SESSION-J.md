# Session J (31 Dec 2026): the final look

**State: VERIFIED LIVE. Pull request 989 merged 31 Dec 2026, 22:03 UTC; the storefront deployed from `main`; the five live stores walked afterwards.**

Storefront only. No migration, no database write, no price, offer, stock or order code. Ordering, ads, paid AI and indexing stayed off; nobody contacted Taager.
The helper's words changed, so the mail helper was rebuilt (`scripts/mail/build.ts --write`) and the mail function is deployed again with the merge.

## 1. How it was looked at

- Live, before: `node scripts/live-name-check.mjs` at 360, 390, 768 and 1280 px in the five stores: 364 pages opened, old name 0, other problems 0, 384 pictures.
- Four readers went through the pictures as a woman in Riyadh arriving from a Snapchat ad and a man in Dubai who never heard of the store: first screens, the logo, Hana, the picture family, every Arabic sentence.
- Round 1 found ten weak points (section 2). Round 2, on the corrected pages, found four more (section 3). Round 3 found nothing worth changing (section 5 says what was seen and left).
- Inside the apps: `scripts/in-app-walk.cjs` on a built local shop with ordering on: 1,000 checks, 0 problems. (Run it on a built shop, port 8703, under the store's host name: on the development server its "old phone" and "slow" ways cannot load the page and report 42 false problems.)
- Keyboard: Tab through home, product, order lookup and the store chooser at 390, 768 and 1280 px: every stop has a name and a visible ring, one `h1` a page, no picture without `alt`.

## 2. Round 1: the ten weakest points, and what was done

| # | What a visitor saw | Now | Held by |
|---|---|---|---|
| 1 | The consent bar lay over the first prices on a phone's home page and over the help button on a tablet | An ordinary block at the top of every page, at every width | `final-look.test.tsx` (source of `AnalyticsRoot.tsx`, the rule in `styles.css`) |
| 2 | In a small square preview (WhatsApp, Snapchat) the share picture showed «ق هنا / So» | Logo and slogan sit inside the middle 630×630 square; built from the owner's files, placed as drawn, by `scripts/share-picture.cjs` | the test measures the card and the file |
| 3 | A title cut to two lines showed «200 واط» for «1200 واط» (a browser cuts a right-to-left line inside a number) | Every number in a title that may be cut is one piece (`whole()` in `whole-numbers.tsx`) | the test reads every `line-clamp` title in the sources |
| 4 | «هنا» read as "here": «تابع هنا», «اختيارات هنا», «أنا هنا», «نصيحة من هنا» | Her name stands inside marks («هنا»); the footer says «تابع سوق هنا» | the test, and `words-audit.test.tsx` |
| 5 | Sentences nobody can stand behind: «أسعار تتحدّث كل يوم», the helper answering «في أي وقت», «أخبرك بعروض اليوم» in stores with no offer today | «أسعار نراجعها كل يوم، ونعدّلها عند الحاجة»; «مساعدتك الذكية تجيب عن أسئلتك»; «أدلّك على ما تحتاج إليه، وأجيب عن أسئلتك» | dictionary guard |
| 6 | Section tiles left one tile alone in a row (nine or ten sections) | The columns follow the number of sections (`tile-columns.ts`): never one alone on a phone or a tablet | the test, for 2 to 12 sections |
| 7 | The tablet footer had two uneven columns; the chooser's fifth store stood alone | Three footer columns from 640 px; the chooser's first card takes the whole row | pictures |
| 8 | Hana's name tag lay over her shoes; on the 404 page the tag and her sentence ran into one line; in the 768 and 1280 px chat window her greeting began in the middle | The tag stands under her; the 404 sentence has its own line; the greeting is shown from its first word | the test (tag, 404) |
| 9 | "Order not found" offered only browsing and search and said the same thing twice; the order lookup had two main buttons | It says to check the number and offers the help centre; one main button | the test draws it in five stores |
| 10 | Saudi Arabia's offer pages named a saving in the headings («منتجان معًا بسعر أقل») although the cards under them may not | `offerHeads(market)`: plain headings where `saysSaving` is false | the test |

Also: the sort menu no longer cut at 360 px; the product gallery stands on the same white as the product tiles; the delivery van in "how to order", on the delivery page and in the order's status is one drawing (`status-on-the-way`, an existing picture placed as it is; the two older files stay in `public/pictures/`); about forty sentences made shorter or plainer (the full list is the diff of `src/lib/store/*-copy.ts`).

## 3. Round 2: found on the corrected pages

- The help and delivery head pictures looked like a grey box: caused by my own blend in round 1, taken out again.
- The order lookup showed two main buttons (row 9).
- The helper's greeting was cut in the wider windows (row 8).
- The section tiles asked for a bigger picture than their column needs (+20 KB on the home page in the Lighthouse comparison): the size is computed from the columns again, and the comparison is level.

## 4. Speed

- Workflow "Lighthouse compare (main vs branch)", last commit before the merge: performance main/branch 99/99 (ae), 99/99 (eg), 98/99 (iq), 99/98 (sa), 99/99 (Saudi kitchen section); main picture 1.98 to 2.25 s on the branch; page weight the same to the kilobyte (875, 916, 992, 958, 809 KB).
- "Lighthouse staging audit" on souqhana.com, 26 pages, run before the merge and again after the deploy: mean performance 97.2 before, 97.5 after; accessibility 100 on every page both times; no page heavier except the Saudi home page (908 to 941 KB: its content changed at midnight in Riyadh, when the day's offers ended; the comparison on equal data shows no difference).
- **Not solved, and not new:** in that live audit two pages show the main picture later than 2.5 s on its slow-phone setting, before and after alike: the Saudi home page (2.8 s before, 2.6 s after) and one Egyptian product page (2.7 s, 2.8 s). The Egyptian home page measured 2.4 then 2.5 s. One run each, and the figures move by 0.3 s between runs; the same pages measure 2.0 to 2.3 s in the comparison workflow. Worth a session of its own if the next audits repeat it.
- The home page is 5.3 phone screens long (Saudi Arabia, 390 px, whole page scrolled), under the limit of six.
- Live walk after the deploy (`live-name-check.mjs`, 360, 390, 768, 1280 px): 364 of 364 pages opened, old name 0, other problems 0.
- Checks on the pull request: all 16 green. Locally: 2,998 unit tests, dictionary guard (1,192 sentences), helper exam 328/330 with 0 unsafe (unchanged), 315 support talks with 0 untrue and 0 unsafe, responsive walk 25/25, search check 0 problems in 718 pages.
- In the walk's long pictures the skip link and the header can appear in the middle of a phone page. That is the full-page capture scrolling the page, not something a visitor sees: measured on the live page, the skip link is off screen and the header in its place.
- A check was corrected, not weakened: `scripts/search-check.mjs` turned every tag into a space and so read «بـ18» as «بـ 18» once numbers were wrapped. It now reads the inline wrapper as part of its sentence, as a crawler does.

## 5. Seen and left as it is, and why

- **«كل يوم عرض جديد»** on the home page and the offers page, also in the four stores that show no offer during the catalogue pause. It is the owner's slogan and the pause is temporary. If the pause lasts, the tile should say something else in a store without an offer: the owner's decision.
- **The helper's dialect answers** say «من هنا» ("from here") in a few places. Natural speech, and every change to her words risks the exam score (328/330). Left.
- **The 👋 in the helper's greeting**: the only emoji in the store; friendly, and hers. Left.
- **The consent text** is long and uses words like «رمزًا مشفّرًا». It is the sentence the privacy page stands behind (`PRIVACY-WORDS.md`, not yet seen by a lawyer). One clause was made clearer; the rest waits for the lawyer.
- **Hana "behind" the four steps** (her body ends at the cards). Read as standing behind them, the way she was drawn for that place. Left.
- **A single ready set** on the offers page takes half the row. A full-width card would be a second layout for one case. Left.
- **The country notice** for a visitor from another country is four lines on a phone. It is closed with one tap and only foreign visitors see it. Left.
- **The product page on a tablet** is one column. Two columns at 768 px leave the gallery too small to read the product. Left.
- **A main button on an empty state** (empty cart, no offers): the screen has no order step, so it is still the only main button on it. Left.
- **Oman and Iraq name no delivery time.** No confirmed fact exists; none was invented.
- **Eleven-pixel text in the consent bar and the tab labels** (`text-2xs`): allowed by `DESIGN-SYSTEM.md` for exactly these two.

## 6. Pictures to be drawn again

The owner's pictures are placed as they are, never redrawn by a session. These four do not belong to the family yet. Style line for all prompts:

> Flat hand-drawn storybook illustration, soft cream paper background (#fbf9f5), warm muted palette of raspberry (#a53458), emerald (#2f8f6b), rose (#e8a3ae), sand gold and cream, thin navy (#2c3446) outlines, gentle grain, no text, no letters, no logos, no numbers, centred subject with calm empty space around it.

| Place (file) | What is wrong | Prompt |
|---|---|---|
| `page-delivery-returns` (head of the delivery and returns page) | A raspberry van and an arched teal door; every other place shows the cream van with the emerald lower band | "A small cream delivery van with an emerald-green lower band and round headlights, seen from the front-left, parked beside a cream house door with a brass handle; one kraft cardboard box sealed with cream paper tape stands on the doorstep, a small potted plant beside it. Wide 16:9." + style line |
| `promise-door` (promise "pay on delivery") | A pink door; the steps show a cream door | "A cream house door with a brass handle, slightly open; a hand passes banknotes to a second hand holding a kraft cardboard box sealed with cream paper tape. Square." + style line |
| `step-4` (step "pay on delivery") | Its door is the model: keep it. Draw it again only if the two above cannot match it | (none) |
| `info-delivery` (small icon on the delivery page) | No longer used: the page shows the van of `status-on-the-way`. The file stays; nothing to draw | (none) |

To place a new picture: `python3 scripts/place-picture.py` (see `PICTURE-PLACES.md`), then one small pull request.

## 7. Texts stored in the database (listed, not changed)

Read on 31 Dec 2026 with read-only SQL over the pages of the products on sale. No old name, no word play of the old name, no promise of WhatsApp and no "we call you" in any store.

| Store | Where | Text now | Correction |
|---|---|---|---|
| eg | one product page (a moisturising cream) | «نقدّمه هنا كريمًا للترطيب» | «نقدّمه كريمًا للترطيب» («هنا» reads as her name) |
| om | three product pages (search line) | «اطلبه من سوق هنا في سلطنة عمان», «اطلبها من سوق هنا في عمان» | «عُمان» with the vowel mark, as everywhere else in that store |
| ae | one search title | «شاة تصفيف الشعر الدوارة بالهواء الساخن» (cut at 60 letters, begins mid-word) | «فرشاة تصفيف الشعر الدوّارة بالهواء الساخن» |
| sa, om, eg, iq | names of pairs and sets built from two shortened titles | two halves cut mid-phrase, joined with «+» | give each pair a short name of its own when offers are rebuilt after the pause (`brain_deals`, `pairs.ts`) |
| eg | one product page seen live (kitchen set) | the contents list appears twice; «الاستيل / استيل / ستانلس» mixed; sales text inside a gallery photo | one list; «ستانلس ستيل» throughout; choose another gallery photo (picture steps) |

Correct a page only through `brain_revise_page_core(store, listing, content)`, after `page_copy_keep`.

## 8. The stores today

From `store_state_report()`, read 31 Dec 2026, 22:40 UTC. The catalogue is paused in every store (`sync_step` "paused"); ordering is off in every store; no order waits; no held file.

| Store | On sale | Hidden | Stock control | Last accepted sync (UTC) | Last night |
|---|---|---|---|---|---|
| sa | 1,032 | 546 | on | 31 Dec 06:01 | **not ok**: `nightly store_check` failed (rerun 08:49); 1 product held |
| ae | 93 | 48 | on | 31 Dec 06:11 | ok |
| om | 90 | 38 | off | 31 Dec 06:21 | ok |
| eg | 259 | 80 | off | 31 Dec 06:44 | ok |
| iq | 221 | 94 | off | 31 Dec 07:01 | ok |

The Saudi `store_check` line was red before this session and is not touched by it (storefront only). At midnight in Riyadh the day's offers ended, so since then **all five** home pages show no offers shelf; they were looked at in that state and are complete: hero, sections, shelves, promises, steps.

Pictures: branch `qa-shots`, folder `final-look`, ten before and after pairs with a README.

## 9. What only the owner can do

1. Decide the two pictures of section 6 (draw again, or accept the difference).
2. Decide whether «كل يوم عرض جديد» stays on the home page of a store that shows no offer while the catalogue is paused.
3. Have a lawyer read the consent sentence and the privacy page (`PRIVACY-WORDS.md`); the wording can then be made shorter.
4. Share one product link in WhatsApp and in Snapchat from a real phone and look at the preview: the apps keep an old preview for days, so a link shared before today may still show the old picture.
5. Everything that was already the owner's stays so: the catalogue pause, the G1 test, ordering, indexing.
