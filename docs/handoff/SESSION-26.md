# Session 26 (30 December 2026): the pictures are applied

Read `CLAUDE.md` and `SESSION-25.md` first. The owner gave the yes to apply "Pictures for good" (`PICTURES-FOR-GOOD.md`).

## 1. Before anything

- The quick sync was fully handled in all five stores (06:08 to 06:47 UTC, no error). Backup: run 52597372768, 29 December 19:32 UTC. Database 259 MB at the end.

## 2. What was applied (30 December, 07:05 to 08:00 UTC)

| Step | State |
|---|---|
| Pull requests 877, 878, 880 on main | merged, all checks green |
| 47 pictures, both sizes | stored, counted in the database |
| `20270108100000_picture_steps` | applied; closed to visitors |
| `20270108110000_pictures_for_good` | applied; 37 of 37 came back, none refused |
| `20270108121000` to `125000`: the night's work once more, one store at a time | applied |
| `20270108130000_figures_of_the_returned_pages` | applied: where the figures of ten pages come from |
| `20270108140000_five_returned_with_old_market_prices` | applied: five of the 37 hidden again |

The prepared products of Part G have their pictures (`use-picture-steps.py write`, 50 products changed). **Part G was not started.**

## 3. The stores, before and after

| | On sale before | On sale after | Refresh before | Refresh after |
|---|---|---|---|---|
| Saudi Arabia | 1,040 | 1,061 | 7.0 s | 7.3 to 8.9 s |
| UAE | 89 | 93 | 1.5 s | 1.3 s |
| Oman | 89 | 90 | 1.3 s | 0.8 to 1.2 s |
| Egypt | 264 | 264 | 2.4 s | 2.6 to 3.1 s |
| Iraq | 217 | 221 | 7.8 s (right after the sync) | 1.7 to 1.8 s |

- Price and title of every product that was on sale before: unchanged (compared by fingerprint).
- Unapproved pictures 0, look-alikes 0, duplicates 0, galleries and sections 0, broken pictures 0, in all five.
- Price flags of products on sale: sa 58, ae 12, om 1, eg 22, iq 2: exactly the known old market evidence.
- Live, on yawmiyati.shop: 17 product pages and the five home pages. All answer 200 and stay out of search engines; the 15 on sale show price and picture, the two hidden ones say "not available" without a price.

**On sale again (30, plus two shown as the two-piece choice on another product's page: iq 22585, sa 22416):**
ae 6460, 12477, 13596, 19901; om 16580; iq 10497, 14011, 14730, 23149;
sa 13200, 14562, 15047, 16966, 17105, 19722, 20229, 21064, 21508, 21535, 21550, 21796, 21857, 22065, 22545, 22646, 22715, 22901, 22929, 23082, 23120.

**Offers that changed, all by the night's rules:**
- Old quantity prices that are not Taager's went off: om 16580, eg 18838, sa 14562, 15047, 21717. The first four were visible for 9 to 25 minutes after their product came back. Ordering is off, so nobody could buy at them.
- New from Taager's list: quantity prices of sa 22715, two Saudi pairs in place of two others. One new pair holds sa 13170, which is hidden again: the store does not show it (59 pairs instead of 60), and the next night replaces it.

## 4. What did not come back, and why

| Products | Why | What brings them back |
|---|---|---|
| eg 18838, sa 13170, 15590, 16375, 18473 | They came back, and the price audit named them: the shop price on file is 23 to 30 days old. The owner wants no new flag, so they are hidden (`market_price`) | A fresh market price, then `paused` to null in a migration |
| om 20349, sa 15012, 17227, 17313, 19410, 21189 | Taager does not take orders for them now | Taager's stock, then `brain_restore_pictures` |
| eg 16814, 22273, iq 22029, sa 18186 | Not in the newest sync | The same |
| ae 5844, eg 16302, iq 22931, sa 19409 | More than 40% over Taager's minimum and not marked `not_featured` | Nothing: the owner decided on 30 December that they stay hidden |

The owner named no picture as unwanted.

## 5. Open

1. Decided (owner, 30 December 2026): the four products over 40% (ae 5844, eg 16302, iq 22931, sa 19409) stay hidden. Do not bring them back or ask again.
2. "Taager add all" for the five products of `SESSION-25.md`, point 2, still open. All 37 of this session are on the order sites already.
3. Page figures without a source: the older ones stay (sa 21, eg 4, iq 1; `SESSION-25.md`, point 3). The ten pages of this session have theirs recorded. The next night confirms the count; it was not run again after the recording.
4. When a product comes back, its old quantity prices show until the next night. Run `brain_daily_rerun(store)` right after bringing products back, or drop the old offers in the same migration.
5. Before products are brought back, look at the age of their market price too (`stale_evidence`): this session's check of the 51 missed it.

## 6. Undo

- One product: set `paused` to `{"by":"brain","kind":"main_picture","reason":"..."}` in a migration. Pictures already stored harm nothing.
- All of them: the same for every row with `extras ? 'picture_step'`.
