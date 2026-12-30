# Places for pictures (30 Dec 2026)

Every place below is ready and empty. An empty place looks exactly as it did before. No picture was drawn or added.

| Place | Where it shows | Without a picture | Smallest file |
|---|---|---|---|
| `home-hero` (and `--phone`) | behind the headline of the home page; a cut of its own below 640 px | today's photograph | 1600 px wide, phone 720 |
| `section-<name>` (and `--phone`) | the section's banner and its tile on the home page | today's photograph, or the best product | 1280 px |
| `promise-payment`, `-delivery`, `-returns`, `-call` | home page and the facts box of a product; the call shows where the order form is on the page | today's icon | 128 px, see-through background |
| `step-1` to `step-4` | "how to order" on the home page | the row is not there; it needs all four | 480 px, 4:3 |
| `empty-cart` | the empty cart | today's photograph | 720 px |
| `no-result`, `not-found` | a search with no result; a page that does not exist | nothing | 480 px |
| `order-received` | the thank-you page | today's photograph | 720 px |
| `help-button` | the help button on a computer and in the phone's bottom bar | today's icon | 128 px, see-through background |

## Filling one

```bash
python3 scripts/place-picture.py home-hero wide.png --phone phone.png
```

It writes AVIF and WebP files in several widths and the entry in `src/lib/store/picture-places.json`; `--remove <place>` takes both away. Then one small pull request.
Words belong in the page, not in the picture. Keep the right half of the home and section pictures calm: the headline stands there.
All five stores share one picture per place.

## How it works

`src/lib/store/picture-places.ts` (places), `PlacePicture.tsx` (draws), `OrderSteps.tsx` (the four steps). Width and height are always stated; only the first big picture loads early.
Tests: `src/test/picture-places.test.tsx`. On 30 Dec 2026 a test copy with coloured shapes in all places but the thank-you page was walked at 360, 390 and 1280 px: no picture broken or loaded twice, no sideways scroll,
layout movement at most 0.003 (the limit for "good" is 0.1).
