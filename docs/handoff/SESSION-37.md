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

## 2. Not done: the logo and the new pictures

`SouqHana-G.zip` (16 MB) is over the 10 MB limit of the Google Drive connection, so nothing in it was used. Its sharing was not changed. Until the files arrive:

- the logo is the written name; the browser and app icons are the earlier ones, without a name;
- the share picture is the earlier photograph; the cart, order form, order look-up and 404 pages have none;
- About, help, delivery and returns, the country page, Eid, the six information icons and the six order steps stand without their pictures. Every place is prepared and
  empty (`PICTURE-PLACES.md`: `page-*`, `info-*`, `status-*`, `home-hero-eid`), so nothing looks broken.

With the files: `scripts/place-picture.py` for the pictures; `logo` and `assets` in `brand.ts`; `BrandLogo.tsx`, `src/routes/__root.tsx`, `src/lib/error-page.ts`,
`OwnerShell.tsx`; the share picture in `src/lib/seo/share-meta.ts`.

## 3. Proof

- `node scripts/live-name-check.mjs https://souqhana.com`: every page type, five stores, 360, 390 and 1280 px, the helper's window, sitemaps, feeds, robots.txt, llms.txt,
  manifest, share cards. First run after the move: 276 pages, **old name 0**, no broken picture, no sideways scroll.
- That run missed two things, both put right the same day: the accounts stood in the footer of the cart and of the empty order form (`StoreCommerceGuard.tsx`, test in
  `follow-links.test.tsx`), and the script itself photographed an empty footer and an empty "full" cart. It now counts the accounts on every page and fills the cart.
  Second run, with both fixed: 276 pages, old name 0, no broken picture, no sideways scroll, no account link in any cart or order form.
- Dry orders through souqhana.com at 15:35 UTC: accepted in all five stores; `orders` holds 0 rows. Nothing went to Taager.
- Lighthouse, mobile, this morning's version against this one: sa 97 → 98, ae 98 → 98, eg 98 → 98, iq 98 → 99, section page 99 → 99. Oman is not in that comparison.
- In-app walk on this build (TikTok, Snapchat, Instagram; plain and blocked storage): 504 checks, 0 problems.
- Unit tests 2,894; helper's exam 328 of 330, 0 unsafe; support talks 315, 0 untrue, 0 unsafe; rename proof and domain proof in CI.
- Pull request 981 was merged with one red check, by mistake: `order-speed (--speed)`, one Egyptian order of nine took 1.9 s on the test machine (the others about 0.4 s). It changed
  no order code; the same check on `main` afterwards: green, with all 15 others.
- `ssr-loader-fetch.test.ts` failed about once in fifty runs, by dice: one good read in fifty also writes a health note. The test now fixes the dice.
- After a move, two tools stood on the old domain and saw only redirects: `search-check.mjs` and "Lighthouse compare" now read the address from `brand-value.cjs`.
- Pictures of every page type: branch `qa-shots`, folder `souqhana-final`.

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

**Only the owner can**: put the zip's contents in Drive as two or three zips under 9 MB; sign in again at `https://souqhana.com/admin`; name and picture of the Telegram bot in BotFather;
before the launch, confirm souqhana.com at Google Search Console, Merchant Center, Meta, TikTok and Snapchat.

**Way back from the move**: `stage: "answers"` in `brand.ts`, merge, deploy the functions. Browsers remember a redirect for one hour.
