# The quantity-price calculation is light (31 December 2026, session 38)

State: DATABASE-TESTED on practice copies, SOURCE-ONLY on the real database until the steps of section 6 are done.

## 1. Where the time went
One call of `store_quantity_offers` read all products of the store ten times, worked out every cost five times and all offers twice: each part it needs asks for the same things again and starts from nothing.

## 2. What changed (`20270128090000_offers_read_once.sql`)
1. The first question works out products, costs and offers once and keeps them while it runs (`store_parts_open`, `store_parts_close`). It is the way one order already works (`order_basket`). Used by the quantity prices,
   the offer list, the day's offers, the figures for the offers (`brain_offer_inputs_core`) and the figures for the daily offers. The functions that decide a price (`…_compute`) are word for word as they were.
2. The daily offers opened every set again for every product; now once.
3. Look-alikes are compared word by word only when the first picture or the section is the same. Every rule already asked for one of the two.
4. The night's shared reading no longer works out "new" and "in demand", which none of its questions uses.
5. Two small sums, asked 80,000 times in one reading, are worked out in place by the database. They no longer appear in its call counters, so `scripts/order-speed-sim.ts` now counts `taager_tiers`, once for each product worked out.

**The file checks itself**: before the change it asks all five stores for quantity prices, offers and the day's offers, and asks again after it. One different row, price or place in the list, and nothing is applied.

## 3. Seconds, Saudi Arabia
Real database, read only, 31 December, same rows and same order in all five stores. "After" is the new way of reading, imitated with the functions that are there today, so these are not yet times of the applied change:

| | Rows | Before | After |
|---|---|---|---|
| Quantity prices, Saudi Arabia | 165 | 9.8 to 15.1 | 2.6 |
| UAE / Oman / Egypt / Iraq | 14 / 11 / 27 / 29 | 1.4 / 0.8 / 1.8 / 1.4 | 0.2 / 0.2 / 0.5 / 0.3 |
| Look-alikes, Saudi Arabia | 0 | 6.9 | 3.3 (asked second, so perhaps a little flattered) |

Practice copy (made-up prices, a faster computer), Saudi Arabia:

| | Same size, before | after | Three times the size, before | after |
|---|---|---|---|---|
| Quantity prices | 3.6 | 0.7 | 14.3 | 2.0 |
| Daily offers | 8.6 | 3.0 | 35.0 | 9.7 |
| Standing offers | 5.6 | 2.2 | 18.1 | 7.3 |
| Taager's sets | 1.2 | 0.7 | 6.3 | 2.5 |
| Store check, asked by itself | 5.0 | 1.5 | 17.0 | 4.5 |
| Rebuild of the pages | 1.0 | 0.8 | 4.2 | 3.0 |

The two sides were measured in separate runs on the same computer, so read them as sizes, not to the tenth.

## 4. The night
The first call of the Saudi night took 94 s on a quiet run (08:48) and 125 s on a slower one (08:11). The two offer steps were 47 and 59 s of it. Counted carefully (half of those two steps saved; the practice copy saves 60 to 65%) that is about **70 and
95 s of 150**: at least 50 s of room on a quiet day. This is worked out, not measured; the first night after the change shows it.

The store check's own reading was not what made it slow: at 08:13 the same shared reading took 4.4 s for the price audit, and at 08:14 it took 20 s for the store check, side by side with some 440 requests for pictures on the same server.
That part gains little from this change. On 31 December at 08:51 the whole server stood still for a while; no lighter calculation prevents that. The second try (`SECOND-TRY.md`) stays the net for it.

## 5. The warning (`20270128100000_night_time_warning.sql`)
Each half of the night writes its seconds and its three slowest steps ("nightly time_work", "nightly time_checks"). Above 100 of the 150 seconds the owner gets one Telegram message, "The nightly work takes too long", and a line in `/admin`; it
closes after a shorter night. It does not close the launch gate. A night that was cut off, or red, is told as before.

## 6. Steps, once the owner writes "The database is free"
Not between 03:15 and 04:05 UTC. Stop at the first red step.
1. Merge the pull request. Deploy Yawmiyati Brain runs by itself; start "Deploy owner channel functions" and "Deploy owner pages function" by hand (the words of the warning).
2. Staging SQL, migration `20270128090000_offers_read_once.sql`. "NOT APPLIED" means a row differed: keep the text, change nothing.
3. Staging SQL, tests `offers-read-once-test.sql`, then `offers-read-once-day-test.sql`. They ask every store in the old and the new way, so each may need up to a minute, and more when the server is slow.
4. Staging SQL, migration `20270128100000_night_time_warning.sql`, test `night-time-warning-test.sql`.
5. Time `select count(*) from store_quantity_offers('sa')` three times: under 3 s.
6. The tent, section 7.
7. The catalogue pause stays on, so there is no night to look at yet. After the pause, read "nightly time_work" of Saudi Arabia.

Way back: `docs/handoff/undo/offers-read-once-undo.sql` and `night-time-warning-undo.sql`.

After any change to how offers are read: `scripts/local-db/offers-same.sh` (real size, about a minute) and `offers-same.sh 3` (three times the size, about three minutes): every row, old against new, for stores as they are, with all rules on, with
Taager's figures moved, and with look-alikes.

## 7. The tent SA05103410099: prepared, not applied (`20270128110000_tent_17607.sql`)
| | Page today | Prepared, as Taager says now |
|---|---|---|
| Title | خيمة عائلية كبيرة بمظلة أمامية وتهوية جانبية | خيمة عائلية 300 × 300 سم بمظلة أمامية |
| Size | 430 × 305 × 205 cm | 300 × 300 cm, 220 cm high in the middle |
| People | 6 to 8 | 3 adults asleep, 10 people sitting |
| Colour | dark green | beige and brown |
| In the box | 8 steel poles, 4 pegs, 2 ropes | tent, pegs, ropes, bag: Taager gives no numbers now |
| Pictures | three of the old green tent | the whole tent, and its door with the canopy; both cut from Taager's present photos, nothing drawn or changed |

Price, offers and stock stay. The address keeps its old words (`family-camping-tent-6-8-persons-17607`): a changed address would break links and feeds.
1. "Studio pictures upload" with `docs/handoff/pictures-gallery/uploads/tent-17607.json`.
2. Staging SQL, migration `20270128110000_tent_17607.sql`. It stops when a picture is missing or the page was changed since 31 December.

Way back: `docs/handoff/undo/tent-17607-undo.sql`.
