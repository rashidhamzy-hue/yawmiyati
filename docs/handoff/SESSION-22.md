# Session 22 (25 Dec 2026)

Lane: product data only. The storefront's design and code belong to the Fable site session (`FABLE-SITE.md`); this session does not touch them.

Approvals (owner, 25 Dec 2026, question card): merge own PRs this session once `verify` and `database` pass, and run the Staging SQL runs that apply them.
A failing Workers Build on a doc-only or migration-only branch does not block. Still needs the owner's yes: ordering, spending, contacting Taager, launch
switches, deleting data that can't be recreated. Ordering, indexing and the daily task stay off. One store at a time, at most 4 helpers.

**Until 29 December: preparation only.** Egress budget 250 MB in total; no product builds, order-site reruns, live checks or bulk publishing.

## Egress

| When (UTC) | What | Estimate | Total |
|---|---|---|---|
| 25 Dec, start | Taager catalogue (5,735 orderable rows), listings and decisions of all five stores, read once into the working copy | 25 MB | 25 MB |

The working copy is outside the repository (it holds supplier costs) and is never committed.

## Log

1. **Rules of 25 December** recorded in `CLAUDE.md`, section 3.
