# Session 17 (16 Dec 2026): pictures re-judged under the owner's rule of 15 Dec, store by store

Owner's prompt (16 Dec): re-judge every product hidden for its picture under the rule of 15 Dec (PR #564); show again
only what has a market verdict on file (Duet's files in `docs/handoff`, or the Saudi audits); the rest goes to Duet's
queue. Budget: about 25% of the weekly plan, at most 3 helpers, one store at a time, small waves, this file updated
after every wave. Merges of the session's own PRs and their Staging SQL runs are approved for this session.

## Where it stands (updated after every wave)

### Saudi, step 1: waves s16-1 to s16-3 (PR in progress)
- **Found at the start:** the owner's "Taager add all" for Saudi let 36 products come back from the order-site hide on
  16 Dec 03:xx UTC. `brain_listing_unpause_guard` hid them again as `main_picture` ("came back ... no session has
  approved"): their first picture had never been recorded as approved. Together with the 32 still waiting for the studio,
  that made 68 hidden Saudi products from the s16 waves.
- 2 of the 68 have no market verdict on file (they came from an older run): **22936** (DSP steam cleaner 1200 W) and
  **12739** (Kemei KM-MAX5090 clipper). Not touched; they go to Duet's queue.
- **66 judged** (every Taager photo of each, 363 photos): `picture-check.py` (rule of 15 Dec), then 3 helpers on contact
  sheets, then the session looked at every approved main picture at 760 px (the photos are 600 x 600, so that is full
  size) with its gallery beside it. 41 approved by the helpers; the session dropped 6 that leave out part of what the title
  sells or show items that are not included (21630, 18843, 21064, 11111, 21778, 16062).
  **35 shown again, 31 still hidden** (reason written on each row). Migration `20261218119800_s17_sa_pictures_waves.sql`.
- **Duet's 10 Saudi queue items** (section 1 of `market-check-sa-candidates-2026-12-15.md`): 6 pass and stay as they are.
  4 fail even at the lowest allowed door total, so they are retired as dearer than market: 21715 clip fan, 21453 soap box,
  21567 drying rack and 19811 DENX iron (low confidence). Three of them were on sale. Migration
  `20261218119700_s17_sa_queue_fails.sql`.

### Next
- Merge, Staging SQL 119700 then 119800, then the checks for Saudi: price audit, twins, unapproved pictures,
  integrity and amounts.
- Saudi step 2: the other ~208 hidden for their picture. Most were hidden on 11-13 Dec, before the Duet audits, so most
  have no market verdict on file. They go to Duet's queue unless matched to the audits.

## Workspace (recreate if missing)
Scratch folder `/tmp/claude-0/s/930219720553/scratchpad/s17`: `step1.json` (items), `checks1.jsonl`, `sheet.py`
(contact sheets), `look.py` (final look), `mk_restore.py <store> <items> <final> <out.sql> <header>` (migration
writer), `JUDGE-BRIEF.md` (helper brief). Integrity export on `brain-session` (`integrity/<store>.json`) gives every
listing with Taager's photo list.
