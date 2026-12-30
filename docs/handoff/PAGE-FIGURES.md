# Pages that stated a figure without a source (30 Dec 2026, session 31)

The nightly check found 25 products on sale (Saudi Arabia 20, Egypt 4, Iraq 1) whose page states a figure that is not in Taager's text. Each was read again against Taager's
present text and every one of its photos at full size.

## The cause

**Taager rewrites its products.** After our pages were written, Taager gave many of them new text and new photos, often of a newer model. For 25 products on sale every photo had
been replaced. Our page then still described, and showed, the old one. So the answer was rarely "record the source": the page had to follow the product that is sent today.

## What was done

| Result | Products |
|---|---|
| The figure is right and stands in Taager's text or photo in words ("two speeds", 1 + 1 + 1 pieces): recorded, page unchanged | 3: EG030106RD99, EG050701MHB70000, SA030401QM0099 |
| The page now follows Taager's present text; a figure with no source is gone | 22 |
| Found on the way: every photo was new and the page described an older model, though no figure was flagged | 4: SA030101IA0099, SA0302022TABLE09, SA050103RP0099, OM030401SANY99 |
| Of these 29, new pictures (Taager's own; a strip of sales text is cut off, nothing is drawn or removed) | 12 |

No price, offer, stock, state or address changed.

### The ones that mattered for safety

| Product | The page said | Taager says |
|---|---|---|
| Child's electric car SA05030010099 | up to 50 kg, from 2 years | **up to 30 kg**, 3 to 8 years |
| Hanging chair SA030121010099 | up to 150 kg | over 120 kg (the page says 120) |
| Camping table SA0302022TABLE09 | up to 100 kg | **10 to 15 kg**, do not sit on it |
| Potty ladder SA050502SP0099 | no assembly, no load stated | up to 20 kg, assembled with the screws supplied |
| Kitchen holder SA030101IA0099 | steel, up to 20 kg | white, no load stated: the line is gone |
| Kitchen trolley SA030403XP0099 | up to 90 kg | no load stated: the line is gone |

### Wrong product on the page

SA030401PIT099 (two peelers → one green peeler with a container), SA050106YZ0099 (car vacuum, other colour and parts), SA030104MSWT99 (vacuum, other colour), SA010103FE0099 (phone
holder, now black), SA050103RP0099 (cup holder, another make), SA050105BLKBOX (the rear camera **is** in the box now), SA0302022TABLE09 (low table), OM030401SANY99 (six
temperatures and a timer, not three), SA030101IA0099 (white, six hooks).

## How it was made

`supabase/migrations/20270112130000_page_figures.sql` through `brain_apply_corrections`, all or nothing. Before it, `page_copy_keep` saves every page, picture and approval in
`page_copies`; `page_copy_back('page-figures-31')` puts them back. Pictures: `docs/handoff/pictures-gallery/uploads/page-figures-31.json` with "Studio pictures upload", first.
Rehearsed on the practice copy with the 29 real pages: applied without a fault, prices the same, the undo gives exactly the state before. Test: `docs/page-figures-test.sql`.

## Still open

A figure that is wrong but also happens to stand somewhere in Taager's text is not seen by the nightly check (the camping table's 100 kg was the chair's load). A page is only safe
when somebody compares it after Taager changes a product's photos. In the weekly routine: read again every product whose photos in the catalogue are all different from ours.
