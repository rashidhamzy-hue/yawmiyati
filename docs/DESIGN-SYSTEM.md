# Yawmiyati design system (30 Nov 2026; new palette, heading font and awning 30 Dec 2026)

One identity in all five markets. The country changes the local facts, photographs and prices, never the palette.
The flags are the only country colour. Replaces the monochrome palette of 28 Nov ("black is everywhere": owner's phone test).

## Colour

Warm and feminine. Product photographs stay the most colourful thing on the page. Colours are set once, as tokens in
`src/styles.css` (`:root`), and reach components through the Tailwind theme (`bg-primary`, `text-sale`, `bg-blush` …).
A component never writes a colour value.

**Tokens only (25 Dec 2026).** Outside `src/styles.css` there is no hex, `rgb()`, `hsl()` or `oklch()` value, no arbitrary
colour utility (`text-[#f5dab1]`) and no colour from Tailwind's own palette (`text-white`, `bg-amber-50`, `from-black/80`).
A photograph's overlay uses `photo-foreground`, `photo-accent` and `photo-scrim`; a status box on the owner's pages uses a
token with an opacity (`bg-success/10`, `border-destructive/30`, `bg-gold-soft`). The same holds for corners, font sizes
and shadows (below). `node scripts/style-census.mjs --check` fails anything else; it runs in CI (`verify`), and
`node scripts/style-census.mjs` prints the count. The one file left out is `src/lib/error-page.ts`: the 500 page is served
when the app and its stylesheet have failed, so it carries its own CSS.

| Token | Value | Use | Never |
|---|---|---|---|
| `--background` | ivory `oklch(0.982 0.005 80)` | the page, the header, the tab bar, the order bars | |
| `--card` | white `oklch(0.997 0.002 80)` | cards, sheets, fields | |
| `--foreground` | navy `oklch(0.326 0.034 266)` (#2C3446) | body text, product titles | a button or a filled badge |
| `--heading` | navy, the same | `ym-h1/h2/h3` headings: colour is kept for what she can press | |
| `--wordmark` | black `oklch(0.16 0.004 60)` | **the wordmark only** (`text-wordmark`) | anything else |
| prices | `ym-price` uses `--primary` (berry rose); an offer price uses `--sale` | | |
| `--primary` | **berry rose** `oklch(0.5 0.15 5)` | every main button (أضف إلى السلة, اطلب الآن, إرسال الطلب), links, the active tab, focus rings, the selected chip, the announcement bar | |
| `--primary-hover` | `oklch(0.44 0.15 5)` | a main button under the pointer | |
| `--primary-foreground` | `oklch(0.99 0.004 10)` | text on berry | |
| `--blush` (= `--primary-soft`) | `oklch(0.95 0.025 10)` | section bands, the footer, the assistant's header, the "ordering opens soon" note, the selected quantity option | |
| `--accent` / `--accent-foreground` | `oklch(0.93 0.035 10)` / `oklch(0.36 0.11 5)` | a quiet highlight chip (the store chooser's «آخر زيارة») | offers |
| `--gold` / `--gold-foreground` | saffron `oklch(0.78 0.12 75)` / `oklch(0.25 0.03 70)` | **offers only**: the daily-offers countdown, sale and "عرض" badges, "N pieces" offer chips, free-delivery labels | anything that is not an offer |
| `--gold-soft` | `oklch(0.955 0.04 85)` | the daily-offers band, the free-delivery progress box, the "add a second piece" nudge | |
| `--sale` | dark saffron `oklch(0.45 0.1 60)` | offer text on a light background: an offer price, "وفّر", "سعر اليوم" (gold itself is too light for text) | |
| `--muted`, `--surface`, `--secondary` | warm greys | skeletons, picture placeholders, quiet boxes | |
| `--muted-foreground` | grey navy `oklch(0.47 0.03 266)` | secondary text | |
| `--success` | deep emerald `oklch(0.455 0.085 164)` | "added to cart", free delivery reached, any emerald text | |
| `--emerald` / `--emerald-soft` | #2F8F6B / a pale tint | a fill, a mark, a soft box | small text in `--emerald`: 3.8:1 on cream, too light. Use `--success` |
| `--rose` | #E8A3AE | the awning's second stripe, rose fills with navy text | text |
| `--destructive` | `oklch(0.5 0.19 27)` | errors | |
| `--ring` | = `--primary` | focus ring | |

**Contrast.** Every text/background pair in use is listed in `scripts/contrast.cjs` and must pass WCAG AA (4.5:1 for
text, 3:1 for the focus ring). It runs in CI (`verify`) and at the start of `scripts/design-qa.cjs`. Lowest pair today:
berry on a highlight, 5.24:1. When a component starts putting one token's text on another token's background, add the
pair to the script.

## Type
Headings `font-display` = Baloo Bhaijaan 2 (`src/fonts/heading-arabic.woff2`: Arabic letters, weights 600 to 800, 23 KB); text = Readex Pro Variable, with its digits and signs (`src/fonts/text-digits.woff2`) and English letters (`text-letters.woff2`) cut out of its Latin file. Both self-hosted.
Utilities: `ym-h1`, `ym-h2`, `ym-h3`, `ym-body`, `ym-eyebrow`, `ym-price`, `ym-price-lg` (the price that leads a product
or offer page, 28 px), `ym-display` (the headline over the home photograph), `ym-wordmark` (the wordmark in the header).
Arabic body line height is 1.75–1.9. Sizes come from the scale: Tailwind's steps (`text-xs` 12 px … `text-6xl`) plus three
of ours, `text-2xs` (11 px: tab labels, badges, the consent bar), `text-note` (13 px) and `text-body` (15 px, the size of
`ym-body`). A size in brackets (`text-[13px]`, `text-[1.9rem]`) fails the style check.

## The awning (30 Dec 2026)
`ym-awning`: raspberry and rose stripes with round scallops, 12 px high, one scallop per stripe. The sign of the brand. It hangs under the top strip (`TopStrip`). Decoration only: `aria-hidden`, no text on it.
Never pointed arches, lanterns, stars or crescents outside Ramadan.

## Radius (25 Dec 2026)
One scale, set in `src/styles.css` (`--r-*`). Tailwind's own steps are switched off (`--radius-*: initial`), so
`rounded-xl`, `rounded-2xl` or a bare `rounded` draw nothing and fail the style check.

| Class | Value | For |
|---|---|---|
| `rounded-full` | pill | every button, chip and round icon |
| `rounded-control` | 12 px | fields (`field`), selects, a search box, a menu row, a skeleton line, a chat bubble's tail |
| `rounded-card` | 20 px | cards (`ym-card`), product tiles, thumbnails, notes, option rows, menus |
| `rounded-media` | 28 px | the hero, a banner, a page-level panel, the search and assistant sheets from 640 px, the owner's panels |
| `rounded-mark` | 2 px | a flag |
| `rounded-none` | 0 | where a larger breakpoint squares a corner |

## Buttons (25 Dec 2026)
One set, as classes in `src/styles.css`; the shadcn `Button` component is not used by the store. Every button and every
link dressed as a button takes one of these. All are pills; the focus ring is the one global ring (berry, 2 px, 3 px away,
following the element's own corners; over a photograph it is the photograph's light colour).

| Class | Height on phones | For |
|---|---|---|
| `btn-primary` | 52 px | the main action: berry fill |
| `btn-outline` | 48 px | the second action: berry frame |
| `btn-quiet` | 44 px | a soft action: blush fill |
| `btn-link` | 44 px | a text action: no fill, no frame |
| `btn-icon` | 44 × 44 px | an icon alone (close, menu, plus and minus, add to cart on a tile) |

Modifiers: `btn-compact` (44 px and 14 px text, for a dense row, a toolbar, the buttons over the hero photograph, the
consent bar and the owner's pages), `btn-photo` and `btn-photo-outline` (over a photograph), `btn-danger` (removes or
switches off). A choice the shopper taps (a filter, a sort chip, a section chip, a suggested question) is `ym-option`, and
the chosen one adds `ym-option-on`: the chip at tap size. A button that paints its own fill or frame fails the style check.

## Shadows
`shadow-soft` (cards, the header once the page has scrolled), `shadow-lift` (a sheet, a menu, a floating button, a hover),
`shadow-bar` (a bar fixed to the bottom edge: it falls upwards). No other shadow.

## Money
`src/lib/store/money.ts` writes every price: Western digits, a no-break space, the market's abbreviation from the
dictionary (ر.س · د.إ · ر.ع · ج.م · د.ع). Never the device's own currency formatting: newer phones write the riyal with
its new sign (U+20C1), which many phone fonts lack (an empty box). `src/test/money.test.ts` and `design-qa.cjs` guard it.

## Components (utilities in `src/styles.css`)
The button set above, `field` (the one field style: 48 px, control radius), `ym-card` (the one card: card radius, a
border, white), `ym-chip` (a 28 px label; + `ym-chip-ink` = filled berry, `ym-chip-sand` = quiet highlight,
`ym-chip-gold` = offers only), `ym-option` (a chip the shopper taps, 44 px), `ym-menu-row` (a row of the country menu),
`ym-skeleton`, `ym-scroller`, `ym-section`, `ym-order-bar` (the buy bar and the order bar on phones),
`ym-assistant-sheet` (the assistant's full-screen sheet on phones). Page sections share one rhythm: `ym-section` (the page
margin and half of `--section-gap` above and below).

### Component inventory (26 Dec 2026, consistency review)
One part per job. A page that needs one of these imports it; it does not draw its own. `src/test/consistency.test.tsx`
fails a second breadcrumb, a second top strip, a second list of closed questions, a second icon for a fact, a text link
or a heading styled by hand, and a dictionary string no page reads.

| Part | File | Used on | Variants | Do / do not |
|---|---|---|---|---|
| `TopStrip` | `StoreChrome.tsx` | all three frames (`StoreFrame`, `MarketPreview`, `StoreProductPage`) | none | The country's `topStrip` sentence only. Do not write the strip's markup in a frame. |
| `StoreHeader`, `StoreFooter` | `StoreChrome.tsx` | all three frames | `focused` (checkout: no footer links, no tab bar) | A new page uses `StoreFrame`; only the home/search page and the product page own a frame (they carry the catalogue and the buy bar). |
| `Crumbs` | `PageParts.tsx` | every page with a path: section, product, set, offers, today, information pages, cart and order (off), preview cart | `className` for the product page's phone order (path after the page) | Starts at «الرئيسية», steps are links, the page itself is text with `aria-current`. Never starts with the brand name. |
| `PageHeader` | `PageParts.tsx` | offers, today, information pages | eyebrow, lead, children | `Crumbs` + one `ym-h1`. A page with a photo hero (home, section banner) uses `Crumbs` alone. |
| `DoorFacts` | `PageParts.tsx` | product page, set page | none | Payment, delivery, returns: one short line each. A row with more to say opens in place and its short line gives way to the full sentences, so nothing is read twice; one link, «سياسة المتجر كاملة», leads to the policy page. Pages that state the facts in full themselves (help, delivery and returns) carry no box. |
| `ProductBenefits`, `ProductParts` | `ProductParts.tsx` | product page, page of a product that is not available | none | What the page says about the product: the benefits, then the folding details. |
| `sayOnce` | `say-once.ts` | product page, set page, FAQ structured data | none | One fact, once: drops a line another line of the same page already says word for word or in full; never a caution, never a line that adds a figure or a negation. Any page that draws a product's own words reads them through it. |
| `FACT_ICON` | `PageParts.tsx` | every place a fact has an icon | payment = banknote, delivery = truck, call = phone, returns = turning arrow | Import the icon from here. `ShieldCheck` means privacy/"no card", `Lock` means a fixed value; neither means payment. |
| `QuestionList` | `PageParts.tsx` | help, section page, product page, set page | none | One card, divided rows, closed. The home page's questions are the one other form: the same card on phones, two columns of cards from 640 px. |
| `EmptyState` | `PageParts.tsx` | not-found pages, empty search, empty home, section/set not found | `level` h1/h2, `status` | One calm card: heading, sentence, ways onward. `CatalogUnavailable` is the same card for a failed read (it has the retry). |
| `Notice` | `PageParts.tsx` | cart, order page, preview note, price-range error | `tone`, `alert` | A sentence in a soft box. Not for facts (use `DoorFacts`). |
| `SectionLinks` | `PageParts.tsx` | not-found, empty search | none | Section chips (`ym-option`). A section link inside a sentence is `ym-link`. |
| `AskAssistantButton` | `PageParts.tsx` | help (the product page and the empty search open the assistant with the same icon and label) | none | The assistant's icon is the speech bubble (`MessageCircle`) everywhere: tab bar, button, sheet header. |
| `ProductTile`, `ProductRail`, `GridSkeleton` | `ProductTile.tsx` | every grid and rail | `showOffer`, `eager` | The one product card. `DailyOffers`' card is its offer form (saving line, crossed price) and keeps the tile's picture padding, title size and price size. `AddOnRow` (cart/product add-ons) is the one row form. |
| `BuyBox`, `QuantityStepper`, order bar | `BuyBox.tsx`, `ym-order-bar` | product, set, cart, checkout | none | One sticky bar on phones; the tab bar hides under it. |
| `ym-link` | `styles.css` | every link that stands alone ("see all", "policy details", "more from the section") | add `text-xs` for a note-size link | 44 px tall, berry, underlined. `btn-link` is a button that looks like a link (clear filters, read more). A link inside a sentence keeps the sentence's colour and gets `tap-area`. |
| `ym-h1/h2/h3`, `ym-eyebrow`, `ym-body` | `styles.css` | every heading and lead | `ym-display` for an h1 over a hero photograph; `text-photo-foreground!` on a heading over a photo | No `font-display text-…` by hand. A product card's title is body text, not a heading size. |

## Phones: one floating thing at a time
| Page | What floats at the bottom |
|---|---|
| Home, sections, search, offers, information | the tab bar (الرئيسية · الأقسام · البحث · اسألي · السلة) |
| Product | the buy bar (price + اطلبي الآن) once the main button has scrolled away; no tab bar |
| Cart, order page | the order bar (total + أكملي الطلب / إرسال الطلب); with ordering off, the tab bar instead |

There is no chat bubble on phones. The assistant opens from «اسألي» in the tab bar and from the product page's own
link, as a full-screen sheet with its close button in the header; its input stays above the keyboard and focus returns
to where it was. From 640 px up the bubble stays in the corner. The header is solid, with a soft shadow once the page
has scrolled.

## Rules
Tap targets ≥ 44 px; one `h1` per page; RTL first (logical properties, `ms-`/`me-`, never `left`/`right` for layout);
pictures always carry width/height or an aspect box; savings, stock notes and ratings appear only when the data behind
them is real (`scripts/check-storefront-truth.mjs`); a service line (how she pays, that we call her) is said once per page.
`scripts/design-qa.cjs` checks all of this in a real browser at 390 and 1280 px.

Accessibility and right to left (26 Dec 2026, `docs/handoff/ACCESSIBILITY-RTL-2026-12-26.md`):
- `node scripts/check-rtl.mjs --check` (CI) fails a physical-direction class (`ml-`, `left-`, `text-right`, `rounded-tl-`,
  `space-x-`), a physical side in `src/styles.css` and a right-pointing arrow icon in the storefront. A line that must stay
  physical says why with `rtl-ok` in a comment.
- A small text link inside a line (a breadcrumb, "all stores") keeps its look and gets a 44 px touch area with `tap-area`.
- A sheet that opens (search, the assistant, the phone menu, the enlarged picture) takes the focus, keeps Tab inside
  (`trapTab`, `src/lib/store/a11y.ts`), closes on Escape and gives the focus back to what opened it.
- A scroll started from code uses `scrollBehavior()`, which follows "reduce motion"; the stylesheet rule does not reach it.
- A count on a badge is `aria-hidden` and said once in words inside the control's name; an icon in a named control is `aria-hidden`.
- A field on a phone screen is 16 px (`text-base`, smaller only from `sm:`): iPhone Safari zooms into anything smaller.
- An order number or phone number inside Arabic is `<bdi dir="ltr">`; a price is one isolated unit (`ym-price`); "how far in
  the list" is words (`shownOf`), never a bare «17 - 32 / 40».
`src/test/accessibility-rtl.test.tsx` locks these.

## Picture sizes and loading (25 Dec 2026)
Every product picture has two files: the card file (360 px) and the full picture; `productMediaSrcSet` offers exactly
those. Each place states the width the picture really has on screen (`src/lib/store/product-media.ts`:
`PRODUCT_TILE_SIZES` for a grid tile, `PRODUCT_RAIL_SIZES` for a rail card, `PRODUCT_GALLERY_SIZES`,
`PRODUCT_THUMB_SIZES`), so a phone at up to 2x takes the card file; a new placement gets its own measured value, never a
round "50vw". The first row of a page that opens on products (search, the day's offers, a section without its own
photograph) is `eager`, its first two pictures `lead` (fetched first); every other tile is lazy. Where a photograph
opens the page (home, a section with its own photograph) the tiles wait for it. The cart's place is one screen tall in
every state (`CART_AREA`), so the footer never moves while it loads. `src/test/picture-placements.test.tsx`,
`cart-reserved-space.test.tsx`.

## Main picture (11 Dec 2026, session 13)

The main picture is the first picture of a product: the one on every grid tile, in search, in the cart and on a shared
link.

**The four picture steps (owner, 29 Dec 2026; `docs/handoff/PICTURES-FOR-GOOD.md`).** Every product goes through them in this order and stops at the first that works.
No product is left out only because its first photo is weak.

1. A clean photo of Taager's own: every photo of the product and its variants, then clear frames of Taager's own video.
2. Free cleaning: crop one view, remove text or a badge that lies on the background, cut the product out onto white, enlarge a small sharp photo.
3. An AI tool only if changing the background alone would solve it. It costs money: it is noted and counted, never done without the owner's yes. Go on to step 4 meanwhile.
4. Taager's best honest photo of the right product, although it misses a point of the standard below: `not_featured`, reason `weak_main_picture`, `main_ok` false. Sold, but last in
   lists and never on the home page, in an offer or in an ad.

Out only when no photo honestly shows what the customer receives, or for another rule (never sold, a false or medical claim, the wrong product, a look-alike brand). The
product, its colour and its number of pieces are never drawn or changed. Steps 1 and 2 must meet the standard below; step 4 is the only exception to it.

A main picture **passes** when all of this is true (owner, 15 Dec 2026; it replaces the stricter rule of 11-14 Dec,
which also asked for a light plain background and no hands or scenes):

1. **The whole product the customer receives.** Nothing cut off by the frame; for a set or bundle, every piece.
2. **Nothing added**: no added text in any language, logo, watermark, price, badge or sales graphics (arrows, icons,
   size lines, before/after frames). Print on the product or on its box is part of the product and is fine.
3. **One picture**: not a collage of several pictures (not the same product twice side by side).
4. **Nothing that is not included**: no other item in the picture that the customer does not receive (a cup, food or a
   phone styled beside it), unless it is plainly the scene (a room, a counter).
5. **At least 500 px**: a smaller photo is upscaled (never refused for size alone), and it must still look sharp.
6. **The item the title names**: the same model, colour, count and set as the title and the page.

Allowed since 15 Dec 2026: scenes (a room, a counter, a stand), lifestyle shots, and a hand holding or using the product.
Galleries follow the same rule. Photos come only from Taager's own photos and from frames of Taager's own videos, never
from another shop.

Choosing: the first gallery photo that passes leads; the old first picture stays in the gallery. If no supplier photo
passes, the product is hidden (`paused.kind = "main_picture"`, with the reason and the photo ids that were looked at)
and returns when Taager adds a photo that passes: the nightly run lists hidden products that have a new supplier photo.

How it is enforced:

- **Builds**: the page writer's picture check sets `content.pictures.main_ok`; `brain_claude_publish` never publishes a
  page whose main picture failed (`docs/handoff/SESSION-HELPER-BRIEF.md` carries this standard).
- **Measured first** (15 Dec 2026 rule): `python3 scripts/picture-check.py check <photo ids…>` cuts the product out,
  finds text lines with a local detector and fails `added_text` (a line mostly outside the product's outline),
  `collage`, `cut_off` (the product touches two sides of the frame) and `no_product`; `upscale` is a note. A failed
  photo may pass through the studio (the product on white, the added text gone), checked again; a passed one still
  needs the full-size look (logos and badges without text, items not included). `selftest` checks the rule.
- **After a look**: a session records the picture it approved in `extras.main_picture_ok` (the photo id). The nightly
  run (`store_picture_check`, step `main_pictures`) reports every shown product whose first picture is not the approved
  one: a new product nobody has looked at, or a picture that changed.
- **The frame**: every product picture is drawn whole (`object-fit: contain`) in the same square white frame with even
  padding (`ProductTile.tsx`; test `product-picture-frame.test.ts`). A product picture is never cropped or stretched.

### Studio pictures (session 16, 13 Dec 2026)

When no supplier photo passes as it is, the picture studio may make one that does, from the supplier's own photo of
the product: `scripts/picture-studio.py` cuts the product out with a free local background-removal model (rembg,
ISNet "general use", on the CPU) and places it, centred and 1:1 (never enlarged), on a pure white square with the
product at 80% of the side. Nothing is drawn, generated or retouched; every pixel of the product is the supplier's.
The result must meet every point above at full size, beside the original: no text, badge, logo, arrow or hand left
on or over the product, nothing of the product cut off or eaten away (thin handles, cables, clear and white parts), at
least 500 px for the square (since 15 Dec 2026 a smaller result is upscaled, if it still looks sharp), the right model, colour and count.
Files live in our public Storage bucket `product-media` (`studio/<uuid>.jpg`, card size `studio/360/<uuid>.jpg`), id
`studio-<uuid>.jpg`, served through `/media/p/` like every product picture. `public.studio_pictures` records each one
(source photo, variant, model and settings, checksums, who approved it); `studio_restore()` puts it first, keeps the
supplier's real photos after it and records the approvals the nightly checks read. The supplier's photos stay in the
gallery. How it runs: `docs/handoff/STUDIO-HELPER-BRIEF.md`, `docs/handoff/SESSION-MODE.md` ("Picture studio").

Galleries: a photo that shows another colour, model or count than the product, and a repeated photo, is removed.
