# Market check, Saudi Arabia: priced-up products and the products put on sale on 21 Dec 2026 (session 18)

Owner's fill-week rules (20 Dec 2026): products go on sale first and Duet checks them afterwards; a product **priced up**
(more than 40% over Taager's minimum) needs Duet's pass before it is published.

**Rule** for both lists (owner, 20 Dec 2026): fail if our door price (the price below + SAR 28 delivery) is more than
**1.30 x** the cheapest identical item at a real shop + its delivery (SAR 28 where the shop's fee is not shown). Shop:
Noon Saudi Arabia (and other real Saudi shops where Noon has nothing); a "Sourced Globally" listing only when no
identical listing ships from inside Saudi Arabia; never Souq Waffar, other Taager sellers or dropship sellers. Identical
means the same brand and model, or for generic items the same moulding, parts, count and size judged from the pictures.
"No identical item" is a pass. Write no Taager price into the verdict file.

Answer in `docs/handoff/market-check-verdicts-sa-<date>.md` (or in the risk-order parts): one line per Taager id, `pass`,
`pass (no identical item)`, `fail <shop> <price with delivery> <link>` or `unchecked`. A pass on the first list is
published at the price below; a fail there stays out. A fail on the second list is retired as "dearer than market".

## 1. Priced up (more than 40% over Taager's minimum): 4, NOT on sale until Duet passes them

Pages are written (session 17's held builds).

| Taager id | SKU | Product | Section | Our price (SAR) |
|---|---|---|---|---|
| 7059 | SA030402MSFF99 | مغرفة شوربة ومرق من الستانلس ستيل بفوهة سكب جانبية | kitchen | 69 |
| 7356 | SA040101HBKK99 | ماكينة حلاقة وتشذيب لاسلكية بتصميم فرعوني ونقوش | grooming | 79 |
| 12439 | SA030101RK0099 | طقم مائدة للأطفال: زبدية وكوب تدريب وملعقة وشوكة | kids | 69 |
| 12756 | SA050101VK0099 | جهاز ليزر USB للسيارة بتأثير نجوم على السقف | car | 59 |

## 2. Put on sale on 21 Dec 2026: 407, checked in the background (riskiest first, as Duet already orders them)

Names, SKUs and the price we show: `brain_listings` (store `sa`, read-only; `price_minor` / 100 is the shown price in
SAR). All are priced at most 1.40 x Taager's minimum.

- **appliances (42)**: 3913, 5049, 5794, 6114, 6705, 7456, 7537, 8862, 8956, 12386, 12966, 12986, 13192, 13523, 13771,
  14360, 14664, 17206, 18226, 18612, 18638, 18855, 19202, 19571, 19593, 19879, 19998, 20452, 20558, 20623, 20624, 20716,
  20783, 21642, 21818, 21850, 22135, 22207, 22446, 22491, 22611, 23048
- **beauty (57)**: 7842, 9469, 9885, 9998, 10949, 10980, 11017, 11089, 11090, 11160, 11248, 11887, 11983, 11996, 12164,
  12165, 12166, 12322, 12373, 12836, 12897, 13077, 13079, 13308, 13661, 14109, 14472, 15165, 16267, 16644, 16697, 16703,
  16838, 17112, 17541, 17772, 17935, 18262, 18555, 19034, 19140, 19525, 19931, 19963, 20031, 20779, 21203, 21932, 21944,
  21974, 22012, 22251, 22405, 22465, 22489, 22918, 23084
- **car (29)**: 4818, 5193, 7427, 9500, 11736, 12384, 12707, 13017, 13018, 15029, 15661, 15952, 17601, 17832, 18807,
  18842, 19089, 19561, 19610, 19965, 19989, 20044, 20049, 20773, 20884, 21675, 21930, 22229, 22341
- **cleaning (13)**: 4706, 5838, 7343, 10292, 11735, 12297, 13568, 14044, 15454, 21177, 22312, 22523, 23005
- **grooming (3)**: 9337, 16906, 22027
- **home (150)**: 4134, 4321, 4586, 5602, 6674, 7345, 8819, 10291, 10386, 10404, 10664, 11072, 12031, 12162, 12273,
  12300, 12448, 12597, 12630, 12747, 12779, 12908, 12949, 12988, 13025, 13061, 13148, 13268, 13495, 13496, 13968, 14212,
  14244, 14489, 14621, 15015, 15636, 15726, 15924, 15972, 16165, 16222, 16361, 16447, 16648, 16669, 16826, 16828, 16863,
  17353, 17354, 17463, 17472, 17530, 17562, 17566, 17607, 17608, 17611, 17613, 17629, 17707, 17792, 17844, 17988, 17996,
  18167, 18544, 18605, 18659, 18717, 18752, 18841, 18844, 18948, 18949, 18963, 19096, 19205, 19285, 19397, 19430, 19506,
  19585, 19619, 19649, 19652, 19707, 19745, 19769, 19784, 19933, 19937, 19952, 19955, 19994, 20036, 20183, 20200, 20215,
  20267, 20322, 20359, 20387, 20437, 20454, 20489, 20702, 20840, 20852, 20981, 21060, 21068, 21170, 21464, 21495, 21501,
  21595, 21633, 22039, 22044, 22081, 22132, 22144, 22149, 22200, 22227, 22263, 22265, 22266, 22309, 22348, 22358, 22367,
  22371, 22398, 22435, 22438, 22440, 22490, 22548, 22718, 22966, 22971, 23065, 23079, 23092, 23155, 23181, 23187
- **kids (8)**: 4458, 12650, 14208, 14487, 16138, 19141, 22360, 23158
- **kitchen (42)**: 5930, 7920, 9109, 9633, 9638, 11041, 11504, 11909, 12879, 13013, 13168, 13317, 13324, 13534, 13560,
  13563, 14048, 14755, 14950, 15266, 15933, 15968, 16335, 16438, 16673, 18268, 18763, 19094, 19329, 19559, 19842, 19953,
  19954, 19964, 19993, 20027, 21712, 21824, 21917, 22369, 22459, 23093
- **organize (14)**: 4928, 11126, 12664, 13199, 13561, 15306, 15841, 17850, 19668, 20188, 20230, 20980, 21792, 22752
- **tools (31)**: 4989, 7372, 9447, 9763, 10407, 11061, 14125, 14522, 16497, 17633, 17913, 18437, 18950, 19806, 20043,
  20383, 20436, 20604, 20833, 20955, 21097, 21596, 21631, 21690, 21695, 21797, 22015, 22021, 22048, 22510, 22882
- **wellness (18)**: 4250, 6888, 8080, 12680, 13589, 16451, 17149, 17538, 17600, 20243, 20892, 21724, 21993, 22136,
  22362, 22384, 22609, 22941
