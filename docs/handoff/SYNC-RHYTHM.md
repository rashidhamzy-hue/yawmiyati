# The rhythm of the Taager sync, and what happens to products that run out (1 January 2027, session M3)

Code and migrations `20270131090000` to `20270131120000`, each with an undo file in `undo/`. What is applied and live: `SESSION-M3.md`. No server ever signs in to
Taager: only the owner's own bookmark reads it, in the owner's own browser, at the pace of a person.

## 1. One setting per store

`/admin` → Settings → Taager sync → How often. It can be changed at any time; the next question of the bookmark follows it.

| Setting | What is asked |
|---|---|
| Off | nothing (today, in every store). A store that takes orders still closes after 72 hours without a sync |
| Only when needed | before a planned opening or test window; when an open store's last sync is 48 hours old (24 in Iraq); when an order waits and the reading of its products is too old |
| Once a day | one whole sync a day, and all of the above |
| Every 4 hours, Every hour | one whole sync a day, and prices and stock in between. Only these two need the computer to stay on |
| Automatic | chosen from orders a day, visits a day, running ads, sale days and how fast stock moves. Quicker at once, slower only after a calm time. The reason stands in one sentence on the page. A store without running ads and with few orders never gets a rhythm that needs the computer on |

Every limit stands in `sync_limits`, one row per store, changed under "Plan an opening, limits" or by a proposal the owner taps in Telegram (`sync_propose(store, change, why)`,
for the Master Agent). Sale days stand in `sale_days`; Ramadan and the Eids come from the one calendar. Visits are counted without anything about the visitor: one
count for about ten page views (`visit-note.server.ts`), only a number per store and day.

A planned opening is only a reminder to sync before it. It opens nothing.

## 2. One click

1. The bookmark opens the owner page and asks `owner_sync_plan`. It shows, store by store, what it will do, why, and how long it takes, and starts after 10 seconds.
   "Choose myself" gives the old questions (stock, quick, full, test).
2. It does only what is due, the shortest first: the hot list, prices and stock, a quick sync, or every product page when most pages were last read long ago.
3. It stops. Only with "Every 4 hours" or "Every hour" it stays and asks again at the next time.

Nothing is due while the rhythm is Off or while nothing is old: the box says so and changes nothing.

## 3. The hot list

`sync_hot_list(store)`: products in running ads, products that waiting orders hold, the most ordered ones, and those with few pieces, at most `hot_size`. The bookmark opens each one's
own page for the exact number of pieces. Alone it takes a minute or two.

## 4. Fresh before sending

When the owner sends a waiting order on and the reading of its products is older than `order_minutes`, `/admin` and Telegram say so first and offer the small sync. After it price and
stock are checked again; a Taager price that rose so far that the order no longer earns enough is asked as well. "Send anyway" stays possible and is written in the log.

## 5. Reminders

`sync_tick`, every 10 minutes: one Telegram message per thing that is due, with the reason; never at night, never twice for the same thing (`sync_told`), none while the rhythm is Off.
The hourly GitHub reminder speaks only of stores that take orders. The rule of 72 hours is unchanged.

## 6. What a change does

`bun scripts/one-change-sim.ts --table`: 24 changes, 18 places, five stores (`ONE-CHANGE-2026-12-28.md`). How long it takes after the reading, from the waits in the code (not measured live, no
real sync was run): out of stock and sales go into the next rebuild of the store's copy, at most a minute, and every Worker looks for a new copy each minute: two minutes at most. A new
**price** is worked out first, 20 to 80 seconds after the file (it was 2 to 3 minutes): about two minutes, three and a half at worst. The order form always asks the
database itself, so nobody pays an old price meanwhile.

## 7. Out of stock, removed, off sale

| State | Address | Page |
|---|---|---|
| Out of stock | 200, `OutOfStock` | no price, no button, up to four products in stock |
| Out for 60 days (90 when somebody once came to the page from a search engine or a link on another site), or removed by Taager | 301 to a very close product; without one 410 | the 410 shows products of the same kind or section that can be bought now |
| Safety, brand copy, wrong page, recall | 410 at once, never a 301 | the same, without the old name |
| Back in stock, or Taager has it again | 200, the same address | the page as it was |
| Never existed | 404 | as before |

- The days run only while the sync is fresh. "Removed by Taager" is believed only after a fresh whole sync, and not when many products vanish at once: then they count as out of stock.
- A section page stays 200 with few products; it is only not listed below three.
- Product feeds carry a product that ran out as "out of stock" for 7 counted days, then leave it out (`public_feed_absent`). When that list cannot be read, the feed is as before.
- `public_visit_note` takes only a number and an address that exists, up to a ceiling a day. A stranger who abuses it can at most raise the visits (a daily reminder) or keep one page for 90 days.

## 8. Quiet mode

While no store takes orders and no window is open, ten jobs that have nothing to do run every 30 minutes instead of every 1 to 10 (`quiet_mode`, `quiet_skip`).
It ends by itself at the next turn when a store or a test window opens, an opening is planned within a day, or an order is waiting or younger than two days. A job with work of its own
(a Telegram message, a customer who just wrote, a case, a build, a first bad check) is never slowed. Never slowed at all: the work after a sync, the rebuild of the stores' copies, the clock that closes windows.
What may come later in quiet mode: a dry order every 6 hours and an order-site check every 30 minutes keep their times; a first fault is checked again after 15 minutes as always.
Off: `update public.quiet_mode set enabled = false where one;` through a migration.

## 9. Our picture store

Counted on 1 January 2027: 2,395 pictures of Taager on sale pages (sample of 24: 21 KB each, 10 KB in the small size) and 2,240 of our own: far under 1 GB. Every picture
under `/media/` is kept at its first view, until all together come near 2 GB (`media-room.server.ts`); then nothing new is kept and everything still shows. Videos (928) are not kept.
