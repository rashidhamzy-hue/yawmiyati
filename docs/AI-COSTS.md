# What the brain's AI costs, and why (session 6, 30 Nov 2026)

All figures in US dollars. "Measured" means read from `brain_cost_ledger` on staging; "computed" means measured
token and search counts priced at the published rates below.

## Prices used (checked 30 Nov 2026 on the official pages)

| What | Price | Source |
|---|---|---|
| Claude Haiku 5.5 (prompts up to 100,000 tokens) | $0.10 in / $0.50 out per million tokens; cache write $0.125 (5 min) or $0.20 (1 h); cache read $0.01 | platform.claude.com/docs/en/about-claude/pricing |
| Claude Haiku 5.5 (a prompt over 100,000 tokens) | five times those prices, for that request | same page, "Long context pricing" |
| Claude Sonnet 5.5 | $2 in / $10 out; cache write $2.50 (5 min) or $4 (1 h); cache read $0.10 (0.05x) | same page |
| Message Batches API | 50% off input and output tokens; the cache multipliers stack with it | same page, "Batch processing" |
| Web search | $10 per 1,000 searches, plus the result tokens as input; a search that errors is not billed; **the same price inside a batch** | same page, and platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool ("Batch requests") |
| Batches: what works | Haiku 5.5 and Sonnet 5.5 are supported; all server tools including web search work; results within 24 hours (most under 1 hour), kept 29 days; results come back in any order | platform.claude.com/docs/en/build-with-claude/batch-processing |
| Prompt caching | minimum 512 tokens on Haiku 5.5 and Sonnet 5.5; in batches cache hits are best effort, the 1-hour cache is recommended | platform.claude.com/docs/en/build-with-claude/prompt-caching |

The code that meters every call uses exactly these numbers: `supabase/functions/_shared/brain/anthropic.ts`
(unit-tested in `src/test/brain-batches.test.ts`).

## Before (measured, the two real Saudi runs of 29-30 Nov)

| Step | Calls | Tokens in / out | Searches | Cost | Per product |
|---|---|---|---|---|---|
| Research (Haiku 5.5, direct) | 25 products | 926,627 / 96,005 | 67 (2.7 each) | $0.811 | **$0.032**: $0.027 of it is the search fee |
| Pages (Sonnet 5.5, direct) | 25 calls for 12 pages (2.1 calls each: one rewrite almost every time) | 82,650 / 53,134 | 0 | $0.697 | **$0.046-0.058** |
| Picture check (Haiku 5.5) | 14 | 20,845 / 3,832 | 0 | $0.004 | $0.0004 |

About 1 researched product in 3 survived the money rules (run of 30 Nov: 5 of 25), so a published product cost
about **$0.13-0.14**. 100 products in each of five stores: about $65. Three to five new products a day per store plus
the 14-day price refresh of everything published: about $2-3 a day.

Where the money went: **83% of research was the web-search fee**, which no batch discount touches; **half of the page
cost was the second call** (a rewrite after the checker); and **two thirds of research was spent on products that
were then rejected**.

## What changed

1. **Fewer searches.** At most 2 per product (was 3), and the prompt asks for a second search only when the first
   gave fewer than two exact prices. The daily price refresh of published products uses 1 search.
2. **Batches** for research, pages, page corrections and the picture check: half the token price. A build submits
   small batches (15 products of research, 20 pages) and reads them back in later scheduled calls, so no request
   ever waits on the AI. A search turn that pauses is finished with one direct call.
3. **Prompt caching** of the fixed system prompts (1 hour in batches).
4. **Research less, better** (free data first):
   - the shortlist is ranked with two free signals: how much room Taager's minimum leaves (its ratio to cost; a
     minimum far above cost, or equal to it, is researched last) and Taager's own delivered share;
   - the same product under two Taager ids with different pictures is caught before research (it used to be caught
     after both were paid for);
   - a product whose cheapest shop is a little under Taager's minimum is sold **at** Taager's minimum when that is
     still within 15% of what shops usually charge, instead of being dropped; a price above Taager's maximum comes
     down to it;
   - research is bought in waves: 1.6x the target first, a top-up only if pricing left the build short.
   On the 25 real Saudi products of 30 Nov, re-priced with the new rules from their stored research: 11 survive
   instead of 5, and 3 of the others would have been researched last or not at all (**about 1 in 2**).
5. **Research cache 30 days** (was 14), unless Taager's price for the product moved since.
6. **Fewer wasted rewrites.** The checker now tells the writer the exact word to use (it used to send a whole
   list; the paid rewrite failed the same way), and the writing rules name the standard household words.
7. **One hard monthly budget** for all five stores together (default $30), beside the daily cap per store. Builds
   pause before any call that would pass it and say which limit stopped them.

## Sonnet 5.5 or Haiku 5.5 for pages? (trial of 30 Nov, same 5 real Saudi products)

| | Sonnet 5.5 | Haiku 5.5 |
|---|---|---|
| Cost for 5 pages, direct | $0.185 ($0.037 a page) | $0.012 ($0.0023 a page) |
| Same in a batch | $0.018 a page | $0.0012 a page |
| First draft passed the checker | 4 of 5 | 2 of 5 |
| Passed after one rewrite | 4 of 5 | 4 of 5 |
| Reading them side by side | exact figures, one name for the product throughout, every answer comes from the product's facts | one grammar mistake ("يعمل المحركات"), the product called مرتبة in the title and بساط in the text, a regional word (دولاب), an answer that does not answer its question, and answers that are not in the product's facts (cleaning advice, automatic switch-off, "bears daily use") |

**Decision: pages stay on Sonnet 5.5, through batches.** Haiku is 15 times cheaper but not equally good: the owner's
rule is no language mistakes and no invented facts, and Haiku broke both on 2 of the 2 pages read closely. The
trial tool stays (`brain_model_trial_kick`, table `brain_model_trials`) for the next model.

## After

| Step | Per product | Basis |
|---|---|---|
| Research (Haiku 5.5, batch, 1-2 searches) | **about $0.016** (1.4 searches); $0.023 at 2 searches | computed from measured tokens |
| Page (Sonnet 5.5, batch, rewrites included) | **about $0.019** | computed from the trial's measured tokens |
| Picture check (Haiku 5.5, batch) | $0.0002 | computed |
| **Published product** (2 researched for 1 published) | **about $0.05** (range $0.045-0.065) | computed |

- 100 products in one store: about $5. In all five: about $25-30 (was about $65).
- Daily, all five stores: 3 new products a day per store is about $0.77, the 30-day price refresh of 500 published
  products about $0.22, the smoke test $0.01: **about $1.00 a day**. Five new products a day per store is about
  $1.50 a day, above the $1 target: keep it at 3, or raise the monthly budget.
- The live smoke test costs $0.03 a run (after each deploy, and Monday and Thursday).

Honest limits of these figures: the "after" numbers are computed, not yet measured on a full batched build. The first
real batched build writes the measured figures to `brain_cost_ledger` (column `batch`); compare them with this page.
The search count (1.4 a product) is the assumption that matters most: at 2 searches every time a published product
costs about $0.065.

## How to read the real cost at any time

```sql
select step, model, batch, count(*) calls, sum(web_searches) searches, round(sum(cost_microusd) / 1e6, 4) usd
from brain_cost_ledger where created_at > now() - interval '7 days' group by 1, 2, 3 order by 1;
```
`/admin/details` → Results (the older page; it is not in the menu) shows today's and this month's spend against the monthly budget.

## The Master Agent (1 Jan 2027, prepared and OFF)

**Measured on 1 Jan 2027** (tokens counted by the API x the price list): three real exams of 70 calls, $0.0679, $0.0628 and $0.0630, together $0.194; three more on 2 Jan, $0.0637, $0.0636 and $0.0638, together $0.191 (all six: $0.385); one question about $0.0009.

Prices read again on the makers' page on 1 Jan 2027: Haiku 5.5 unchanged; Sonnet 5.6 $2 in / $10 out per million tokens, cache write $2.50 (5 min), cache read $0.10. The Master uses Haiku 5.5 for
free questions and the daily brief, Sonnet 5.6 for the weekly review. Computed from the size of the made-up page (18,000 characters), not measured on a paid call:

| Call | Likely | At most |
|---|---|---|
| One question, or one daily brief | $0.001 | $0.003 |
| One real exam (50 questions, 20 attacks) | $0.06 | $0.16 |

The limits stand in `master_ai_limits` (per skill, a day and a month). Their sum can never be above `brain_budget`, and what the Master spends counts in the same monthly sum as the builds and the helper.
