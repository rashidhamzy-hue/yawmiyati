# How to take a migration back

1. **Newest first.** Take back every later migration that touched the same functions before the one you want. Nine files refuse when a newer repair would be lost and say so ("undo ... first"); the order of all of them is the list `PAIRS` in `scripts/local-db/undo-test.sh`.
2. Back up first (workflow "Database backup"). Never between 03:15 and 04:05 UTC. Close the stores before an undo that touches orders or stock.
3. The workflow "Staging SQL" takes file names with underscores only. Copy the undo into a new file `supabase/migrations/<new time>_<name>_undo.sql`, merge it, apply it.
4. **Putting a migration in again** needs a new time **and** a new name as well. Under its old name the workflow answers "ALREADY APPLIED, nothing done" and is green, although the change is not there.
5. `recall-undo.sql` refuses while a recall is open, because the product would be on sale again at once.

6. The three of 1 January 2027 (`one-sender-undo.sql`, `quiet-opening-undo.sql`, `test-orders-whole-undo.sql`) go back in that order. Before `quiet-opening-undo.sql` decide every order that waits with the reason "first order" in `/admin`, or it is sent by itself.

7. The four of session M2 (`pages-of-session-m2`, `public-row-facts`, `smart-finished`, `two-comparisons`) go back in that order. `smart-finished-undo.sql` switches smart pricing off everywhere; prices that moved stay. `two-comparisons-undo.sql` drops the imported prices of similar stores: keep the owner's file.

8. Session M5: `first-alignment-brake-undo.sql` takes the brake away, so the first alignment may again raise a price all the way at once. Take it back only when every store's first alignment is over.
9. Session M5: `right-products-first-undo.sql` takes away the rank, the picture scores and the owner's two buttons; the brain's old score decides the order again. The scores are lost: copy `picture_scores` and `product_place_choices` first if they may be wanted. Run it before number 8.
10. Session M7: `master-exam-undo.sql` (the real exam and its rule; it switches the Master's paid model off), then `analytics-out-undo.sql` (Google Analytics' switch back, off; the corrected pictures of the sets' pieces stay), then `master-model-undo.sql` (the paid model, its limits and the exam result; what the Master's calls cost leaves the month's sum), then `master-day-undo.sql` ("Today" and the answers; the summary of 09:00 comes back by itself). Put the older code of `yawmiyati-telegram` and `yawmiyati-owner` back before either. Then `master-learns-undo.sql` comes before `master-core-undo.sql` and takes away what the Master learned and the research that was handed in (imported comparison prices stay). `master-core-undo.sql` takes the Master Agent away (its tasks, decisions and outcomes are lost; the existing logs stay). `customer-standing-undo.sql` goes back to the older rule for refused parcels and missed calls: decide every order that waits with one of those two reasons first. The three files that start an exam and `20270204120000_master_model_on.sql` change only settings, no shape: the model goes off with `update public.master_settings set model_on = false where one;` or the button in `/admin` → Settings → The Master; `master-exam-undo.sql` puts the earlier limits back.

Proof: `scripts/local-db/undo-test.sh` (CI): all of them back, newest first, and in again.
