# Priced-up products waiting for Duet (fill week, from 20 Dec 2026)

Owner's fill-week rule 1 (20 Dec 2026, CLAUDE.md): a product with a passing picture goes on sale without a market
verdict, except a **priced-up** product: one priced more than 40% over Taager's minimum (owner's choice, 20 Dec). These
stay off sale until Duet passes them. Session 18 adds rows store by store (UAE, Oman, Iraq, Egypt, Saudi).

**Rule for this file:** pass if our delivered total (our price + the store's delivery fee) is at most **1.30 x** (the
cheapest identical item at a real shop + that shop's delivery). Souq Waffar, other Taager sellers and dropship sellers
are not a market check. If the only cheaper identical Noon listing is "Sourced Globally", compare with the cheapest one
shipped from inside the country. Identical means the same brand and model, or for generic items the same moulding,
parts, count and size judged from the pictures. Write no Taager price into the verdict file.

Answer in `docs/handoff/market-check-verdicts-<store>-<date>-priced-up.md`: one line per Taager id, `pass`,
`pass (no identical item)`, `fail <shop> <price> <link>`, `drop <reason>` or `unchecked`. A pass is published (held page)
or shown again (hidden product); a fail is retired as "dearer than market".

## UAE (delivery fee AED 19)

| Taager id | SKU | Product | Where it waits | Our price (AED) | Delivered total (AED) |
|---|---|---|---|---|---|
| 7653 | UA030301MFSA99 | دش متعددة الوظائف (multi-function shower head) | held page, run a98ed111 | 49 | 68 |
| 11868 | UA040301PX0099 | ماسك الوجه بالشاي الأخضر على شكل عصا لتنظيف البشرة | hidden listing | 109 | 128 |
| 5840 | UA040401SHRHDF | رأس دش تربو بمروحة دوّارة وفلتر ماء (turbo shower head with filter) | page held, run 3968da37 | 39 | 58 |
| 12216 | UA030303NA0099 | جهاز طارد للحشرات والقوارض بالموجات فوق الصوتية (plug-in ultrasonic pest repeller) | page held, run 3968da37 | 59 | 78 |
