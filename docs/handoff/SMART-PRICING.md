# Smart pricing (28 December 2026)

> **Finished on 1 January 2027 (`SESSION-M2.md`), which wins where they differ.** Every hook of section 5 is in. The order's floor holds for a single piece too, a delivery we pay included. The limits over a real shop, over a similar store
> (Saudi Arabia only) and over double a small cost no longer hide a product: it stays on sale at its lowest allowed price and is never featured. Only a product no price fits without a loss leaves. "Delivery inside prices" is gone (section 3, point 8).
> Each store's switch is turned on by its one first alignment, or by the owner in `/admin` → Settings → "Prices and comparisons".

Owner's request of 28 December 2026. Built on the branch of pull request 836 (`TAAGER-ONLY-OFFERS-2027-01-02.md`). **Nothing here is live**: one switch per store, all five off, no
migration applied, nothing deployed or merged. With the switch off every price, offer and audit answer is the same as before (30,600 made-up answers compared with 836, 0 differ).
Status: DATABASE-TESTED on a throw-away database. The real catalogue has not been through it: that is Wednesday's step (section 6).

## 1. The rules, as built

| Rule | How |
|---|---|
| Profit per order | A price alone only has to keep 12.5% and never lose. The store's floor (section 3 of `CLAUDE.md`, Money) is asked of the order: a pair, several pieces, a daily cut |
| Lowest price | The highest of: Taager's minimum; no loss; 12.5% kept after delivery and all costs; and the product's own part of a free delivery, so that no mix of products can lose |
| Highest price | The same item at a real shop with its delivery; Taager's maximum; and, for a cheap product (the owner's limit, `CHEAP_COST_USD` in `smart.ts`), double what it costs us. With no such evidence the older soft limits hold: 50% margin on featured products, 40% over Taager's minimum |
| Role | See section 2 |
| Dollars | Floors use `reporting_rates` (54 pounds, 1,515 dinars) until `owner_payout_rate_proven` is called; then the proven rate, which the reports take over too. Ads already used the reporting rate |
| Free delivery | The five fixed amounts are untouched. `closeTheGap` orders the cart's suggestions by what the whole order leaves, and drops one that would make it lose |
| One night | A price moves by at most 5%, once per store day (checked again by the database). One change per product: a price outside its limits first, then the role, then the price, then the offers |
| Offers | Nothing is invented: ladders, pairs and cuts still come only from what Taager lists |

A price under a safety limit (a loss, under 12.5%, under Taager's minimum, over its maximum) is hidden while it walks back. A price that is only dearer than the shop stays on sale on its way down.
A price the owner approved is not moved while it is safe.

## 2. Roles

| Role | When |
|---|---|
| Add-on | At its best allowed price one piece earns less than the order's floor |
| Attract | The same item was found at a real shop, and the margin is thin (under 25%) |
| Profit | Shops were read and only similar items were found |
| Normal | Everything else, a product nobody has checked included |

An add-on is never the main product of a pair and never advertised alone: an ad asks for US$12 (Saudi Arabia) or US$10, always above the order's floor. It can be the second product and have Taager's price for several.

## 3. Choices to confirm

1. **12.5% of what?** As in 836, of the products' price. The delivery fee the shopper pays is not counted. The script says how many products would fall under 12.5% if it were.
2. **Dear products.** A product that alone reaches free delivery must keep 12.5% *after* we pay the delivery. Those that cannot are listed as leaving.
3. **"Thin" is 25%**, my figure (`THIN_MARGIN_BPS`).
4. **Leaving the store.** A product no price fits is counted, not hidden: the night leaves it as it is for the owner until hook 3 below is added.
5. **An add-on can still be bought alone** from its own page. It does not lose, but earns under the order's floor. A smallest order amount would close that; not built.
6. **An order can keep under 12.5%**, although no product does alone: several thin products together just over the free-delivery amount. It never loses.
7. The cart may suggest a product that leaves less than the smaller order would have, because delivery becomes free. Only a losing one is dropped.
8. Do not switch it on together with "delivery inside prices" (`pricing/switch.ts`).

## 4. Where it is

- Rules: `supabase/functions/_shared/pricing/smart.ts`, `cart-closer.ts`. Wired through `brain/{economics,markets,taager-facts,offers,pairs,price-audit}.ts` and `pricing/ladder.ts`.
- Database: `supabase/migrations/20270104090000_smart_pricing.sql` (needs every migration of 836 first). A switch that cannot be read stops the night's prices; it never falls back silently.
- Tests: `src/test/smart-pricing.test.ts`, `docs/smart-pricing-test.sql`.
- The proof: `scripts/smart-pricing-sim.ts`, `scripts/smart-pricing-export.sql`.

## 5. What the merge session must add (outside this session's folders)

**`supabase/functions/_shared/learn/daily.ts`: the switch must stay off until 1 to 4 are in.**
1. `proposeReprices`, in `ask`: `role_before: savedRole(l.pricing)`. Without it the rule does not know that a role changed, and the first night moves prices as well as roles.
2. After the loop, when `m.smart`: save the night's roles, `db.rpc("brain_smart_roles_save", { p_store: market, p_rows: [{ listing_id, role }] })`. Without it the database never knows which products are add-ons.
3. When `m.smart` and the answer is `pause`: hide the product with `brain_pause_listing` and the reason. Only after the owner has seen Wednesday's number.
4. `proposeStandingOffers`: give each listing its `role`, pass `changed` (the ids whose price or role changed tonight) to `proposeOffers`, and keep the live offers of those ids that night, as `keepPairs` does for owner prices.

**The cart.** On the server, call `closeTheGap` and send the browser only the ordered ids. `profit_minor` must never leave the server. Today `cartAddOns` in `src/lib/store/recommendations.ts` picks the one nearest the gap.

**`/admin`.** Two controls: `owner_smart_pricing_set(store, on)` and `owner_payout_rate_proven(store, per_usd, as_of)`. Both answer only to the signed-in owner. The profit text in `owner/products.ts` still reads the older floor.

**`.github/workflows/commerce-checks.yml`.** Add `smart-pricing` to the list of SQL tests (the `for t in …` line), and after `bun scripts/basket-sim.ts`:

```yaml
      - run: bun scripts/smart-pricing-sim.ts
```

**`CLAUDE.md`.** In the table of section 2:

```
| Smart pricing (built 28 Dec 2026) | OFF in every store (`store_smart_pricing`), migration `20270104090000` not applied: `docs/handoff/SMART-PRICING.md` |
```

In section 3, under **Money**:

```
- **Smart pricing (owner, 28 Dec 2026, `docs/handoff/SMART-PRICING.md`; where its switch is on it replaces the profit floor per product and the flexible level)**: profit is judged per order; each product has
  a corridor (at least 12.5% kept, never above the same item at a real shop with delivery, never above double a cost under US$8) and one role (attract, normal, profit, add-on); floors count dollars at `reporting_rates`
  until the payout rate is proven; a price moves at most 5% a night and one thing changes per product at a time. After any change run `bun scripts/smart-pricing-sim.ts`.
```

In section 4:

```
| Smart pricing | `_shared/pricing/{smart,cart-closer}.ts`, `scripts/smart-pricing-sim.ts` (200,000 baskets; `--input` takes the private answer of `scripts/smart-pricing-export.sql`) |
```

## 6. Wednesday, with the owner

The export reads what the live database has today: neither 836 nor this migration has to be applied first (tested on a database built from `main`, and on this branch: the same answer).

1. Run `scripts/smart-pricing-export.sql` in the Supabase SQL editor. It only reads. Not through a GitHub workflow: its log is public.
2. Save the answer (the JSON cell, or the CSV download) as `session-work/smart-export.json`. Git ignores that folder.
3. On this branch: `bun scripts/smart-pricing-sim.ts --input session-work/smart-export.json`. It prints counts and percentages only.
4. Read with the owner: **leave** (and why), **down / up / stay**, **add-ons**, the lowest share kept, and that no basket loses.
5. Delete the file.

## 7. Switching it on, later

836 live and settled → this migration → the hooks of section 5 → deploy → one store on (the first night changes roles only) → read the price audit the next morning → the next store.
Switching off brings the older rules back the same night; prices then move back at the older rules' speed.

## 8. Tested, and not proven

Tested on made-up figures: 23 unit tests; the SQL test of this migration and the 88 existing ones; `smart-pricing-sim` with 7 different seeds, 200,000 baskets each, 0 losing (with the limits broken on purpose it found 1,803 losing).

Not proven: anything on the real catalogue; that Taager charges what it lists, or pays out at the reporting rate; the four hooks, which are not written; and that lower prices sell more.
Shop prices are only as good as the evidence saved: Noon has not been read since 21 December, so many products will be "normal" because nobody checked them, not because they are.

## 9. The brake (owner, 1 January 2027, session M5)

- In a store's one first alignment a price may fall the whole way to its place, but it rises by at most `price_rules.first_rise_bps`. The rest climbs on later nights at the nightly limit.
- In every store, every night, with smart pricing on or off: no price rises to where the shopper pays more at the door than the cheapest similar store and `price_rules.rise_above_similar_bps`. This also holds where a store does not follow similar stores downwards. It lowers no price by itself.
- A product that the brake keeps under a safety limit (profit floor, 12.5%, Taager's lowest price) is hidden until its price has climbed back. It is never sold at a loss.
- The two figures stand only in the database. An empty figure counts as the strictest: the nightly limit, and nothing above the similar store.
- Worked out in `_shared/pricing/smart.ts` (`riseFits`, `nightStep`), locked in the database by `price_rise_held` (read by `smart_step_ok` and `brain_reprice_apply_rules`).
- Tests: `docs/smart-finished-test.sql`, `src/test/smart-pricing.test.ts`, `bun scripts/smart-pricing-sim.ts --align`.
