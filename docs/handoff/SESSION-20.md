# Session 20 (22 Dec 2026)

Approvals (owner, 22 Dec 2026): merge own PRs once `verify` and `database` pass (and `responsive` when the storefront changed), and
run the Staging SQL runs that apply them. A failing Workers Build on a doc-only or migration-only branch does not block. Still
needs the owner's yes: ordering, spending, contacting Taager, launch switches, deleting data that can't be recreated. Ordering,
indexing and the daily task stay off. No every-product live check until the upgrade to Pro (planned about 26 Dec): at most 30 pages per store.

## Log

1. **Database measured, 17:00 UTC**: 496 MB (free plan: read-only at 500). `brain_product_analysis` 229 MB: 190,600 of its 198,000 rows are
   products a build left out, one row per Taager product per build. `supplier_offers` 75 MB: about 35 MB empty space and 17 MB a second
   copy of `taager_catalog`. `brain_session_requests` 48 MB: 31 MB prompts of finished builds.
2. **Owner's yes to three deletions (22 Dec)**, none of which can be recreated exactly: the repeated "left out" rows (about 175,000; the
   newest row of every different verdict stays, and so does every row researched, priced, written, decided or paid for), the prompts of
   finished session builds (answers stay), the scheduler's log older than 7 days.
   `20261222310000` prompts, log and the nightly job `yawmiyati-housekeeping` (04:41 UTC); `20261222320000` supplier_offers;
   `20261222330000` repeated verdicts. Test: `housekeeping`.
3. **Egress, what the code shows**: a Saudi build read the whole catalogue four times (about 73 MB of JSON before compression). The
   audit step no longer reads the raw copy and, in a build for chosen products, reads only those: about 33 MB less per Saudi build.
   The repository is public: no archive with Taager's costs may be put in it.

## 4. Diet applied (17:20–17:35 UTC, 22 Dec)

[PR 699](https://github.com/rashidhamzy-hue/yawmiyati/pull/699) merged (`verify`, `database` passed; edge functions deployed). Measured in the live database after each migration:

| Step | Database |
|---|---|
| Before | 497 MB |
| Page-writing prompts, scheduler log over 7 days, nightly housekeeping job | 456 MB |
| Second copy of Taager's raw data in `supplier_offers` (it stays in `taager_catalog`) | 404 MB |
| Repeated "left out" verdicts | **221 MB** |

All 7,486 page requests and all 7,036 supplier offers are still there; no build was open. `store_twin_candidates` answers 0 for ae, om, eg, iq
(Saudi Arabia not run). Not yet seen: a night's run on the smaller tables (first one 23 Dec, 03:20 UTC).

## 5. Ads readiness

- **Already there**: Pixel + Conversions API with one shared event id (waiting for the Pixel ID and token), order statuses read
  every night from the five order sites, hreflang and canonicals, sitemaps.
- **Fixed**: an ad's visitor who accepted the consent prompt after landing was never counted as a product view (the page's
  events now wait in memory and are sent once when they accept; refusing drops them); the click id is built from the ad's address when the Pixel has
  not written its cookie yet; "checkout started" carries products, value and pieces; Omani amounts keep three decimals;
  a refusal by Meta is logged (status only) instead of being reported as sent.
- **New**: `/admin` → "Orders by product" (`brain_order_report`): orders, confirmed, shipped, delivered, returned, refused, cancelled or no answer, profit
  per delivered order in USD. It names any Taager status we do not recognise. The status names are unproven until the first real order.
- **Product pages**: every live page has an FAQ. 39 of 1,722 had no "what's in the box": they now name the product itself.
  78 have no "how to use" (most in Saudi Arabia, 59).
- **Live checks**: "Staging storefront QA (live)" has a `sample` input (1 to 15 products per store, at 320 px and 1280 px, so 30 pages at most).

[PR 700](https://github.com/rashidhamzy-hue/yawmiyati/pull/700) merged 17:36 UTC (`verify`, `database`, `responsive` passed); migration `20261222340000` applied with Staging SQL;
main's checks and Cloudflare deploy passed; the five stores, a product page and `/admin` answer 200. Its "Workers Builds" check failed before the merge: Cloudflare's preview step
asks for a `previews` block in the Wrangler configuration, on every pull request branch, while main's own build passes.

## 6. Memory settings: left as they are

Postgres's memory settings can only be changed through Supabase's management API with a restart, and the Pro upgrade replaces the machine within days.
The pressure came from the large tables and the builds that read them, which steps 1 to 4 cut. Look again after the first night on Pro.

## 7. Ad candidates and the UAE test order

- Twenty candidates with four reserves: `market-check-ads-2026-12-22.md` (Duet's list). Profit figures went to the owner in chat only: this repository is public.
- `G1-RUN-SHEET-UAE.md` brought up to date: today's basket (2 mint sprays AED 89, 1 repair tape AED 59, delivery AED 19: about AED 167, US$45), the owner's
  clicks in order, and the switch-off migration merged in advance so that switching off never waits for checks. Ordering is still off in every store.
- **Open question for the owner**: some live products are priced more than 40% over Taager's minimum (ae 4, eg 13, iq 5, om 0, sa 28; two of the UAE ones have
  a Duet pass). Nearly all were published before the rule of 20/21 Dec. Nothing was changed; none is an ad candidate.

## 8. Iraq, one pass over everything Taager offers there that is not shown

Every undecided product that earns something at Taager's minimum was read by name (314), 31 were looked at in photos, 14 went into build `0b715e27`,
10 published, and one more in build `4ec1d025`: **11 in all**, priced 1.06 to 1.32 times Taager's minimum:

| Taager id | Product | Price |
|---|---|---|
| 9177 | Furniture mover set: 4 wheeled pads and a lifting bar | IQD 14,500 (US$11) |
| 14728 | Cordless jet blower | IQD 32,500 (US$25) |
| 16026 | Children's electric go-kart | IQD 98,500 (US$75) |
| 17916 | Dash cam, 4 cameras, Wi-Fi | IQD 61,500 (US$47) |
| 20664 | Dash cam, 4 lenses, Full HD | IQD 48,500 (US$37) |
| 19425 | Cordless tyre inflator with a gauge | IQD 32,000 (US$24) |
| 19478 | Solar wall light shaped like a camera (the page says it does not record) | IQD 28,500 (US$22) |
| 19599 | Structural silicone sealant 9900 | IQD 29,500 (US$23) |
| 19859 | Retro call handset, USB-C | IQD 25,000 (US$19) |
| 20654 | Hose spray nozzle with connectors | IQD 22,000 (US$17) |
| 11958 | Multi-tool pen with screwdrivers and phone stand | IQD 23,000 (US$18) |

**What stays out, by reason** (counts from the last build's verdicts plus this pass):

| Reason | Products |
|---|---|
| Taager's profit is 0 at its minimum price (fill-week rule 4) | 108 |
| Read by name and left out: mostly multipacks of products Iraq already sells (one card per product), then medical claims, phones, consoles, CCTV, car parts, look-alikes | 283 |
| Looked at in photos and left out (below) | 15 |
| Built, then refused (below) | 5 |
| Counterfeit or look-alike brands | about 30 |
| Medicine or slimming claims | 12 |
| Phones, drones, a smartwatch | 14 |
| Fashion | 9 |
| Vehicle parts | 7 |
| Weapons, hunting, tobacco | 6 |
| Licensed characters | 2 |
| Impossible supplier data | 3 |
| Near duplicates of a pick | 3 |
| Out of stock at Taager | 8 |
| Rejected by earlier sessions on their merits (`docs/archive/SESSION-17.md`, `SESSION-18.md`) | about 100 |
| Published, then retired / hidden for its picture / hidden for its page | 19 / 8 / 2 |

- **Refused after the build**: 11654 paint sprayer (photos show two different guns), 14130 car LED display (photos contradict the size and show parts the
  data does not list), 19193 dash cam (no contents list, no word on a power cable), 22002 large blower (every whole photo shows two batteries, one arrives), 12998 set of two mats (the only photo of
  both cuts one off and says "only with us").
- **Left out after a second look at the photos**: photos that show another machine, brand or origin than the data says (10198, 12546, 20545, 23197, 19287);
  data that the photos contradict (15398 robot mop: two mop pads, no suction or laser; 8937 welder: no digital display; 10383 mirrors: adhesive pads, not a
  suction cup); a known brand's product or tool look (19294 H2O X5 steam mop, 11470 pruning shears, 10900 blower, 20946 drill attachment); 19194 dash cam (rear
  camera "optional"); 13920 two digital tasbih (the only photo of both carries an offer badge); 12052 insect traps (Iraq sells the same one).

Pictures pinned by migrations `20261222350000` ([PR 701](https://github.com/rashidhamzy-hue/yawmiyati/pull/701)) and `20261222360000`. The nightly loop hides a product that is not on the
order site yet (`paused.kind = "order_site"`): the new ones appear once the owner has run "Taager add all" for Iraq.

## 9. Live check, 12 products per store (320 px and 1280 px)

- sa, ae, om, eg: 100 checks, 3 with one fault: at 320 px the quantity box ran 23 to 27 px off the screen, prices included, on products with long prices.
  Fixed in `BuyBox.tsx` (the "best value" chip sits beside the piece count; the row may shrink) and measured on those three live pages: every option at 16 to 304 px.
- The sitemaps list every product they should: 1104, 75, 88 and 111.
- [PR 702](https://github.com/rashidhamzy-hue/yawmiyati/pull/702) merged and applied: the last two Iraq pictures.

Re-check of the products fixed on 22 Dec, on the live site: 75 checks, 0 problems.

## 10. 23 December: the owner's new plan, fill the stores until 15 January

The owner's decisions (also in `CLAUDE.md`, "Until launch"): no launch before 15 January. The Meta Pixel, the Conversions API, order-status tracking and
the ad candidates wait for the week before launch; `market-check-ads-2026-12-22.md` stays as it is. The products more than 40% over Taager's minimum stay on
sale; Duet checks them in early January. Until then: fill the stores under the current rules, Egypt first, then Saudi Arabia.

### Last night's nightly run on the smaller database: fine
All five stores finished, housekeeping took 5.9 s, and duplicates, pictures and integrity were 0 everywhere. The price audit had one real flag:
Saudi 14184 (MOOG MAX headphones), whose Taager maximum had dropped. It went from SAR 159 to SAR 157
([PR 704](https://github.com/rashidhamzy-hue/yawmiyati/pull/704)). The other 37 Saudi flags are old shop readings, not wrong prices.

### The ceiling: every Taager product that can be ordered, by reason (`scripts/ceiling-report.sql`, 23 Dec 05:03 UTC, before today's builds)

| | sa | ae | om | eg | iq |
|---|---|---|---|---|---|
| Orderable at Taager | 3,227 | 278 | 321 | 904 | 786 |
| On sale | 1,131 | 78 | 98 | 128 | 258 |
| Hidden: picture | 49 | 12 | 9 | 11 | 8 |
| Hidden: dearer than the market | 3 | 0 | 0 | 2 | 0 |
| Hidden: not on the order site yet | 0 | 0 | 1 | 0 | 6 |
| Hidden: page or supplier data | 2 | 0 | 2 | 3 | 2 |
| Published before, then retired | 192 | 29 | 8 | 23 | 19 |
| Taager profit 0 | 10 | 8 | 22 | 1 | 135 |
| Never-sold list | 270 | 42 | 47 | 97 | 72 |
| No honest data, or page refused | 30 | 15 | 16 | 91 | 33 |
| No passing picture | 58 | 12 | 1 | 48 | 16 |
| Dearer than the market | 2 | 6 | 1 | 24 | 3 |
| Duplicate of a product on sale | 17 | 1 | 1 | 1 | 2 |
| Rejected for another reason | 94 | 3 | 22 | 19 | 21 |
| Floor not reached within 40% of Taager's minimum | 4 | 0 | 0 | 93 | 0 |
| Chosen for a build, never published | 172 | 17 | 6 | 123 | 23 |
| No recorded decision: multipack or bundle | 478 | 8 | 50 | 106 | 113 |
| No recorded decision: single product | 715 | 47 | 37 | 134 | 75 |

"On sale" counts Taager products behind the pages; one page can hold several. The last two rows are not a reserve: the UAE's, Oman's and Iraq's names were
all read in sessions 16 and 20 and left out (medical claims, tobacco aids, CCTV, tablets, multipacks); in Saudi Arabia 286 of them have no usable photo
(session 19) and most of the rest are multipacks, never-sold or duplicates.

### Egypt, full pass
Every undecided Egypt product was read. 318 were left out before a build:

| Reason | Products |
|---|---|
| The profit floor needs a price more than 40% over Taager's minimum | 111 |
| No photo that can lead | 49 |
| Fashion | 22 |
| Multipacks and bundles of products already decided | 18 |
| Brand look-alikes and licensed characters | about 17 |
| Data and photos disagree | 15 |
| Medicine or medical claims | about 15 |
| Same product already on sale | 14 |
| Dearer than the market | 12 |
| The picture lacks a piece of the set | 11 |
| Other never-sold groups, season items, pricing rules | the rest |

134 went into build `1ee537fb`: 62 fell out on known shop prices, Taager's maximum or as the same product; 71 were looked at in photos; 27 of those were refused.
**40 were published**, one was a duplicate of 21163 (17347 pliers), and three wait for Duet because the floor needs 41 to 44% over the minimum:
3720 (clothes and shoe rack), 18485 (table runner with two cushion covers), 19699 (hand coffee grinder), each EGP 549.

- Refused, picture: 10516 (tripod not in the data), 15096 (three bases shown, one arrives), 17452, 11092, 12236, 19367, 21848, 22388, 10730, 22294, 10758, 19529, 5615.
- Refused, data and photos disagree: 7398, 12459, 20063, 21571, 19700, 20569, 9427; 23167 (Anker print, nothing proves it is genuine).
- Refused, never sold: 11609, 16756, 21157, 16817, 12994, 14469.

Pictures: migration `20261223060000` ([PR 705](https://github.com/rashidhamzy-hue/yawmiyati/pull/705)).
It pinned 31; for the other nine the photo filter had dropped the approved photo (Taager's photo with text), so `20261223070000` puts it back.

Second build `31bf1e4f`: 15 products worth a second look; 7 fell out on known shop prices, 8 were looked at. **3 published**: 3983 (folding cutlery, 6 in 1),
10856 (spinning gear blocks), 22293 (heater with a wearable blanket). 10601 (solar light with a power bank) needs 51% over the minimum and waits for Duet.
Refused: 10479 (the only photo cuts the lid), 14348 (the title says olive, the photo leads with black and white), 16478 (two versions in the photos), 17176
(Taager gives a two-word name and nothing else).

**Egypt pass, closed.** Both picture migrations (`20261223060000`, `20261223070000`) are applied: 43 new products, all with a looked-at main
picture; `store_picture_check`, `store_integrity_check` and `store_twin_candidates` read 0 for Egypt. For Duet in January: 3720, 18485, 19699, 10601.

### Saudi Arabia, first pass (run `05866723`)

134 undecided products of the best-selling sections went in, 78 came out of the price research and were looked at by four helpers, every main
picture then by the session: **35 pass, 43 refused**. Refused by the session after the helpers had passed them: 14106 (same product as 21778),
5416 (same as 19329), 5006 (MicroTouch name, nothing proves the maker), 19001 (the perfume's label is blank in every photo), 11837 (five brush heads
arrive, the photos show one).

19 more came back with a page from an earlier build that had never been published (the picture rule of early December was stricter). Seven pass today's
rule: 15543, 15789, 19911, 20000, 20706, 21434, 22627. **Six fail only because every Taager photo carries a warranty badge or line**: 15797, 19412, 22711,
22714, 22720, 22743 (23135 too, which also shows one of its two pieces). 18946 is dearer than Noon even at 1.30x; 21309, 22216 and 22947 are packs no
usable photo shows whole; 6854 has no photo at all.

Published 40, pinned by `20261223080000_s20_sa_pictures.sql`; all wait only for the order site. Held as look-alikes and compared picture by picture: 17
were different products and went out. Left out: 11051 (DENX tower fan, the same fan as Ruay 20370) and 15789 (Kemei clipper: the cheapest shop is
under Taager's minimum, for Duet). Checks after it: pictures 0 unapproved, integrity 0, twins none; the price audit has 0 price flags (its 37 lines are
market evidence older than two weeks, known since session 19). Database 246 MB.

### Saudi Arabia, second pass: tools and car (run `3c7be132`)

89 products went in, 75 needed a page and were looked at by four helpers, then by the session: **34 pass, 41 refused**. Refused by the session after a
helper had passed them: 12294 (the wrench runs off the photo), 17145 (photo and data give two sizes), 16060 (four lenses promised, the fourth camera is
missing from the listed contents). Most refusals are data that contradict the photos, warranty badges on every photo, and copies of tool brands.

Published: all 34 (six held as look-alikes were compared picture by picture and are different products; the verdicts are in
`store_duplicate_reviews`). 20641 (an older page) stays out: its only photo has a warranty badge and a logo that looks like LG's. After the store
check: 0 unapproved pictures, integrity 0, no twins, price audit 1,104 products with the same 37 `stale_evidence` flags and no price fault. All 34 wait
for the order site: Saudi Arabia shows 1,104 and has **73 waiting for "add all"**.

### UAE and Oman, the last undecided picks

- **UAE** (run `e3acee77`): of 10, one is published (21077, a Type-C charge cut-off adapter). Nine were not selected because shops sell the same or a
  similar product for less (the build's rule: more than 15% above the typical shop price before that shop's delivery). With delivery added, 6461, 7477,
  13593 and 13655 are inside the owner's 30% and 22830 is at the limit: **for Duet in January**. 21904 would have to go under Taager's minimum.
- **Oman** (run `ba75fca4`): of 5, none. 18991 (Quran fridge magnet) is refused: four different devices on the photos, surah and reciter random. 16041,
  21454 and 21784 are dearer than shops. 11970 is blocked only by Souq Waffar, which is not a market check: **for Duet in January**.
- **Iraq** (run `705b89ce`): of 3, one is published (18089, a petrol earth auger; Taager writes its fuel ratio the wrong way round, so the page leaves it
  out). 15692 is dearer than a shop. 18569 is blocked only by Souq Waffar: **for Duet in January**.

### Picks of 6 December that were never built

17 in the UAE, 6 in Oman and 18 in Iraq had been picked and then lost. Their photos were looked at today. Worth building: UAE 6407 6461 7477 13593
13655 21077 21904 22830 22832 22841; Oman 11970 16041 18991 21454 21784; Iraq 15692 18089 18569. The rest are packs with a gift no photo shows,
the same shelf or spray the store already sells, or look-alikes.

## 11. End of 23 December

| | sa | ae | om | eg | iq |
|---|---|---|---|---|---|
| Shown | 1,104 | 76 | 88 | 111 | 218 |
| Waiting for "add all" | 73 | 1 | 1 | 38 | 1 |

Every store: 0 unapproved pictures, 0 unapproved set pictures, integrity 0, no twins. Price audits: 0 flags in ae, om, eg and iq; the 37 Saudi flags are
all `stale_evidence`. Database 259 MB of 500 MB. Egress was not measured today: the session cannot read it, the owner sees it under Supabase, Usage.

"Taager add all" blocks (these replace the ones given earlier today; Oman's 21289 waits for its SKU at Taager):

```
ym:eg:194,584,3891,3983,6677,8713,9436,9723,10462,10515,10603,10856,11236,11750,12744,13166,15211,15358,15705,15707,15909,16027,16685,17187,17223,17552,17754,17959,18278,18401,19681,19847,21601,22180,22723,22724,23070,23118
ym:sa:4526,4927,6684,8448,9190,9320,9591,9915,10493,10888,12292,12704,12748,12818,13078,13216,13233,13430,13491,13493,13648,13684,14017,14172,14211,14239,14477,15311,15543,16162,17120,17625,18110,18287,18305,18890,19173,19612,19771,19911,20000,20385,20430,20581,20706,20834,20877,21044,21061,21083
ym:sa:21284,21434,21660,21677,21833,21896,22006,22103,22115,22183,22240,22324,22342,22610,22627,23067,23085,23208,23210,23237,23256,23257,23261
ym:ae:21077
ym:iq:18089
```

For Duet in January, besides the 50 already listed: Egypt 3720 18485 19699 10601; Saudi Arabia 15789; UAE 6461 7477 13593 13655 22830; Oman 11970;
Iraq 18569. The build does not select a product when shops look more than 15% cheaper before their own delivery, and it still counts Souq Waffar
as a shop, so it is stricter than the owner's 30% rule for these.

Live sample after everything (run 51263605366, 12 product pages per store): 125 checks, 0 with problems; the sitemaps list every product (the UAE lists 75,
because 22761 is the white colour of 22826 and sits on its page).

Next session: the owner runs the blocks above; then check that the `order_site` rows are on sale. Every undecided name in the five stores has now been
read, so new products come only from a fresh "Taager sync", from Duet's January verdicts, or from a change of rule (the warranty badge alone holds back
15797 19412 22711 22714 22720 22743 in Saudi Arabia).

## 12. 23 December, second part: the market rule, the held products and the last wave

The owner ran all five "add all" blocks and a Taager sync, then ordered: rerun the order-site check, fix the builder's market rule, rebuild what it had
held, keep the six warranty-badge products out, a final ceiling table, and the weekly routine until launch.

- **Order-site check** rerun in every store.
- **Market rule** ([PR 712](https://github.com/rashidhamzy-hue/yawmiyati/pull/712)): the build blocks a product only when our price + delivery is more than
  1.30x the cheapest identical item + its delivery; Souq Waffar is no longer read as a shop. It replaces the 29 November setting.
- **Weekly routine until launch**: written in `CLAUDE.md` and `SESSION-MODE.md` ("After each Taager sync").
- **Pictures and look-alikes of the last wave** ([PR 714](https://github.com/rashidhamzy-hue/yawmiyati/pull/714), Staging SQL run 51295894310): 76 products' pictures (sa 38, ae 9, om 3, eg 11, iq 15)
  and 22 look-alike pairs judged.

### The products the old rule had held

| Store | On the store again | Still out, and why |
|---|---|---|
| ae | 7477, 22830 | 6461, 13655: the data does not support an honest page. 13593: never sold |
| om | 11970 | |
| iq | 18569 | |
| eg | | 3720 (44%), 18485 (41%), 19699 (41%), 10601 (51%): the price must be more than 40% over Taager's minimum, so Duet's pass is needed first |
| sa | 15789 | |

Also waiting for Duet for the same reason (more than 40% over the minimum): eg 302 619 2550 2787 2850 3009 3595 4538 7409 7501 7695 8098 8776 9004 10020
10511 10519 12065 12309 13361 13643 14029 14920 15535 17589 18484 18517 19923; sa 12439 12440 12756.

Still dearer than 1.30x: ae 8786 10039 11858 12305 12396 21904 22832; iq 21129; sa 7724 12997 14108 14911 15119 15168 15275 15446 16105 17746 18107 18392 20001
20218 20498 20686 20887 21090 21438 21632 22107 22709; eg 2536 2734 2912 3071 3533 3580 3651 3865 8966 9136 9693 9793 10477 11683 11928 11949 14903 16687 16815
17841 18516 19177.

### Findings for the next session

- `publish` and `publish_for_studio` leave out silently: the other picture kind, prices more than 40% over the minimum, and photos whose extension is in
  capitals (`.PNG`, `.JPG`). Compare the published count with the expected one.
- A build skips a product that already has a listing, even a retired one. Early December's retirements ("Taager no longer lists it", "off-audience") had
  become out of date for some products; un-retire, `brain_revise_page_core` with a new page, then the pictures, in one migration, brings them back.
- **`paused is null` is not "shown".** Count with `brain_listing_state(store)` (`hidden_reason is null`). Every shown count in sections 10 and 11 used
  `paused is null`, so it included products hidden for stock, or no longer listed by Taager.
- **`orderable` stays true after Taager drops a product.** Only `seen_in_full_batch` = the latest full sync's id says that Taager lists it now. On
  23 December that is sa 3,167, ae 262, om 281, eg 928 and iq 601, not 3,217, 273, 320, 1,028 and 790. `session-pick.sql` and `ceiling-report.sql`
  now filter on it. This is why Taager showed 946 products in Egypt where the first report said 1,028.
- `brain_revise_page_core` answers "updated 0" with no error for a retired listing. Clear the retirement in the same transaction first, and check the answer.
- **The Saudi nightly loop outgrew its 150 seconds** (cut off at 10:03 UTC; 132 s and 144 s before). Three checks now run side by side and the health record
  keeps each step's real time ([PR 717](https://github.com/rashidhamzy-hue/yawmiyati/pull/717)). Proven live at 10:36: 116 s. Next to shorten, if it grows
  again: `standing_offers` (32 s), `store_check` (27 s), `daily_offers` (19 s). Its picture look checks about 650 of 1,176 pictures in its 20 seconds.
- **A price under the profit floor is now raised by the rules**, within 40% of the minimum; it used to wait "for review". Raised: eg 18219, iq 19454 20672, sa 18163.
- `brain_revise_page_core` drops `extras.bundle_picture_ok` of a set: write it again after the call.

### Final state, 23 December 10:57 UTC (replaces the tables of sections 10 and 11)

| | sa | ae | om | eg | iq |
|---|---|---|---|---|---|
| **Orderable at Taager (latest sync)** | 3,167 | 262 | 281 | 928 | 601 |
| **Shown to shoppers now** | 1,176 | 82 | 89 | 154 | 213 |
| **Published, waiting for "add all"** | 84 | 14 | 3 | 63 | 14 |
| Colour of a shown product, on its page | 6 | 0 | 1 | 0 | 1 |
| Needs more than 40% over the minimum to earn the floor (Duet) | 7 | 0 | 0 | 114 | 0 |
| Tier-price guard | 16 | 1 | 9 | 58 | 0 |
| Margin over 50% at the minimum itself | 1 | 0 | 0 | 22 | 0 |
| Dearer than 1.30x the market | 162 | 27 | 1 | 83 | 8 |
| No passing picture (hidden ones included) | 299 | 25 | 18 | 127 | 23 |
| No honest data (hidden ones included) | 280 | 26 | 21 | 65 | 56 |
| Never-sold list | 641 | 63 | 67 | 173 | 93 |
| Duplicate of another product | 353 | 10 | 17 | 44 | 27 |
| Multipack of a decided product | 103 | 1 | 35 | 19 | 60 |
| Profit 0 at Taager | 10 | 7 | 18 | 1 | 103 |
| Taken off earlier | 28 | 6 | 2 | 5 | 3 |
| Not decided | 1 | 0 | 0 | 0 | 0 |

Hidden for now though published: out of stock sa 31, ae 4, om 1; no longer listed by Taager sa 11, ae 4, om 14, eg 21, iq 61 (they come back by themselves).
Reasons kept per product: `ceiling/` on the `brain-session` branch.

What a change of rule could open, at most (each still needs its picture and page): the tier-price guard eg 33, sa 13, om 5, ae 1; margin over 50% at the
minimum itself eg 22, sa 1; a Duet pass for prices over 40% eg 114, sa 7.

Returned products: on sale ae 16887, om 21330, sa 17163 17316; hidden until Taager lists them again eg 19590, iq 15582 18369, om 22713. Retired: sa 14621 (the same
lamp as 22398). Twelve Saudi products taken off between 29 November and 3 December stay off: 13169 14257 16249 17373 17578 18286 18570 21107 21359 21860 22217 22507.

Checks: price audit 0 price faults (Saudi's 40 flags are `stale_evidence`), 0 unapproved pictures, integrity 0, no twins. Live sample (run 51309005925):
125 checks, 0 with problems. Database 319 MB of 500.

"Taager add all" (these replace every earlier block):

```
ym:eg:7997,9070,9165,9685,9991,11049,11243,11608,11610,11951,12001,12670,12866,12935,13165,13411,13479,13605,14003,14009,14056,14090,14135,14141,14142,14231,14661,14906,15101,15696,15962,16032,16054,16232,16276,16653,17192,17304,17347,17495,17567,17569,17726,17840,17851,18483,18574,18577,18628,19078
ym:eg:19663,20055,20066,20471,20710,20714,20844,20845,20869,20961,21160,21476,22974
ym:sa:4176,4703,4710,4923,7059,7693,9857,10170,11911,12506,12576,12912,13003,13284,13352,13420,13528,13558,13559,13675,14047,14858,15154,15273,15608,15627,15638,15789,15817,15855,15977,16250,16717,17369,17461,17564,17848,18397,18565,18813,18845,18922,18946,19030,19031,19400,19586,19779,19830,20175
ym:sa:20219,20300,20389,20493,20598,20858,21082,21403,21404,21432,21547,21617,21643,21649,21673,21922,21938,21952,21953,22024,22187,22243,22339,22361,22397,22432,22520,22739,23164,23172,23173,23181,23272,23275
ym:ae:6407,7477,8328,8442,10920,12215,12361,14258,15243,18157,21590,22764,22830,22845
ym:iq:10145,10713,10806,11470,12424,13859,14216,14409,14556,15469,17618,18799,22378,23149
ym:om:11581,11970,15738
```

## 23 Dec, evening: order-site rerun, Duet's lists, quantity-price products

- **Rerun of the order-site check** in all five stores after the owner ran the seven blocks (migration `20261223230000`, applied 18:31 UTC).
- **Duet's lists**: `market-check-eg-2026-12-23.md`: 114 Egypt products that need a raised price (99 to check; 15 stay out by the standing rules), 22 Egypt
  high-margin products, the 50 already on sale (plus Iraq 19069, over 40% since the last sync).
- **Quantity-price products** (owner: single pieces only, no quantity offers on those pages): the build no longer refuses a dearer quantity price when
  single pieces stay safe; the page, the standing deals and the daily deals then carry no quantity offer. The eight products on sale with such a tier
  (ae 21770; om 19016 21687 22170; sa 14502 15015 17175 18904) keep the deals they have: those were priced on the dearer cost.
- Looked at by name and photo, 54 in all. Left out: eg 13978 15620 (hidden-type and surveillance cameras), 18631 (photos show different mats), 19240 (flies like a
  drone), 19661 (medical mouthguard), 20750 (film look-alike swords), 13212 (the same brush as 13497, already on sale); om 22315 (no honest photo of the pair); sa 13267 (treatment claim on the bottle),
  14199 (the pink version of 14203), 15541 (photo shows another product), 19467 (warranty badge on every photo), 21863 (socks).
- **Guard** `store_singles_only` (migration `20261223240000`, applied 19:09 UTC): for many of the Egypt products Taager's quantity prices are no longer dearer, so
  the rule alone would have given them quantity offers again. The owner's 41 products are listed there: no quantity offer on the page, no standing or daily deal.
- **The 41 looked-at products**: 23 published, all without a quantity offer (eg 1346 9934 10756 11385 12093 13438 14006 18541 18748 19488 19692 20159 21121; sa 12877 14203 15919 17839
  21933 21982; om 20922 21481 22231; ae 22337).
  Refused, 14: eg 9748 (colour differs), 9941 (no photo of the whole gift box), 10793 (brand not proven, no whole pair), 11055 (added logo, collages), 12438 (another
  brand's name on the device), 12606 (shelf and hook counts contradict), 14962 (another maker's pen, colour differs), 15540 (electric or stovetop unclear), 18792 (no power source
  or box contents), 18898 (data electric, photos hand-cranked); sa 19611 (scent and bottle contradict), 19810 (two different fans); om 16728 (car and phone
  brands on every photo), 21460 (only before/after collages).
  Priced out by the market rule, 4: eg 1429 11221; sa 14114 15275 (the shops are cheaper than Taager's minimum allows).
- Pictures approved and 11 look-alike pairs recorded as different: migration `20261223250000`, which also starts the rerun in all five stores.
- Order-site check after the seven blocks: 7 products not found on their order site: eg 14090 17567 17851, om 21289, sa 16250 23173 23181.
- **Checks after the rerun** (19:41 UTC): shown sa 1,255, ae 96, om 92, eg 214, iq 227; no quantity offer on any single-pieces product; integrity 0. Migration
  `20261223260000`: 54 Saudi look-alike pairs compared (53 different; 22131 is the same jar as 21953 and is retired), the picture of the Saudi serum set 19030
  approved again, and Iraq 23149 (brush, "two pieces") hidden: Taager's texts say both one and two pieces and no photo shows two.
- **After the last rerun** (20:06 UTC): shown sa 1,254, ae 96, om 92, eg 214, iq 226; no look-alikes, 0 unapproved pictures, integrity 0; the price audit has 0 price
  faults (its 99 lines are all `stale_evidence`); database 329 MB. No live sample was run (egress 4.09 of 5 GB).
- **Saudi's nightly store check timed out** at 30 s twice today (1,254 products). Its same-name step is rewritten (4.4 s to 0.3 s, same answer in all five
  stores): migration `20261223270000`, with a Saudi rerun as proof.
- **The whole Saudi loop ran past the function's 150 s** twice today (19:20 and 20:11, no health record). The standing-offers step sent all ~2,500 unchanged live
  deals back in nine batches, and each batch re-checks every offer of the store (about 40 s). Only new or changed deals are sent now (`changedOffers` in `daily.ts`).
- The offer rules (`brain_offers_apply_rules`) checked every offer three times a night; the second and third pass now run only when something waits or changed
  (migration `20261223290000`). **Proof run in Saudi, 20:50 UTC: 100 s in all (137 s before), store check 15 s and passing.** Watch Saudi's total as the
  store grows: the function stops at 150 s.
- The owner's second Taager sync of 23 Dec did not reach the database (newest catalogue 07:05 UTC).

"Taager add all" (new products and the 7 leftovers; they replace every earlier block):

```
ym:eg:1346,9934,10756,11385,12093,13438,14006,14090,17567,17851,18541,18748,19488,19692,20159,21121
ym:sa:12877,14203,15919,16250,17839,21933,21982,23173,23181
ym:om:20922,21289,21481,22231
ym:ae:22337
```
