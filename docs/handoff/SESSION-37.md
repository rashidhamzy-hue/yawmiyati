# Session 37 (31 December 2026): the store is سوق هنا, SouqHana, on souqhana.com

Read `CLAUDE.md` first. Session H (e-mail) follows this one. Ordering, ads, posts, paid AI and indexing are still off; no price, offer, stock or Taager work was done.

## 1. What changed

| Point | What | State |
|---|---|---|
| Name | سوق هنا / SouqHana, slogan «هنا… السعر أحلى», «كل يوم عرض جديد» where offers are shown; the old name is in `former` (`_shared/brand.ts`) | VERIFIED LIVE |
| Product texts | Every stored text with the old name was rewritten (migration `20270126090000`, applied; undo `undo/new-name-in-texts-undo.sql`). Eight feminine «اطلبي…» endings found in the same texts were put right | applied |
| Hana | The helper and the woman in the pictures are one: هنا. Name tag, chat header, greeting in each dialect, «اسأل هنا» everywhere, «اختيارات هنا»; the About page says she is an AI program | VERIFIED LIVE |
| Domain | souqhana.com is the address of everything; an old page answers one 301 to the same page, a cart comes along; both www hosts go to it. `docs/handoff/DOMAIN-MOVE.md` | VERIFIED LIVE |
| Contact | hi@souqhana.com on contact, help, privacy, About and in the footer, beside the message form | VERIFIED LIVE |
| Accounts | Four round buttons under «تابع هنا»: footer, thank-you page, About, country page, and `sameAs`. Never in the header, the cart or the order form | VERIFIED LIVE |
| Privacy | The section on what the helper remembers after a yes | VERIFIED LIVE |
| Customer messages | The three prepared ones carry the new name; still switched off | CI-PASSED |

`/api/*` and `/i/*` go on answering on the old address on purpose: a page still open there goes on working.

## 2. The logo and the pictures

The owner's small zip arrived the same evening; everything in it is placed as drawn, nothing redrawn.

| What | Where |
|---|---|
| Logo beside its name | header and footer, 404 outside the stores, owner's pages; one size larger than the written name was. The symbol alone under 360 px, stacked on the country page |
| Browser and app icons, manifest | `favicon.svg`, `favicon.ico`, 180, 192 and 512 px |
| Share picture | `/share.jpg`: home pages, country page, information pages, and now also cart, order form, order look-up and 404, which had none. Sections and products keep their own |
| Page pictures | About, help, payment and delivery, country page (above the five stores; the old living-room photograph is gone) |
| Information icons, order steps | heads and links of the information pages; the order's status; the road on the thank-you page |
| Eid | the home hero in both Eids, seen by forcing the day; off with the Ramadan look (owner's switch) |

The error page the server writes when the shop cannot answer keeps the written name on purpose: it may ask nothing of another address (test in `owner-decisions-2026-12-25.test.ts`).

**Decoration touched text** in three places, all put right and tested (`brand-logo.test.tsx`): the stars and confetti under today's awning (the two the owner saw); at 640 to 1100 px
the stall in the home picture ran behind the headline, every day; the Eid balloons would have done the same. Also found: the order steps on the thank-you page vanished as soon as the
order's status answered, and on a busy phone the status flashed before the thank-you; the country page was 3 px too wide at 320 px.

## 3. Proof

- `node scripts/live-name-check.mjs https://souqhana.com`: every page type, five stores, 360, 390 and 1280 px, the helper's window, sitemaps, feeds, robots.txt, llms.txt,
  manifest, share cards. First run after the move: 276 pages, **old name 0**, no broken picture, no sideways scroll.
- That run missed two things, both put right the same day: the accounts stood in the footer of the cart and of the empty order form (`StoreCommerceGuard.tsx`, test in
  `follow-links.test.tsx`), and the script itself photographed an empty footer and an empty "full" cart. It now counts the accounts on every page and fills the cart.
  Second run, with both fixed: 276 pages, old name 0, no broken picture, no sideways scroll, no account link in any cart or order form.
- Dry orders through souqhana.com at 15:35 UTC: accepted in all five stores; `orders` holds 0 rows. Nothing went to Taager.
- Lighthouse, mobile, this morning's version against this one: sa 97 → 98, ae 98 → 98, eg 98 → 98, iq 98 → 99, section page 99 → 99. Oman is not in that comparison.
- In-app walk on this build (TikTok, Snapchat, Instagram; plain and blocked storage): 504 checks, 0 problems.
- **After the logo and the pictures** ([pull request 983](https://github.com/rashidhamzy-hue/yawmiyati/pull/983), 16 of 16 checks green): live check 279 of 279 openings in five
  stores at 360, 390 and 1280 px, old name 0, other problems 0; a filled cart needed a second opening 7 times because the script left too early (tested apart: 12 of 12 kept).
  Today's awning ends above the words at all three widths in Saudi Arabia; the other four stores have no offers shelf while the catalogue is paused, the rule is the same for all.
  Lighthouse, mobile, before → after: sa 98 → 98, ae 98 → 98, eg 99 → 99, iq 99 → 99, section page 99 → 99. In-app walk 1,008 checks, 0 problems. Unit tests 2,898.
- Before the pictures: unit tests 2,894; helper's exam 328 of 330, 0 unsafe; support talks 315, 0 untrue, 0 unsafe; rename proof and domain proof in CI.
- Pull request 981 was merged with one red check, by mistake: `order-speed (--speed)`, one Egyptian order of nine took 1.9 s on the test machine (the others about 0.4 s). It changed
  no order code; the same check on `main` afterwards: green, with all 15 others.
- `ssr-loader-fetch.test.ts` failed about once in fifty runs, by dice: one good read in fifty also writes a health note. The test now fixes the dice.
- After a move, two tools stood on the old domain and saw only redirects: `search-check.mjs` and "Lighthouse compare" now read the address from `brand-value.cjs`.
- Pictures of every page type, with the logo: branch `qa-shots`, folder `souqhana-final` (288).

## 4. What still says the old name, and why

No customer sees these: function, table and workflow names; the repository; keys in the browser (`yawmiyati.cart.v1.*`: a new key would empty carts), page classes and events;
the five order sites `ops-<cc>.yawmiyati.shop` (`connectorDomain`) with their plugin file; the Taager bookmarklets; the Cloudflare worker's own address; `former` and `move` in `brand.ts`;
dated documents.

## 5. The stores today

`store_state_report()`, 31 Dec 2026, 15:37 UTC. Ordering off everywhere, 0 waiting orders, 0 held files, database 267 MB (53%), catalogue paused since 10:09 UTC.

| | sa | ae | om | eg | iq |
|---|---|---|---|---|---|
| On sale | 1,032 | 93 | 90 | 259 | 221 |
| Hidden | 546 | 48 | 38 | 80 | 94 |
| Last night | red: `nightly store_check` | green | green | green | green |

Each store has one open problem, `site_updates`: the order sites were updated, and the message closes at the next check.

## 6. Open

- The paid helper has no list of allowed addresses (`YAWMIYATI_ASSISTANT_ALLOWED_ORIGINS` is not set), so it answers 403 to everyone. It is off; set the list when it is switched on.
- Old and new address both live in `YAWMIYATI_ALLOWED_ORIGINS` (workflow "Allowed origins"). Take the old one out some weeks after the launch, not before.
- UptimeRobot watches souqhana.com (both monitors, renamed). Sentry had no address to change.

**Only the owner can**: sign in again at `https://souqhana.com/admin`; name and picture of the Telegram bot in BotFather;
before the launch, confirm souqhana.com at Google Search Console, Merchant Center, Meta, TikTok and Snapchat.

**Way back from the move**: `stage: "answers"` in `brand.ts`, merge, deploy the functions. Browsers remember a redirect for one hour.
