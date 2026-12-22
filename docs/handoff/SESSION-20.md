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
