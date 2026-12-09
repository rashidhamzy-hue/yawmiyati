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
   for the store, not already on the store (`brain_listings`), women's sections (beauty, home, kitchen, organise,
   mother & kids, wellness, fashion), no licensed characters, no off-audience items (CCTV, camping, tools for men),
   one product per family (no colour or pack twins), lead photo shows the product itself. Best sellers first
   (Taager's own rank and featured lists). Up to 200 per build; 100 is a comfortable wave.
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
   may hold an array). Then dispatch "Brain session answers" with `files` = those paths (a push alone does not start it: the data branch carries no workflow). The workflow writes them; the build prices by the rules (profit floor, 15% band, under the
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

## Rules that do not change
- One open build per store. Bulk work one store at a time.
- Customer Arabic is the standard Arabic of `docs/ARABIC-STYLE.md` (the checker enforces it).
- Never invent a fact; the supplier's data and cited research are the only sources.
- The API stays paused until the owner says the credit is back; session mode never touches it.
