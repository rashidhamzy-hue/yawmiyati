# Session 16 (13 Dec 2026): the picture studio, and the fill toward each store's ceiling

Owner's goal (13 Dec): "I will not launch with this amount of products. I want a full store before going live."
Prompt: `claude/session-16-fill-prompt-2026-12-13.md`. Status words as in CLAUDE.md.

## 1. Where it stopped (read first)

- **PR #509 is green but NOT merged.** Auto mode refused the merge in this session; the owner was asked and had not
  answered. Everything below that needs the bucket, the workflow or the migration waits on that merge.
- **"Yawmiyati daily product wave" was NOT paused.** Auto mode refused that too (owner asked). It still fires 13:47 Beirut.
  The next session must not run a wave on a store the daily task is working on (one open build per store).
- Part 1 (studio) is fully judged. Part 2 (waves) has not started: the widened pick is in the PR.

## 2. The picture studio (PR #509, CI-PASSED, not yet live)

- `scripts/picture-studio.py`: the supplier's own photo, cut out locally (rembg 2.0.92, ISNet "general use", onnxruntime
  CPU, 2 threads), placed 1:1 on a pure white square at 80% fill; never enlarged (product at least 400 px in the source,
  so the square is at least 500 px). `sheet` (every photo, "all" and "main" variants, on white and on grey), `look`
  (original beside result at full size), `entry` (manifest numbers), `reproduce` (used by the workflow).
- Studio ids `studio-<uuid>.jpg`; files in our public Storage bucket `product-media` (`studio/<uuid>.jpg`,
  `studio/360/<uuid>.jpg`), served through the same `/media/p/` paths and R2 copy (`src/lib/store/product-media.ts`);
  server-side looks through `mediaUrl()` (`_shared/brain/media-url.ts`).
- Transport without photos in git: this workspace cannot reach Storage and cannot create releases, so the workflow
  **Studio pictures upload** re-makes each approved picture from the supplier photo with the pinned tools
  (`scripts/picture-studio-requirements.txt`), keeps it only when its side, box and 32 x 32 outline match the approved
  entry, uploads both sizes, reads them back, and writes `studio/<name>.result.jsonl` (checksums) on `brain-session`.
  The bucket is created by the script on first run (public, JPEG only, 5 MB; free on the current plan, about 60 MB).
- Migration `20261217100000_s16_picture_studio.sql`: `studio_pictures` (source photo, variant, process, checksums,
  approver) and `studio_restore(store, listing, picture, alt, gallery, section, bundle_counted, session)`, which refuses
  an unregistered picture, a file not in the bucket, another section, an uncounted bundle; proven by
  `docs/studio-restore-test.sql` (in CI). Brief for helpers: `docs/handoff/STUDIO-HELPER-BRIEF.md`.
- Also in the PR: `scripts/session-pick.sql` widened to every undecided product (section 5).

## 3. Studio results: all 373 hidden products judged

Every hidden product's photos (gallery + Taager's full list, up to 10) were cut out; helpers judged each sheet and the
best candidate at full size; then the session looked at **every** approved result itself, full size beside the
original, and dropped 4 more (umbrella colour unclear, tumbler without the straw the title names, foot massager behind a
box printed in another colour, baby gate with a printed hang tag). Reasons below are grouped from the helpers' words
(approximate buckets).

| Store | Tried | Recovered | Still hidden: too small, or the only large photos have people, hands or props | Cut-out damage / cut off | Text left | Set, colour or model |
|---|---|---|---|---|---|---|
| UAE | 31 | 4 | 25 | 1 | 1 | 0 |
| Oman | 35 | 6 | 27 | 2 | 0 | 0 |
| Iraq | 22 | 4 | 16 | 0 | 2 | 0 |
| Egypt | 31 | 5 | 22 | 2 | 1 | 1 |
| Saudi | 254 | 38 | 192 | 7 | 8 | 9 |

Approvals, verdicts and the report (text only) are on `brain-session` under `studio/`: `approved-*.json`,
`verdicts/*.json`, `studio-report.json`. Manifests: `studio/s16-1.json` (19: UAE, Oman, Iraq, Egypt) and
`studio/s16-2.json` (38 Saudi). The main reason products stay hidden is honest: the supplier's clean photos are small
(under 400 px of product), and its large photos are scenes with people, hands or food.

## 4. To finish part 1 (next session, after the merge)

1. Merge PR #509 (or confirm it was merged), wait for the Cloudflare build of main and "Deploy Yawmiyati Brain".
2. Staging SQL: migration `20261217100000_s16_picture_studio.sql`.
3. Dispatch "Studio pictures upload" with `manifest=studio/s16-1.json`, then `studio/s16-2.json`. Read the log: every
   line `uploaded and read back`. A picture the re-make could not match is reported `FAILED outline differs`: leave it.
4. Build the restore migration per store with `/home/claude/studio/mk_migration.py` (copies of the three helper
   scripts are on `brain-session` under `studio/tools/`): it reads the result file, the manifest and the approvals.
   One store at a time: UAE, Oman, Iraq, Egypt, Saudi; after each, `brain_daily_rerun(store)` and
   `store_picture_check` / `store_integrity_check` / `store_twin_candidates` must show 0. Watch duplicates: several
   recovered products may have a twin already shown (DENX juicer, DLC choppers, the six-head massager in UAE and Oman is
   fine: different stores).
5. Every-product live QA per store; then "Taager add all" for the stores whose recovered products are not on the
   connector site (the order-site check hides them otherwise).

## 5. Part 2: what the stores can still hold (read-only counts, 13 Dec)

`scripts/session-pick.sql` as widened in the PR (left out only for room, or by the women-only audience words of before
10 Dec, or never looked at; profit floor at Taager's minimum; no cached research above the band):

| Store | Taager orderable | Listed (shown, hidden, retired) | Undecided candidates for waves |
|---|---|---|---|
| UAE | 269 | 63 | 55 |
| Oman | 305 | 66 | 52 |
| Iraq | 777 | 55 | 118 |
| Egypt | 781 | 65 | 160 |
| Saudi | 3,216 | 705 | 1,748 |

The largest rule cost in the small stores is the profit floor at Taager's minimum: in UAE, 107 of 115 "left out for
room" products sit under US$3 at Taager's minimum. That belongs in the ceiling report as a rule decision for the owner.

## 6. Tools left in the workspace (recreate if missing)

- `/home/claude/studio/run_all.py <stores…>`: sheets for every hidden product (reads `integrity/<store>.json` from the
  workflow "Integrity export").
- `/home/claude/studio/mk_manifest.py <approved.json> <manifest out> x`: runs `picture-studio.py entry` per approval and
  gives each a new `studio-<uuid>.jpg` id (written back into the approved file).
- `/home/claude/studio/mk_migration.py <migration> <result.jsonl> <manifest> <approved…>`: the register + restore
  migration.

## 7. What the owner must do

- Say yes to merging PR #509 (auto mode blocks the merge in a session), or merge it himself.
- Say whether the daily product wave should pause while a fill session runs (auto mode blocks the switch).
