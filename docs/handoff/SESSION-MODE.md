# Session mode: growing the stores on the owner's Max plan (9 Dec 2026)

Owner, 9 Dec: "fill yawmiyati with products and perfect things": Saudi to 1,000+ products, every other store with
every product that passes the rules, using his Claude Max plan instead of the paid API.

A **session build** is an ordinary build (`supabase/functions/_shared/brain/runner.ts`) whose two AI steps,
shop-price research and page writing (with the photo check), are answered by a Claude session instead of the API.
Same prompts, same parsers and checker, same pricing rules, offers, sets and publishing; nothing is billed.
Code: `_shared/brain/session.ts`; database: `20261211570000_brain_session_mode.sql`; transport:
branch `brain-session` + workflow "Brain session answers" (`scripts/session-answers.mjs`).

## One wave, step by step

1. **Pick the products** (the session's judgement; the build's own rules still run on them): from `taager_catalog`
   for the store, not already on the store (`brain_listings`), for everyone (10 Dec 2026): kitchen, home, cleaning,
   home appliances, organise, beauty and personal care for women and men, men's grooming, mother & kids, wellness,
   household hand tools, small car accessories; NO fashion (anything worn, carried as fashion or sold by size), no
   phones, tablets or drones, no power tools, car parts, CCTV or gaming, no licensed characters,
   one product per family (no colour or pack twins), lead photo shows the product itself. Best sellers first
   (Taager's own rank and featured lists). Up to 200 per build; 100 is a comfortable wave.
1b. **Market verdicts first (owner, 15 Dec 2026; standing rule).** Before any build is started, so before a single page
   is written, every candidate gets Duet's market verdict: append the candidates to `docs/handoff/market-check-queue.md`
   (Taager id, title, our delivered total at the price the build will use, what the session found), tell the owner, and
   wait for `docs/handoff/market-check-verdicts-<store>-<date>.md`. Then start the build with **only** the candidates that
   pass, including "no identical item found". Fails are recorded as left out ("dearer than market", with the link) in
   the ceiling report; candidates Duet could not check are held for the next round. Match verdicts to candidates by
   Taager id and name, never by row number. Duet's note per product goes into the publish's `price_up` note.
2. **Start the build**: push `control/<store>-<n>-start.json` to `brain-session`:
   `{"action":"start","store":"sa","product_ids":[...],"note":"Session wave 1"}`, or
   `{"action":"start","store":"sa","target":100}` to let the build's own ranking (Taager demand, margin room,
   stock, the word lists) pick; off-audience picks are then refused while answering (`{"refused":"…"}`).
   The scheduler (job 3, every minute) runs ingest, audit and prefilter; the research requests then wait.
3. **Answer the research**: read the waiting requests
   (`select batch_id, custom_id, params from brain_session_requests where answered_at is null and store_code='sa'`).
   `params.system` is the researcher's instructions, `params.messages[0].content` the product. Search the web
   (one or two searches, as the API did); answer with
   `{"content":[{"type":"web_search_tool_result","content":[{"type":"web_search_result","url":"...","title":"..."}]},{"type":"text","text":"<the JSON the instructions ask for>"}]}`.
   **Only URLs the session really saw in its search results go in the result block**: they are what makes a shop
   price "cited"; an uncited price cannot set our price. No shop found is a valid answer (empty listings).
4. Push the answers as `answers/<store>/<name>.json` (`{"batch_id","custom_id","answer"}`; a file
   may hold an array). Then dispatch "Brain session answers" with `files` = those paths (a push alone does not start it: the data branch carries no workflow). `scripts/session-send.sh <paths>` does the commit, push, dispatch and result in one step. The workflow writes them; the build prices by the rules (profit floor, 15% band, under the
   cheapest exact seller where it can) and asks for pages.
5. **Answer the pages** (`c_…` requests: the page writer's instructions + product data, answer = the page JSON as
   text) and the photo checks (`x_…`: the photos are in `params.messages[0].content` as image URLs; open them,
   answer the verdict JSON). A product that cannot be sold honestly: `{"refused":"why"}`.
6. The checker reads each page; a page that breaks a rule comes back once as an `f_…` request with the exact
   words to fix. When the build is `awaiting_review`, **publish**: `control/<store>-<n>-publish.json`
   `{"action":"publish","store":"sa","run_id":"...","product_ids":[...],"price_check":true}` (only pages with nothing
   to look at; `price_check` clears a no-shop-found price at most 15% over Taager's minimum, or `price_check_pct` up to 40 (used for ae/om/eg/iq, where the no-shop price runs higher); dearer ones stay for the owner).
7. **After publishing**: the owner runs "Taager add all" for that store (otherwise the nightly order-site check hides
   the new products); then the every-product live QA for the store, the price audit (0 flags) and the store check.

## Writing pages in parallel
The owner approved parallel helpers (9 Dec). Give each helper about 8 products and `docs/handoff/SESSION-HELPER-BRIEF.md`;
helpers write answer files and check them with `bun scripts/session-check.ts` (the build's own checker); the main session
alone commits, pushes and dispatches. Bulk waves answer research without a search (`control/<store>-<n>-skip.json`: `{"action":"skip_research","store":"sa","run_id":"…"}`): the build prices by its no-shop rule and
the publish uses `price_check`; the scheduled research checks real shop prices once the API is back.

## Starting in a fresh session (nothing from an earlier session is on disk)
1. Clone this repository to `/home/claude/yawmiyati`, then `bun install`. The helpers' checker needs it.
2. `chmod +x scripts/session-send.sh`. Its first run clones the data branch to `/home/claude/bs`.
3. Read where things stand: the project doc `claude/update-2026-12-09-fill-stores.md` (or a newer update), and
   `select store_code, status, stage from brain_runs where status not in ('done','failed') order by created_at desc`.
   Waves left `awaiting_review` are fine: they only hold pages for the owner's queue and do not block a new build.
4. Pick candidates with `scripts/session-pick.sql`: 2,065 Saudi products on 9 Dec. Read the names, drop the
   off-audience ones, and keep about 90 per wave. Write them to `/home/claude/bs/control/<store>-<n>-start.json`.
   `<n>` is the next free number: `ls /home/claude/bs/control`.
5. Then the steps above. Ten helpers of about 9 products each finish a wave of 90 in about 10 minutes. Background
   helpers may be refused; run them in the foreground, several in one message (they run at the same time).
   Saudi waves so far: about 85% of picks end up written, and about 90% of those publish.
   9 Dec night (waves 4–7): 157 published from 378 picks. What was lost: cached research that priced over the band
   (now filtered by the query), the 35% section cap (really the "other" bucket: products whose Taager category maps
   to no section; fixed 10 Dec, PR #451, chosen-product builds keep every priced pick), no whole-product photo (45 held), and
   honest refusals (31, mostly photos that contradict the data). Helpers can read their own share of a run with
   `row_number() over (order by batch_id, custom_id) % N` instead of copying ids. A 502 from session-send means
   the workflow could not reach the database: dispatch "Brain session answers" again with the same files
   (already-written answers are skipped).

## Rules that do not change
- One open build per store. Bulk work one store at a time.
- Customer Arabic is the standard Arabic of `docs/ARABIC-STYLE.md` (the checker enforces it).
- Never invent a fact; the supplier's data and cited research are the only sources.
- The API stays paused until the owner says the credit is back; session mode never touches it.

## Rewriting live pages in a session (10 Dec 2026)
For a change that touches many live pages (first use: the move from the feminine address to the general address).
One store at a time.
1. Dispatch the workflow **Brain session export** for the store. It writes `export/<store>/pages.json` on the
   `brain-session` branch: every page that is not retired, with the content it was published from.
2. `git -C /home/claude/bs pull`, then `python3 scripts/session-voice.py <store> /home/claude/bs/export/<store>/pages.json
   /home/claude/bs/revise/<store>/voice-1.json --table`. The table lists every word the rules changed: read it.
3. `bun scripts/session-voice-check.ts /home/claude/bs/revise/<store>/voice-1.json` lists the pages that still hold a
   feminine form, dialect or a spelling fault. Give those to helpers (about 10 pages each) to finish by hand in the
   revise file: they change words only, never a number or a fact, and re-run the check until it prints 0.
4. `scripts/session-send.sh revise/<store>/voice-1.json`. Each page is saved through `brain_revise_page_core`
   (`brain_session_revise`), or refused on its own with the reason; `"reviewed": true` records the session's read as a
   shopper review, so the store check does not list the page as changed since its review.
5. Export again and run `bun scripts/session-voice-check.ts --count`: 0 pages with findings. Then the every-product
   live QA for the store.

## Cleaning the owner's approval queue (11 Dec 2026, session 11)
Owner: "What needs you" shows only what he must decide. Read the queue with SQL (`brain_runs` with status
`awaiting_review`, their `brain_product_analysis` rows with `stage='selected'` and no `owner_decision`; also
`brain_daily_proposals`, `brain_reprice_proposals`, `store_offers`, `store_daily_offers` with status `proposed`), then:
- **Take out what can never publish**: `control/<store>-q<n>-reject.json`
  `{"action":"reject","store":"sa","items":[{"run_id":"…","product_id":1,"variation_id":0,"reason":"…"}],"reason":"…"}`.
  Fashion, the never-sold list, pages that errored or were refused, no whole-product photo, Taager's minimum above the
  market. A build left with nothing waiting is closed.
- **Pages written before 10 Dec are in the feminine address**: export them to a pages.json-shaped file (one object per
  item, `listing_id` = `<run>:<product>:<variation>`), run `scripts/session-voice.py` and `scripts/session-voice-check.ts`
  exactly as for live pages, then send each as `{"action":"reword","store":"sa","run_id":"…","product_id":1,"variation_id":0,"content":{…}}`
  (only the shopper's text is replaced; price, pictures and decision stay).
- **Publish** what passes with the usual `publish` + `price_check` (API builds of 6 Dec are accepted too).
- What is left is a real decision for the owner: say what each one is.

## Duplicates are held at publish (session 13, 11 Dec 2026)

`publish` first runs `brain_run_twin_hold`: a pick whose page looks like a product already on the store, or like a
better-ranked pick of the same build (same first picture; or one section, three or more shared title words that are half
of the shorter title, and Taager minimums within 15%), is held with `decision.possible_duplicate_of` and is not
published. The answer counts them (`held_as_possible_duplicates`). Look at each held pick beside the product it names
(`scripts/picture-sheets.sh`). The same moulded product under another SKU, brand print or colour, or a supplier bundle
whose main picture is the single product's, is a duplicate: reject it. If they are different products, publish again
with `"not_duplicates": [product ids]`.

After the wave, `select * from public.store_twin_candidates('<store>')` must return no rows: retire one of each pair
(`brain_retire_listing`, by migration) or record the verdict in `store_duplicate_reviews` (store, the two listing ids
with the smaller first, reason). The nightly run reports open pairs in the brief (step `duplicates`).

## Main pictures after a wave (session 13, 11 Dec 2026)

**Every product goes through the four picture steps by itself (owner, 29 Dec 2026, `docs/DESIGN-SYSTEM.md`).** Helpers set `main` true only for a photo that meets the standard and
`honest` true for one that truthfully shows the product although it does not. A product with neither is not finished: `python3 scripts/prep/picture-ladder.py run <dossier.json> <dir>`
tries every photo, Taager's video and a cleaning, and makes a sheet for each. Look at each sheet at full size. "Left out for its picture" needs what all four steps gave
(`picture_steps`, checked by `prep.ts check`). A build that judges photos itself names such products in `summary.photo_screen.to_clean`. A step 4 product is published by the
same action, not featured, and is shown only after a session approved its first picture (`extras.main_picture_ok`), like every other.

Helpers set `main`
true only for photos that meet the main-picture standard (`docs/DESIGN-SYSTEM.md`). After the wave, `select public.store_picture_check('<store>')` lists the new products as
unapproved. Run `python3 scripts/picture-check.py check <first picture ids…>` on them (rule of 15 Dec 2026: it fails added
text, a collage and a cut-off product and notes photos to upscale; a failed picture is not passed as it is), make contact
sheets of their first pictures (`scripts/picture-sheets.sh`), look at each one, and write one
migration in the shape of `20261214120000_s13_main_pictures_small_stores.sql`: `pass` records the approval, `swap`
puts a passing gallery photo first, `hide` hides the product only when no photo is honest (else step 4).
A product hidden for its picture comes back with `brain_restore_pictures(store, items)`. The check must then
show 0 unapproved. Products listed under `hidden_with_new_photo` get the same look.

## Picture studio (session 16, 13 Dec 2026)

A product whose supplier photos all fail the main-picture standard is not dropped before the studio has tried, and after that it is sold with its best honest photo (step 4).
1. Sheets: `python3 scripts/picture-studio.py sheet <dir> <photo ids…>` per product (OMP_NUM_THREADS=2, about 1.5 s a
   photo; photos are cached outside the repository). For a wave: the picks whose `content.pictures.main_ok` is false
   (held at publish), and every product hidden with `paused.kind = "main_picture"`.
2. Review: helpers with `docs/handoff/STUDIO-HELPER-BRIEF.md` (about 10 products each), verdicts to JSON. The session
   then looks at every approved result itself at full size beside the original (`look`), and drops any doubt.
3. Manifest (numbers only, never a photo in git): `picture-studio.py entry <dir> <photo> <variant>` for each approval,
   with a new id `studio-<uuid>.jpg`, as a JSON array in `studio/<name>.json` on the branch `brain-session`.
4. Dispatch the workflow **Studio pictures upload** with `manifest=studio/<name>.json`: it re-makes each picture from
   the supplier photo with the pinned tools (`scripts/picture-studio-requirements.txt`), keeps it only if it matches the
   approved outline, uploads both sizes to the bucket `product-media`, reads them back, and writes
   `studio/<name>.result.jsonl` (checksums) next to the manifest.
5. A migration in the shape of `20261217110000_s16_studio_small_stores.sql`: register the pictures in
   `studio_pictures`, then `studio_restore(store, listing, picture, alt, gallery, section, bundle_counted, session)` for
   each. For a new pick that has not published yet, publish the page first (it is held as hidden by its picture),
   then restore it. Then the nightly rerun: `store_picture_check` and `store_integrity_check` must show 0.

## Products under the floor at Taager's minimum (owner, 13 Dec 2026)

Owner: keep the floor (US$5 Saudi, US$3 elsewhere), but do not leave a product out only because it earns less than the
floor at Taager's minimum price. Price it higher, up to Taager's maximum, until it reaches the floor, then do the market
check; publish it only if no identical item is cheaper with high confidence; record every product left out, with the
reason, in the ceiling report.

- `scripts/session-pick.sql` no longer drops these products. It leaves out only a product whose Taager maximum
  (`financials.pricingRange.max` or `maxPrice`; absent or 0 = Taager sets none) cannot earn the floor.
- The build already prices them at the lowest price that earns the floor (`decidePrice`), marked for review because no
  shop was found. `price_check` clears them only up to 40% over Taager's minimum.
- For the others, the session does the market check (web search for the identical item in that country, delivered
  totals on both sides, as the daily task's check 5), then publishes with
  `"price_up": [{"product_id": 1, "market": "searched Amazon.ae, Noon: no identical item"}, …]` beside `price_check`.
  The database clears a listed pick only when the price earns the floor, is at or over Taager's minimum, is not above
  Taager's maximum, has a margin under 70%, does not block sales and is not held as a duplicate; the note is kept on the
  decision as `market_check`. A pick whose identical item is cheaper with high confidence is rejected with the link.

## Market check for every pick (owner, 14 Dec 2026)

- **Since 15 Dec the market verdict comes before the pages** (step 1b above): no page is written for an unchecked
  candidate, and the check below is the confirmation at publish, not the first look.

- Every new pick in **sa, ae and eg** is checked on **Noon** (and **Jumia** in Egypt; Amazon in that country as well)
  before it is published, whatever its price. Oman and Iraq: web search as before.
- **Souq Waffar does not count** (another Taager seller), nor any Taager, dropship or Facebook-page seller.
- Pass: our delivered total <= 1.15 x (cheapest identical item + its delivery; 28 SAR in Saudi Arabia, else the store's
  delivery fee when the shop's is unknown).
- **"Sourced Globally" (owner, 15 Dec 2026):** a Noon listing marked "Sourced Globally" ships from abroad. When the only
  cheaper identical Noon listing is one of those, compare with the cheapest identical listing that ships from inside the
  country instead (and write both in the note). A fail is priced down to pass when the floor allows; otherwise it is
  rejected or retired with `market_price: dearer than market` and the link.
- Write the result in the publish's `price_up` note for every pick ("searched Noon, Jumia: …").
- If the session cannot read Noon, it does not publish those picks: it writes them to
  `docs/handoff/market-check-queue.md` (a session cannot write project docs) and tells the owner (Duet checks them).

## Colour twins (session 16, 14 Dec 2026)

Products that differ only by colour are one card (colour choice) or one is retired. Since migration
`20261218100000_s16_colour_twins.sql` the duplicate check (`store_twin_candidates`, the publish hold
`brain_run_twin_hold`) reads titles without colour words (`is_colour_word`, also «فاتح/غامق») and also meets two products
of one section from the same Taager supplier line (first ten SKU characters) whose titles share two of their first three
words. The picture side is a session step: after every wave (and in the daily task's duplicate check) run
`python3 scripts/colour-twins.py scan <listings.json> <out.json>` with `[{listing_id, section, photo, title}]` (photo = the
Taager photo id of the main picture; for a studio picture its `studio_pictures.source_photo`). It compares silhouettes and
colour-blind edge structure of the cut-out product, and the whole photo's blurred edge structure; look at every pair it
lists, then retire one or record "different" in `store_duplicate_reviews`.

## After each Taager sync (weekly routine until launch, owner, 23 Dec 2026)

1. `taager_sync_batches`: all five stores imported, `is_full`, no errors.
2. Order-site check: `select public.brain_daily_rerun_all(now() + interval '2 minutes');` in a migration (one store every 4 minutes; not 03:15-04:05 UTC).
   Rows still on `paused.kind = 'order_site'` afterwards did not arrive on the connector site: give their ids to the owner again.
3. New products per store: `taager_catalog` where `first_seen_at` is after the previous sync, orderable, primary variant, not in `brain_listings`.
   Read every name; write down why each one left out is left out (never-sold list, profit 0, duplicate, multipack, floor over 40%).
4. One store at a time: start file with the picks, `skip_research`, photos first, then pages, `publish` / `publish_for_studio` with `price_check_pct` 40,
   look-alikes compared picture by picture, picture migration, checks (pictures, integrity, twins, price audit), sample QA of at most 30 pages per store.
5. Give the owner the "add all" blocks and the ceiling table.
