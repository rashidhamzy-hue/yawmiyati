# Accessibility and right to left: full pass (26 Dec 2026)

Owner's request: "Accessibility and RTL: a full pass at 320–430 px and on desktop."
Status: **CI-PASSED locally and measured in a real browser against the fixture stand-in** (no live site, no database).
Not VERIFIED LIVE: the live QA and a real screen reader come after the deploy (see "What a script cannot check").

## 1. Method

Everything ran on this machine: the storefront's dev server against the local fixture stand-in (grey placeholder
pictures), and a second pair with checkout switched on for the order form. Chromium through Playwright, axe-core 4
injected into the page (it is not a dependency of the repository).

**Pages**: in each of the five stores: home, section, section page 2, product (full page), product that could not be
read, search with results, search with none, offers, today's offers, cart empty, cart with lines, order form, order form
after an empty "send", help, delivery and returns, privacy, terms, story, the store's 404. Plus the store chooser and the
root 404. 97 pages.

**Widths**: 320, 360, 390, 430 and 1280 px (the second run added 1440). Each page once more at 390 px with "reduce motion".

**Measured on every page and width**: axe (WCAG 2.1 A and AA); sideways scroll; an element wider than the screen; a tap
target under 44 px in either direction (a control's invisible touch area counts, a text link inside a sentence does not);
a control with no name; a picture without `alt`; the heading order and one `h1`; `lang` and `dir`; a repeated id; a field
without a label; a field under 16 px (iPhone Safari zooms into it); clipped text; Arabic-Indic digits; under "reduce
motion", anything still animating.

**Keyboard, by script** (Saudi store, 390 and 1280 px, 164 checks): the skip link (first stop, visible, on the start
side, moves the next Tab into the page); a visible focus ring on every stop; the phone menu, the country menu, the search
sheet, the assistant and the enlarged picture (focus goes in, Tab stays in, Escape closes, focus returns); `aria-expanded`,
`aria-controls`, `aria-current`; the folding parts; the gallery arrows in a right-to-left strip; the "added to cart"
announcement; the order form's order, errors and hints.

**Right to left, by reading the code**: physical-direction classes and CSS; arrow icons; carousels; numbers, prices, phone
and order numbers inside Arabic lines; truncation; digits.

## 2. Before and after

Totals over all captures (485 before; 582 after, because 1440 px was added).

| What | Before | After |
|---|---|---|
| axe violations (elements), all "serious" | **533** | **0** |
| · `label-content-name-mismatch` (cart links: the label said "السلة، 2 منتجات", the screen showed "2") | 83 | 0 |
| · `definition-list` + `dlitem` (the confirmed-facts box on the help and delivery pages) | 50 + 400 | 0 |
| axe contrast failures | 0 | 0 |
| Tap targets under 44 px, phones (320–430) | **1,595** | **0** |
| Tap targets under 44 px in one direction, 1280 px | 1,785 (170 of them a false reading) | 1,115 (see "What is left") |
| Fields under 16 px on phones (the sort lists) | 80 | 0 |
| Pages with no `h1` (a product that could not be read) | 25 captures | 0 |
| Controls with no name; fields with no label; pictures with no `alt` | 0 | 0 |
| Sideways scroll; element wider than the screen; clipped text; repeated ids | 0 | 0 |
| Wrong `lang`/`dir`; Arabic-Indic digits | 0 | 0 |
| Still animating under "reduce motion" | 0 | 0 |
| Keyboard checks failing | 20 of 164 | 11 of 164 (all explained below, none a fault) |
| Physical-direction classes in the storefront | 16 | 0 |
| Physical sides in `src/styles.css` | 2 (one of them a real fault) | 0 |
| Numbers that could be drawn in the wrong order | 7 places | 0 |

axe violations by page type (elements, five stores, all widths):

| Page type | Before | After |
|---|---|---|
| help | 225 | 0 |
| delivery and returns | 225 | 0 |
| cart with lines | 41 | 0 |
| order form | 21 | 0 |
| order form with errors | 21 | 0 |
| every other page type | 0 | 0 |

Small tap targets by where they were (before, all widths): the five store names in the footer 1,275 (31 × 44); the
"يومياتي" crumb on section, cart and order pages 755 (46 × 18); the desktop menu links 475 (20 px high); "كل المتاجر" in
the country notice 350 (68 × 24); the header wordmark 95 (41 px high); the footer wordmark 85; a one-line title under
"similar products" 75 (40 px high); crumbs on product and search pages 50 (36 px high); the free-delivery link 25; a set's
title on the offers page 25.

## 3. What was fixed

**Screen readers**
- The cart link in the header and in the tab bar: the count is said once, in words, inside the link's name; the badge is
  hidden from the reader. Before, the label and what was on screen disagreed.
- The confirmed-facts box (payment, delivery fee, confirmation, returns) is a valid description list: each group holds its
  term and its value. The icon moved inside the term; it looks the same.
- A product page or cart whose products could not be read now has an `h1` (it had none).
- The decrease button of a cart line that holds one piece shows a bin and removes the line: it is now named «حذف», not
  «تقليل الكمية».
- Icons inside named controls (menu, search, close, cart) and the decorative "/" and "|" are hidden from the reader. The
  current page in a breadcrumb carries `aria-current`.
- The search sheet's result count is announced (`role="status"`).

**Keyboard**
- Phone menu: Escape closes it and gives the focus back to the button that opened it. Opened from the tab bar's «الأقسام»,
  the focus moves into the menu, and the tab says it is expanded (`aria-expanded`, `aria-controls`).
- Assistant: Tab and Shift+Tab stay inside the sheet (Shift+Tab used to leave it); Escape closes it from anywhere in it;
  the field is no longer disabled while an answer is on its way (a disabled field dropped the focus onto the page), it is
  read-only and marked busy; choosing a suggested question moves the focus to the conversation.
- Search sheet: Tab stays inside it.
- Enlarged picture: closing it (Escape or the button) gives the focus back to the picture's button.
- Escape in the country menu no longer also closes the phone menu under it.

**Touch**
- Every small link got a 44 px touch area without changing its look: a new utility `tap-area` (an invisible area centred
  on the text) for crumbs, "كل المتاجر", the free-delivery link; the header and footer wordmarks, the desktop menu links,
  one-line titles and "all sections" got a 44 px line box.
- The sort list and the price fields are 16 px on phones (14 px from 640 px up as before), so iPhone Safari does not zoom.

**Right to left**
- 16 physical classes became logical (`-left-1` → `-end-1`, `mr-5` → `ms-5`, `sm:left-0` → `sm:end-0`, `right-4` →
  `start-4`, `text-right` → `text-start`, chat bubble corners).
- `src/styles.css`: the skip link sat at `right: 12px` (now `inset-inline-start`). **A real fault**: the order bar's
  safe-area padding had left and right swapped, so on an iPhone held sideways the notch side got the wrong inset.
- Numbers: a price is one isolated unit (`unicode-bidi: isolate` on `ym-price`); an order number is `<bdi dir="ltr">`
  inside its right-aligned line (the line itself was `dir="ltr"`, so it sat on the left edge); a title after "2 ×" on the
  offers page is isolated; "how far in the list" is now words in all five dictionaries, «16 من 40» and «17 إلى 32 من 40»,
  instead of «17 - 32 / 40», which a right-to-left line draws backwards.
- Found right and left alone: every "more"/"next" arrow already points left; the gallery's Left key shows the next picture
  and the strip scrolls from the right; phone fields are left to right with the country code first; Western digits
  everywhere; prices keep their no-break space.

**Motion**
- Scrolls started from code (gallery thumbnails, the assistant's conversation) now follow "reduce motion"
  (`scrollBehavior()`); the stylesheet's rule does not reach them.

## 4. Guards and tests added

- `scripts/check-rtl.mjs --check`, in CI beside the style check: fails a physical-direction class, a physical side in the
  stylesheet, or a right-pointing arrow icon in the storefront. Allow-list: the owner's English pages
  (`src/components/owner/`, `src/routes/admin.tsx`), `src/lib/store/simulation/`, the unused `src/components/ui/`, the
  standalone 500 page, tests. A line that must stay physical says why with `rtl-ok`.
- `src/test/accessibility-rtl.test.tsx` (38 tests): the skip link and landmarks in five stores; one `h1` on information,
  story, 404, chooser and load-error pages; the order form's labels, 16 px fields, `aria-invalid` tied to its message and
  focus on the first wrong field; the facts box as a description list; focus in, kept and returned for search, the
  assistant, the phone menu, the country menu and the enlarged picture; the cart link's name; hidden icons; no physical
  class anywhere; arrows pointing left; price, order number and phone isolation; the "reduce motion" CSS and
  `scrollBehavior()`.
- `docs/DESIGN-SYSTEM.md`, "Rules": these rules in short.

## 5. What is left, and why

1. **Desktop, 1280 and 1440 px: 1,115 controls per width are under 44 px in one direction.** Footer column links (20 px
   high, 32 px apart), the store names in the footer (31 px wide, 44 high), the menu link «قصتنا» (41 px wide, 44 high),
   the footer wordmark (38 px high). They are sized for a pointer and pass WCAG 2.2's 24 px rule through their spacing.
   Making the footer links 44 px would make the desktop footer about 100 px taller: a design decision, not done.
2. **Product page on phones: the breadcrumb is first for the keyboard and a screen reader, last on screen** (it was moved
   under the page on purpose so the picture comes first). A sighted keyboard user sees the focus jump to the bottom once.
3. **The store chooser and the root 404 have no skip link.** They have no header or menu to skip: the first Tab stop is
   already the content.
4. **The remaining 11 keyboard "failures" are the script's order rule, not faults**: a row that scrolls sideways, a tile's
   title followed by its add button, the footer's columns, the breadcrumb of point 2, and the folding parts at 1280 px
   (always open there, so no buttons).
5. **The tab bar's «الأقسام» is a link that opens the menu** (it keeps a real address for a page without scripts). It
   carries `aria-expanded`, which is allowed on a link; a screen reader says "link", not "button".
6. **The delivery-truck icon faces right** in a right-to-left page. It is a picture of a truck, not a direction; mirroring
   it is taste.
7. Owner's pages (`/admin`) were not part of this pass: English, left to right, one user.

## 6. What a script cannot check

axe finds about a third of real problems. Not checked here: what VoiceOver and TalkBack actually say and in what order;
Arabic pronunciation of prices and abbreviations («ر.س»); swipe gestures in the gallery; the iPhone keyboard covering a
field; zoom at 200% and large system text; real pictures' `alt` text (the stand-in serves grey pictures); colour alone
carrying meaning; the store as served by Cloudflare.

**Eight steps, on an iPhone (Safari, VoiceOver, Arabic voice) and an Android phone (Chrome, TalkBack):**
1. Open a store's home page. Swipe right from the top: the first thing read is «الانتقال إلى المحتوى»; double-tap it and the
   next swipe is inside the page, not the header.
2. Open the rotor (VoiceOver) or reading controls (TalkBack) on "headings": one level-1 heading per page, and the
   level-2 headings read like a table of contents. Repeat on a product page and the cart.
3. On a product page listen to the price: the number, then the currency, once, in that order («109 ريال», not letters
   spelled out and not the number after the currency). Note what «ر.س» is read as.
4. Swipe through the gallery: each picture has a description; "تكبير الصورة" opens the large picture, the reader stays
   inside it, closing returns to the same picture.
5. Double-tap «أضف إلى السلة»: "تمت الإضافة إلى السلة" is spoken without the focus moving; the cart tab then reads
   «السلة، منتج واحد».
6. Open the menu from «الأقسام» in the tab bar: the reader lands in the menu; the two-finger scrub (VoiceOver) or Back
   (TalkBack) closes it and returns to the tab. Do the same with search and with the assistant.
7. With ordering on (a test store): leave the order form empty and send. Each missing field is announced with its own
   message, the focus is on the name field, the phone keyboard shows digits for the mobile number, and the page does not
   zoom when a field is tapped. Until ordering is on, check the sort list on a section page for the zoom.
8. Settings → Accessibility: switch on "Reduce Motion", then "Larger Text" at its largest (Android: font size and display
   size at maximum). Nothing slides or pulses; no text is cut off or overlaps on the home, product and cart pages.

## 7. Visible changes (small; each has its reason)

- Sort list and price fields: 16 px text on phones instead of 14 px (iPhone zoom).
- "Showing" line on section and search pages: «16 من 40» instead of «16 / 40» (drawn backwards).
- Order number on the order pages: aligned to the right with the rest of the text instead of the left edge.
- A one-line product title under "similar products", a one-line set title on the offers page and the crumb row on product
  and search pages are up to 4–8 px taller (44 px touch height).
- The five store names in the phone footer are 44 px wide each (were 31 px), same row.
- The skip link appears on the right (start) side when focused: it already did, now by a logical property.

## 8. For the owner to decide

1. Desktop footer links at 44 px (a taller footer) or leave them pointer-sized?
2. Product page on phones: keep the breadcrumb at the bottom (as designed), or hide it from the phone layout's tab order?
3. «الأقسام» in the tab bar: keep it a link, or make it a button (it would do nothing without scripts)?
4. Mirror the truck icon?

## 9. Checks run

`bun run build` exit 0; `bun run test` 209 files, 1,652 tests passed; `tsc` 2,081 errors (unchanged from the base); the
six guards and the new right-to-left guard pass; `scripts/browser-qa.cjs` against the local server: 25 of 25.
After the merge and deploy: "Staging storefront QA (live)", the shopping probe (the header, the cards and the consent bar
were touched only in their names and touch areas) and Lighthouse's accessibility score.
