# Session M3: the sync rhythm, products that run out, quiet mode (1 January 2027)

Ordering, the catalogue pause, real syncs, nightly work, ads, the paid helper and indexing stayed off the whole time. Nobody was contacted, nothing spent. Guide: `SYNC-RHYTHM.md`.

**Status: merged and deployed 1 January 2027, 13:10 UTC ([pull request 1006](https://github.com/rashidhamzy-hue/yawmiyati/pull/1006), all 23 checks green).** Migrations `20270131090000_sync_rhythm`, `20270131100000_fresh_before_sending`,
`20270131110000_gone_and_visits`, `20270131120000_quiet_mode` applied right after with Staging SQL; each has its undo file. No server function changed. Read afterwards: no store open, every rhythm Off, no reminder sent, 268 MB.

**The database is free.**

## 1. What changed

| Item | How sure |
|---|---|
| One sync setting per store, "Automatic" with its reason, planned opening, limits in the database, proposals by Telegram | DATABASE-TESTED on a practice copy; live and Off in all five stores, its clock ran at 13:18 UTC without an error. `/admin` checked on a local shop at 390 and 360 px |
| Bookmark v15: asks what is due, does only that, stops | SOURCE-ONLY against the real Taager; proven against the pretend Taager (three test programs, all passed) |
| Hot list, its own pages, alone in a minute or two | the same |
| A waiting order with old figures offers the small sync; price and stock checked again after it | DATABASE-TESTED |
| One reminder with the reason, never at night, never twice, none while Off | DATABASE-TESTED |
| Out of stock, removed, off sale; feeds "out of stock" for 7 days; 410 page with products | VERIFIED LIVE: two removed products (Saudi Arabia, Egypt) answer 410 with four others, an unknown address 404. 301, 200 out of stock and the 7 days in the feeds: DATABASE-TESTED and on the built store |
| Quiet mode: ten idle jobs every 30 minutes while nothing can happen | VERIFIED LIVE that it is on and no job fails; the waking up is DATABASE-TESTED |
| Pictures under `/media/` kept up to 2 GB, no videos | VERIFIED LIVE: the bucket fills, the size note `media-room.json` is written, the same picture 0.42 s, then 0.13 s |
| The other uses of `env` and `ctx` in `src/server.ts` | repaired, see section 2 |

## 2. What `env` and `ctx` were hiding

The build tool hands both over empty. So, until now: the first HTML never used the copy in our bucket; the work it left for "after the answer" could be cut off; and the server half of the ad events
could never have found its tokens (ads are off, so nothing was lost). Measured on a built copy, a Worker that has just started, a database 600 ms away, the middle of five:

| Page | before | now |
|---|---|---|
| home | 1,956 ms | 730 ms |
| a section | 1,934 ms | 714 ms |
| offers | 1,952 ms | 726 ms |

The readers of the pages used to stand in one place for everybody. With a real `ctx` that would have let one visitor wait for another visitor's read, so each request now has its own
(`AsyncLocalStorage` in `src/server.ts`): 120 pages at once, a third of the visitors leaving: 0 broken. Repeat both with `EDGE_TOOLS=<folder with wrangler> SLOW_MS=600 node scripts/first-html.mjs`.

## 3. Numbers

- **Live check** ("Staging storefront QA (live)", once, five stores): 170 pages, 0 problems; the owner's page signed out at 1280 and 390 px, 0 problems.
- Unit tests 3,058 passed. Undo: 54 files back and forth, the database the same each time.
- One-change simulation: 24 changes, 18 places, five stores, 31,726 checks, 0 wrong (`ONE-CHANGE-2026-12-28.md`).
- Pictures counted: 2,395 of Taager (21 KB on average in a sample of 24, 10 KB the small file), 2,240 of our own, 928 videos that are not kept.

## 4. The new bookmark, and the first real run (about 9 to 11 January)

Once, on your laptop:
1. Open `tools/taager/sync.bookmarklet.txt` on GitHub and copy the whole line.
2. Chrome: show the bookmarks bar (Ctrl+Shift+B, on a Mac Cmd+Shift+B). Right-click **Taager sync** → **Edit**. Delete everything in the URL box, paste the line, **Save**. It must start with `javascript:`.

The day of the run (calm evening, laptop on power, about three hours for everything):
1. `/admin` → Settings → Taager sync → How often. Set Saudi Arabia and the UAE to **Only when needed**.
2. In each of the two: "Plan an opening, limits" → your planned opening or test window, no more than 12 hours ahead → **Save**. This opens nothing; it only makes the sync due, also during the pause.
3. In the same Chrome open taager.com, sign in, go to the products page.
4. Click the bookmark. The box must say **Yawmiyati Taager sync v15**. A second tab opens your owner page; sign in there if it asks, and leave it open.
5. The box lists what is due for each store and for how long, and starts after 10 seconds. The first run reads every product page, because these pages were last read long ago or never in this browser.
6. Leave both tabs open. If it asks to sign in to Taager again, do so in a third tab and press **Continue**. If you must stop: **Stop**; the next click offers to go on where it stopped.
7. When the box says it is finished, look at `/admin` → Settings → Taager sync. A file that looks wrong waits there for your yes.
8. Run it again at once: both stores must say "Nothing is due".
9. For Oman, Egypt and Iraq: click the bookmark, **Choose myself**, `full`, `om,eg,iq`.
10. Only then, when you want the nights to run again: `/admin` → **End the pause**.

If the owner page does not answer: press **Choose myself**, `full`, `sa,ae`. Anything strange: stop, and send Claude a picture of the box.

## 5. Open, by weight

1. **The bookmark has never met the real Taager in v15.** The first run above is the proof.
2. **How long a change takes live** was worked out from the waits in the code, not measured: two minutes for stock and sales, up to three and a half for a new price (SYNC-RHYTHM.md, section 6). Measure it in the first real sync.
3. The gain in section 2 was measured on a built copy. Live, the first `/sa` after the deploy took 3.3 s, later ones 0.3 to 0.7 s: three single looks from one place, not a measurement.
4. The automatic rhythm has only seen made-up orders, visits and ads. Look at its sentence once a week after the launch.
5. Visits are counted from a sample, and anybody can raise the number: at worst one reminder a day too many.
6. Sale days stand in the database until the end of 2027.
