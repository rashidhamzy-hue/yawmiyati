# Places for pictures (30 Dec 2026)

The owner's 42 approved pictures arrived on 30 Dec 2026 (look session). The places marked **filled** hold one; the others are ready and still look as before. No picture was drawn, generated or changed: each file is the approved one, resized.

| Place | Where it shows | Without a picture | Smallest file |
|---|---|---|---|
| `home-hero` (and `--phone`) **filled, new on 1 Jan 2027** | the guide at her own stall, 21:9; a 4:3 cut of its own below 768 px. Stall on the left, calm wall on the right; her face and hand between 29% and 58% of the height (the cut keeps that band, `brand-logo.test.tsx`) | nothing | 1600 px wide, phone 720 |
| `offers-tile` **filled** | the «العروض» tile in the home page's row of sections; its ground is the token `--offers-tile` | the label icon on gold | 480 px, square |
| `helper-greeting` **filled** | the guide waving from behind her greeting in the helper's window, only while a talk is new | nothing | 480 px, square, on the page's cream |
| `home-hero-ramadan` **filled** | the same place in Ramadan and Eid, by the store's calendar (prepared, off: `ramadan-look.ts`) | the usual picture | 1600 px wide |
| `offers-top` **filled** | the awning over today's offers on the home page; only the awning is shown, the stars and confetti under it are cut because words stand there (`.ym-offers-top`) | nothing | 1280 px wide, see-through background |
| `section-<name>` **filled, all 11** | the section's tile on the home page, and a tile beside the title of the section page. A drawing is never stretched into a banner | today's photograph, or the best product | 240 px, see-through background |
| `promise-prices`, `-offers`, `-door`, `-ask` **filled** | the four promises of the home page, in this order | nothing | 128 px, see-through background |
| `step-1` to `step-4` **filled** | "how to order" on the home page | the row is not there; it needs all four | 240 px, see-through background |
| `guide-<pose>`: `waving`, `showing`, `standing`, `sorry`, `ramadan`, `thinking`, `phone`, `delivery` **all filled** | the guide: greeting on the home page only in the Ramadan and Eid looks (since 1 Jan 2027 she stands in `home-hero` itself); `standing` on the order page; `sorry` when the store cannot be read or a set is gone; `ramadan` in the Ramadan look. Every moment is listed in `LOOK.md`, section 3 | she is not drawn | 360 px, see-through background |
| `guide-face-<mood>`: `happy`, `thinking`, `sorry` **filled**; `laughing`, `surprised`, `wink` | the helper's chat header: smiling, and thinking while an answer is on its way (`sorry` is placed and not used yet) | nothing | 160 px |
| `empty-cart` **filled** | the empty cart, on a soft panel | today's photograph | 360 px |
| `no-result`, `not-found` **filled** | a search with no result; a page that does not exist | nothing | 360 px, 720 px |
| `order-received` **filled** | the thank-you page and the order lookup, on a soft panel | today's photograph | 360 px |
| `help-button` **filled** | the help button on a computer and in the phone's bottom bar | today's icon | 128 px |
| `home-hero-eid` **filled** | the home hero on the days of both Eids (prepared, off with the Ramadan look) | the Ramadan picture | 1600 px wide |
| `page-about-opening` **filled** | beside the opening of «حكاية سوق هنا» | `page-about`, the stall | 1600 × 1000 (shown 16:10; on a phone 5:4 around the middle) |
| `page-about`, `page-help`, `page-delivery-returns`, `page-choose-country` **filled** | the head of that page | no picture, the page as before | 960 px wide |
| `info-payment`, `-delivery`, `-returns`, `-privacy`, `-terms`, `-contact` **filled** | heads of the information pages and the links to them | no drawing | 128 px |
| `status-received`, `-confirmed`, `-preparing`, `-on-the-way`, `-delivered`, `-cancelled` **filled** | order look-up; the road on the thank-you page once the first five are there | the round tick | 240 px |

## Filling one

```bash
python3 scripts/place-picture.py home-hero wide.png --phone phone.png
```

It writes AVIF and WebP files in several widths and the entry in `src/lib/store/picture-places.json`; `--remove <place>` takes both away. Then one small pull request.
Words belong in the page, not in the picture. Keep the right half of the home and section pictures calm: the headline stands there.
All five stores share one picture per place. Since 31 Dec 2026 three places share one drawing, the delivery van: `step-3`, `info-delivery` and `status-on-the-way` name the same file in `picture-places.json` (the two older files stay in `public/pictures/`). Pictures still to be drawn again, with prompts: `SESSION-J.md`, section 6.

## How it works

`src/lib/store/picture-places.ts` (places), `PlacePicture.tsx` (draws), `HomeParts.tsx` (the four steps, the promises, the section tiles). Width and height are always stated; only the first big picture loads early (`first`), a smaller picture of the first screen loads with the page without jumping the queue (`soon`), everything else when it comes near.
Tests: `src/test/picture-places.test.tsx`. On 30 Dec 2026 a test copy with coloured shapes in all places but the thank-you page was walked at 360, 390 and 1280 px: no picture broken or loaded twice, no sideways scroll,
layout movement at most 0.003 (the limit for "good" is 0.1).

## Replaced on 1 January 2027 (session L)

`page-delivery-returns` (the cream van with the green band, as everywhere else) and `promise-door` (a cream door, as in the steps): the
owner's own files, placed as they are. Since then only the first picture of a page (`first`) is urgent; every other drawing is fetched with low
priority (`PlacePicture.tsx`), so ten small drawings no longer hold the main picture back.
