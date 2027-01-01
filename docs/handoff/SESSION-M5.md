# Session M5: the right products first (1 January 2027)

**The database is free.** How it works: `docs/handoff/PRODUCT-ORDER.md`. The brake: `docs/handoff/SMART-PRICING.md`, section 9.

## What changed

| Item | State |
|---|---|
| 1. Brake on the first price alignment: no price rises more than the owner's first limit, none above the cheapest similar store plus the owner's margin, also where a store does not follow similar stores down | Migration `20270202090000` applied 1 Jan 2027, both limits loaded (`price_rules`); DATABASE-TESTED; it works for the first time in the first good night after the pause |
| 2. Picture score 1 to 5 | All 1,951 main pictures (1,689 on sale, 262 hidden for stock) looked at on contact sheets and saved; VERIFIED in the real database (checksum) |
| 3. One rank per store, 4. first-screen grade | Migration `20270202100000` applied, weights loaded (`rank_rules`), all five stores ranked by hand once (1.5 s Iraq, 6 s Saudi Arabia); every night after the prices from the end of the pause |
| 5. Arranged first screen, 6. one order everywhere | Live with the storefront; the public catalogue carries `lead` |
| 7. `/admin` → Products: place, score, reason, "Show first", "Never first" | Deployed (owner function); CHECKED with made-up data at 390 and 1280 px, not pressed on the real store |
| 8. Reports without visits whose address begins with `127.` | Deployed; the next report shows it |

## Pictures per score (on sale, 1 January)

| Store | 5 | 4 | 3 | 2 | 1 | good enough for a first screen |
|---|---|---|---|---|---|---|
| Saudi Arabia | 137 | 467 | 382 | 37 | 3 | 447 of 1,026 |
| UAE | 13 | 52 | 24 | 4 | 0 | 50 of 93 |
| Oman | 4 | 57 | 27 | 2 | 0 | 52 of 90 |
| Egypt | 34 | 117 | 101 | 5 | 2 | 123 of 259 |
| Iraq | 30 | 116 | 66 | 7 | 2 | 136 of 221 |

## The first 12 per store ("all products", today)

- **Saudi Arabia**: fireplace lantern; sleeping bag; double air mattress; SADOER vitamin C serum (offer); child's high chair; RAF 2.5 L electric pot; bamboo bread box; arbutin face cream (offer); children's drawing table with projector; eight-wheel robot car; metal vacuum cleaner; Splash hair powder (offer).
- **UAE**: Mielle rosemary conditioner; small cordless straightening brush; QUARXERY body peeling gel (offer); round camping lamp; electric lunch box; portable juicer; travel filming kit; black charcoal mask (offer); ab wheel with display; cordless vegetable cutter; money box with a code; EELHOE mint mouth freshener (offer).
- **Oman**: smart door handle; folding camping chair; binoculars; silicone back scrubber (offer); resistance bands; DENX wet and dry vacuum cleaner; folding shelf on wheels; SADOER collagen hand cream (offer); DENX multi-use electric pot; steam cleaner; KRYPTON electric cutter; folding travel iron.
- **Egypt**: hot air brush; children's play tent; START Bluetooth speaker; red gift box with a rose (offer); four thermal food boxes; portable 750 ml blender; wireless projector; gift box with a rose and a drawer (offer); fabric chest of drawers; five-shelf kitchen stand; children's mattress cover; folding trip stove (offer).
- **Iraq**: torch with power bank; children's tricycle; Sonifer salad maker; The Pink Stuff paste (offer); knee massager; robot dog; small Bluetooth printer; SWS tap water filter (offer); children's go-kart; sofa seat covers; cordless bed vacuum; light grey sofa cover.

Oman and Iraq have only two products with an offer label that are good enough for a first screen; the rule asks for three "where the store has them".

## Tested

- 3,016 unit tests; the arrangement in every list of all five stores (`store-order-lists.test.ts`); the season words in the page and in the database are the same (`season-words.test.ts`). Search tests unchanged.
- SQL: `right-products-first`, `smart-finished`, `access-closed`; 60 undo files back and forth (4,540 things compared).
- Simulations: one change everywhere 31,726 checks; prices 200,000 baskets, with and without `--align`; baskets 200,000; stock 54; first night 188 (it now also checks that the order was made); end of the pause 51; order speed 909; helper's exam 328 of 330, 0 unsafe (the floor).
- Lists: at most 2 ms more work for a list of 1,026 products; the home page is made faster than before (8 ms, was 12).
- Pictures of the first screens at 390 and 1280 px and contact sheets of every list, two rounds.
- Live check after the deploy: 170 pages in five stores, 0 with problems.
- Main picture, middle of five runs: every page type of Saudi Arabia, the UAE, Egypt and Oman under 2.5 s, except Oman's search page at 2.55 s in the first run; measured again alone: 2.12 s, with the same weight (370 KB, before this session 369). Iraq is not part of that workflow.

Two faults found on the way and repaired: the practice database of the one-change simulation could not read "greater than" filters; a test of the customer record failed by chance (three digits looked for in random text).

## State of the stores (`store_state_report()`, 1 January 2027, 18:34 UTC)

On sale: Saudi Arabia 1,026, UAE 93, Oman 90, Egypt 259, Iraq 221. Ordering off, catalogue pause on, no problems, no held files, database 272 MB of 500. Saudi Arabia's last night is red on `nightly store_check` (from before the pause).

## Open, by weight

1. **The first good night after the pause** aligns the prices with the brake: read `price_alignment` the next morning. Products whose price must climb further do so at the nightly limit; a few stay hidden under the profit limits until then.
2. **After each Taager sync a session scores the new pictures** (`select * from pictures_to_score('sa')`, contact sheets, never one at a time). Until then a new picture counts as 3 and greets no visitor; the nightly notes name the number.
3. **The owner's word** in `/admin` → Products: "Show first" (at most 12 a store), "Never first", and a picture score of the owner's own.
4. Our own results start to count at 30 delivered orders of a store.
5. UAE, Oman and Iraq have few products with an offer: more Taager offers there would fill the offers place on the first screen.
