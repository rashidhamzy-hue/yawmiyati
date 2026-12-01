# Yawmiyati design system (30 Nov 2026, session 7)

One identity in all five markets. The country changes the local facts, photographs and prices, never the palette.
The flags are the only country colour. Replaces the monochrome palette of 28 Nov ("black is everywhere": owner's phone test).

## Colour

Warm and feminine. Product photographs stay the most colourful thing on the page. Colours are set once, as tokens in
`src/styles.css` (`:root`), and reach components through the Tailwind theme (`bg-primary`, `text-sale`, `bg-blush` …).
A component never writes a colour value.

| Token | Value | Use | Never |
|---|---|---|---|
| `--background` | ivory `oklch(0.982 0.005 80)` | the page, the header, the tab bar, the order bars | |
| `--card` | white `oklch(0.997 0.002 80)` | cards, sheets, fields | |
| `--foreground` | plum ink `oklch(0.34 0.06 355)` (1 Dec: near-black was too heavy) | body text, product titles | a button or a filled badge |
| `--heading` | deep berry `oklch(0.41 0.135 5)` | `ym-h1/h2/h3` headings | body text |
| `--wordmark` | black `oklch(0.16 0.004 60)` | **the wordmark only** (`text-wordmark`) | anything else |
| prices | `ym-price` uses `--primary` (berry rose); an offer price uses `--sale` | | |
| `--primary` | **berry rose** `oklch(0.5 0.15 5)` | every main button (أضيفي إلى السلة, اطلبي الآن, إرسال الطلب), links, the active tab, focus rings, the selected chip, the announcement bar | |
| `--primary-hover` | `oklch(0.44 0.15 5)` | a main button under the pointer | |
| `--primary-foreground` | `oklch(0.99 0.004 10)` | text on berry | |
| `--blush` (= `--primary-soft`) | `oklch(0.95 0.025 10)` | section bands, the footer, the assistant's header, the "ordering opens soon" note, the selected quantity option | |
| `--accent` / `--accent-foreground` | `oklch(0.93 0.035 10)` / `oklch(0.36 0.11 5)` | a quiet highlight chip (low stock) | offers |
| `--gold` / `--gold-foreground` | saffron `oklch(0.78 0.12 75)` / `oklch(0.25 0.03 70)` | **offers only**: the daily-offers countdown, sale and "عرض" badges, "N pieces" offer chips, free-delivery labels | anything that is not an offer |
| `--gold-soft` | `oklch(0.955 0.04 85)` | the daily-offers band, the free-delivery progress box, the "add a second piece" nudge | |
| `--sale` | dark saffron `oklch(0.45 0.1 60)` | offer text on a light background: an offer price, "وفّري", "سعر اليوم" (gold itself is too light for text) | |
| `--muted`, `--surface`, `--secondary` | warm greys | skeletons, picture placeholders, quiet boxes | |
| `--muted-foreground` | mauve grey `oklch(0.46 0.035 355)` | secondary text | |
| `--success` | deep green `oklch(0.43 0.085 155)` | "added to cart", free delivery reached | |
| `--destructive` | `oklch(0.5 0.19 27)` | errors | |
| `--ring` | = `--primary` | focus ring | |

**Contrast.** Every text/background pair in use is listed in `scripts/contrast.cjs` and must pass WCAG AA (4.5:1 for
text, 3:1 for the focus ring). It runs in CI (`verify`) and at the start of `scripts/design-qa.cjs`. Lowest pair today:
berry on a highlight, 5.24:1. When a component starts putting one token's text on another token's background, add the
pair to the script.

## Type
Headings `font-display` = El Messiri Variable; text = Readex Pro Variable (both self-hosted, one file per family).
Utilities: `ym-h1`, `ym-h2`, `ym-h3`, `ym-body`, `ym-eyebrow`, `ym-price`. Arabic body line height is 1.75–1.9.

## Money
`src/lib/store/money.ts` writes every price: Western digits, a no-break space, the market's abbreviation from the
dictionary (ر.س · د.إ · ر.ع · ج.م · د.ع). Never the device's own currency formatting: newer phones write the riyal with
its new sign (U+20C1), which many phone fonts lack (an empty box). `src/test/money.test.ts` and `design-qa.cjs` guard it.

## Components (utilities in `src/styles.css`)
`btn-primary` (52 px, berry pill), `btn-outline` (berry outline), `btn-quiet` (blush), `field`, `ym-card`,
`ym-chip` (+ `ym-chip-ink` = filled berry, `ym-chip-sand` = quiet highlight, `ym-chip-gold` = offers only),
`ym-skeleton`, `ym-scroller`, `ym-section`, `ym-order-bar` (the buy bar and the order bar on phones),
`ym-assistant-sheet` (the assistant's full-screen sheet on phones).

## Phones: one floating thing at a time
| Page | What floats at the bottom |
|---|---|
| Home, sections, search, offers, story, information | the tab bar (الرئيسية · الأقسام · البحث · اسألي · السلة) |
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
