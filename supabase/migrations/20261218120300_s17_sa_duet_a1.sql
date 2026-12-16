-- Session 17: Saudi hidden queue batch A, rows 1-60 (Duet verdicts of 16 Dec in market-check-verdicts-sa-2026-12-16-hidden-A1.md). 13 market passes shown again after a full-size picture look; 24 passes stay hidden for their pictures; 20 fails and 2 drops retired; 11244 retired (110 V).
do $$
declare r record; n integer; restored integer := 0; kept integer := 0;
begin
  for r in select * from (values
    ('01ad2d44-8ff1-4b98-b2e0-8e236fd148f5', 'a93d3e0d-2446-405c-8992-e4b634c5d05e.jpg', array['0f35b971-7018-4ca4-a80e-4266982108c5.jpg', '9effeb16-bc58-4103-9060-d89dd11a8e68.jpg']::text[], false, 'Wipes pack open on a counter, no added text; gallery: in use'),
    ('1c5b16b3-cdaf-4687-b698-4ed0537235b3', '8856ae77-b2b5-4045-aeb9-86327c3cb8bf.jpg', array[]::text[], false, 'Lock fitted on a fridge door, whole product'),
    ('2509a2a0-61aa-4a1a-8489-a2b24695718e', 'b0eeb010-8eeb-4cb8-a5c4-ed0cd0735c97.png', array['16ecf295-391e-41a4-a462-f3618fe0e927.png', 'd1b64aa8-2173-42a6-8a32-a0077c235400.png', '00c52391-1afe-4e7c-b97e-65f0ea85218d.jpg']::text[], false, 'Umbrella open in use, no added text; gallery: open and closed views'),
    ('326cf241-182d-4d54-b937-b76cdd3bf3cb', '6fb0f94d-da52-4d01-bddb-d33b2ea50bb6.jpg', array[]::text[], false, 'Whole dryer on a floor, no added text'),
    ('49d20279-4f9c-43eb-952d-92ed10a15cc8', '5564d537-a72a-4d51-abb8-fa77a7ef3734.jpg', array['95233a76-3a71-4474-a54f-ea79e7034400.jpg', 'b1b6c308-2d93-4288-bbff-6de3b23e9104.jpg', '84dadfa9-707b-4f1a-8de4-430367190c51.jpg']::text[], false, 'Board open with its iron rest; gallery: folded views'),
    ('5acabfcb-348b-45ce-bd18-ab506f1c1675', '0f479b85-0496-4d77-ae99-96d7c2e5e62c.jpg', array[]::text[], false, 'Float with canopy and pump, baby in use, no added text'),
    ('5e62fe05-d806-477e-a97b-e3cb53dba08b', 'ff30b4ae-e152-4f12-8c4d-fe818d806c45.jpg', array[]::text[], false, 'Ladder seat fitted on a toilet, whole product'),
    ('75305519-973e-47d7-b7d0-401482595a7d', '454b2807-c562-4b2e-874b-2de6c33eec1a.png', array[]::text[], false, 'Scooter with seat and basket, child riding, no added text'),
    ('d7b907c1-6c3d-433d-b0cf-e94116057061', 'ae0ff283-e172-490f-9c8a-f218ee760390.jpg', array['a5fe6065-97c9-47e8-9092-33b2fe9b8cf5.jpg', 'e2365b7c-9919-48f5-bb84-54767a481ff5.jpg', 'cf32de49-4044-474f-9dbe-736ad5e1931f.jpg']::text[], false, 'Massager on a plain surface; gallery: other views, box'),
    ('dc586ae2-d208-418c-95d0-129a099fb942', '029ed0bd-1ed2-4a32-b3e2-0e2a9e7f55be.jpg', array[]::text[], false, 'Whole cover with mirror pockets laid flat'),
    ('ebdba075-57e3-4cd5-a517-109be8b68a98', '9631e08d-6fad-4987-975d-0e1cf20dd77e.jpg', array['7b5c2f8b-e442-4ecd-808c-5ae368de36ed.jpg', 'a7bf856a-cc4b-48d8-9342-baf948dbd950.jpg']::text[], false, 'Stack of panel packs on white; gallery: packs'),
    ('43f5d276-171e-44a9-b00b-8da2e128efaa', '83289e05-9d4f-4e51-9d85-257146d4b6cd.jpg', array[]::text[], false, 'Trolley pulled up stairs, whole product, no added text'),
    ('9bcf891f-0196-4b46-b623-4d574d471c94', '25098106-e73d-445b-8c62-29b02d8862a2.jpg', array[]::text[], false, 'Whole roll held in hands on white')
  ) as t(listing, lead, gallery, bundle, note) loop
    update public.brain_listings b
       set media = jsonb_build_array(coalesce((select m from jsonb_array_elements(b.media) m where m->>'id' = r.lead limit 1),
                                              jsonb_build_object('id', r.lead, 'alt', coalesce(b.page->>'title', ''))))
                   || coalesce((select jsonb_agg(coalesce((select m from jsonb_array_elements(b.media) m where m->>'id' = g.id limit 1),
                                                          jsonb_build_object('id', g.id, 'alt', coalesce(b.page->>'title', ''))) order by g.n)
                                  from unnest(r.gallery) with ordinality as g(id, n) where g.id <> r.lead), '[]'::jsonb),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.lead,
                         'gallery_ok', to_jsonb(array[r.lead] || r.gallery), 'section_ok', b.category,
                         'main_picture_s17', jsonb_build_object('rule', 'owner 15 Dec 2026', 'note', r.note, 'was_hidden', b.paused, 'at', now()))
                    || case when r.bundle then jsonb_build_object('bundle_picture_ok', r.lead) else '{}'::jsonb end,
           paused = null, updated_at = now()
     where b.store_code = 'sa' and b.listing_id = r.listing::uuid and b.paused->>'kind' = 'main_picture';
    get diagnostics n = row_count; restored := restored + n;
  end loop;
  for r in select * from (values
    ('0325d680-dfd0-4134-8e28-87ed2a384363', 'market pass (Duet, 16 Dec) but the only passing photo carries a two-year warranty badge'),
    ('0dfdf263-b53e-44a5-aa68-4dcd4b80afb8', 'market pass (Duet, 16 Dec) but every photo is a collage with circle insets'),
    ('1f4c0f60-8fdb-46b2-a847-8e094c613aba', 'market pass (Duet, 16 Dec) but the main photo adds a ''Folding Type'' inset; the rest are close crops'),
    ('3910d5e8-289d-4b18-b027-c7ffd02b0be3', 'market pass (Duet, 16 Dec) but photos show a laptop and cup that are not included, open and folded desks side by side, or added text'),
    ('5692f009-9e53-4b6c-b2ad-cae276687d7d', 'market pass (Duet, 16 Dec) but every photo is a two-panel collage or carries text'),
    ('4a637658-4c38-4adc-a500-e8e29e86f7fa', 'market pass (Duet, 16 Dec) but no photo shows the jar with its sponge without shoes or added text'),
    ('63986a34-4600-4bc2-8e5d-d5ecfa7953de', 'market pass (Duet, 16 Dec) but the only passing photo carries added text'),
    ('642f3be7-a33d-4e62-8b32-637a8f0b408d', 'market pass (Duet, 16 Dec) but no photo shows the serum included in the set'),
    ('66727343-f707-499f-9b55-45223766aff4', 'market pass (Duet, 16 Dec) but photos carry added calligraphy or are close crops'),
    ('6ecc2a2f-d684-40c1-8ae6-6653cc72fc20', 'market pass (Duet, 16 Dec) but the main photo is the box only; the others show different colours or an inset'),
    ('80898d21-2335-46e7-8974-ec913633ef5c', 'market pass (Duet, 16 Dec) but photos show one brush; three are sold'),
    ('80905c43-bb88-42cb-aacf-ab354e194695', 'market pass (Duet, 16 Dec) but the only passing photo is the box; the filters are not shown'),
    ('89bd03d2-5963-45ce-aafe-e0165bebb54d', 'market pass (Duet, 16 Dec) but photos add numbered insets'),
    ('8cbe34c6-dabd-4aad-9802-710bd8b0351b', 'market pass (Duet, 16 Dec) but added text'),
    ('8da6cb34-6b2c-4c30-bf93-9b67157a9bfa', 'market pass (Duet, 16 Dec) but added text'),
    ('9dc0ccaa-1834-4118-8d68-4d67657fc9d0', 'market pass (Duet, 16 Dec) but photos show one bottle while three are sold, and the page claims hair growth'),
    ('b4dee43a-72b0-445c-a65f-8ae38a0410ed', 'market pass (Duet, 16 Dec) but added icons and measurements'),
    ('bc737563-e4ba-439e-96d1-3f374f0ca6de', 'market pass (Duet, 16 Dec) but photos add rotation arrows or carry a watermark mark'),
    ('c583eae2-1e19-48bb-9b7e-0949d2d7628d', 'market pass (Duet, 16 Dec) but a two-year warranty badge'),
    ('caa07340-2ea8-4761-b52f-18e6d417e31d', 'market pass (Duet, 16 Dec) but the photos show a Cyber Silver Crest heater while the title says DLC'),
    ('d7d7ee9a-2153-433b-9287-9f8a4e8d4a3a', 'market pass (Duet, 16 Dec) but added text card'),
    ('d8ca776e-5fc0-4a74-8f5e-233afa0d7f32', 'market pass (Duet, 16 Dec) but added text'),
    ('e69597e7-d36d-4620-9d67-1c601c18c5cf', 'market pass (Duet, 16 Dec) but added text'),
    ('e72b0902-545f-4d60-8f0d-d74ad92f798f', 'market pass (Duet, 16 Dec) but the only passing photo is the box')
  ) as t(listing, note) loop
    update public.brain_listings b
       set paused = b.paused || jsonb_build_object('rejudged', 'session-17', 'reason',
             'Session 17, judged under the owner''s rule of 15 Dec 2026 with all of Taager''s photos: ' || r.note || '. Returns when Taager adds a photo that passes.'),
           updated_at = now()
     where b.store_code = 'sa' and b.listing_id = r.listing::uuid and b.paused->>'kind' = 'main_picture';
    get diagnostics n = row_count; kept := kept + n;
  end loop;
  raise notice 's17 sa pictures: % restored, % still hidden', restored, kept;
end $$;

-- Retired: Duet's fails (dearer than market) and drops (never sold), then the 110 V hair comb (owner, 16 Dec).
select public.brain_retire_listing('sa', array['d8f57050-fb77-4a8b-b4ab-b1272b435378'::uuid], 'dearer than market: Noon 75.00 SAR for the same item; our lowest allowed door total is more than 15% above it plus 28 SAR delivery (Duet, 16 Dec 2026). https://www.noon.com/saudi-en/km-3208-professional-body-groomer-saudi-version/N70013379V/p/?o=a5076b9770358ebd');
select public.brain_retire_listing('sa', array['c3a6debc-772d-4dcc-bee1-008361c070fc'::uuid], 'dearer than market: Noon 50.40 SAR for the same item; our lowest allowed door total is more than 15% above it plus 28 SAR delivery (Duet, 16 Dec 2026). https://www.noon.com/saudi-en/3-in-1-portable-air-cooler-airc01-white-grey-blue/N29963516A/p/?o=c9d5d5debaf6670d');
select public.brain_retire_listing('sa', array['0932e875-75d3-4919-83ed-0f432850b081'::uuid], 'dearer than market: Noon 27.95 SAR for the same item; our lowest allowed door total is more than 15% above it plus 28 SAR delivery (Duet, 16 Dec 2026). https://www.noon.com/saudi-en/magik-pink-sensitive-areas-lips-cheek/Z1BAA3071C848D35BCD12Z/p/?o=z1baa3071c848d35bcd12z-1');
select public.brain_retire_listing('sa', array['bcbe616c-f909-407e-9ec0-dea798b0e54d'::uuid], 'dearer than market: Noon 90.16 SAR for the same item; our lowest allowed door total is more than 15% above it plus 28 SAR delivery (Duet, 16 Dec 2026). https://www.noon.com/saudi-en/mattress-vacuum-cleaner-anti-allergen-bed-vacuum-cleaner-with-uv-light-high-heating-tech-8000pa-powerful-suction-mite-removal-expert-for-dust-pet-hair-mites/ZEAA403D6BFCD2BD3B375Z/p/?o=c0a8f92a95ef183a');
select public.brain_retire_listing('sa', array['89778de7-f6ce-47ae-9abf-8220c323bfe3'::uuid], 'dearer than market: Noon 63.00 SAR for the same item; our lowest allowed door total is more than 15% above it plus 28 SAR delivery (Duet, 16 Dec 2026). https://www.noon.com/saudi-en/wtzezo-t30/Z3B6B5F537810D74905B2Z/p/?o=fca0c4a059658a4b');
select public.brain_retire_listing('sa', array['90a337b2-b3d7-4879-9cc7-5f02e1df1a01'::uuid], 'dearer than market: Noon 85.04 SAR for the same item; our lowest allowed door total is more than 15% above it plus 28 SAR delivery (Duet, 16 Dec 2026). https://www.noon.com/saudi-en/cordless-electric-spin-scrubber-with-9-replaceable-brush-heads-rechargeable-power-cleaning-brush-with-adjustable-long-handle-for-bathroom-tile-shower-kitchen-floor-tub-deep-cleaning/Z39BBCA0838FFAB3C177CZ/p/?o=z39bbca0838ffab3c177cz-1');
select public.brain_retire_listing('sa', array['174033d2-b9d1-4232-accf-40baeb5f1e8d'::uuid], 'dearer than market: Noon 18.00 SAR for the same item; our lowest allowed door total is more than 15% above it plus 28 SAR delivery (Duet, 16 Dec 2026). https://www.noon.com/saudi-en/bamboo-charcoal-black-mask-peel-off-face-blackhead-remover-mask-deep-cleansing-refreshing-facial-mask-purify-pores-60g/ZBA0A0377CD2F44FA1679Z/p/?o=zba0a0377cd2f44fa1679z-1');
select public.brain_retire_listing('sa', array['bf3ab230-89ec-47ed-9885-273b889a3907'::uuid], 'dearer than market: Noon 24.89 SAR for the same item; our lowest allowed door total is more than 15% above it plus 28 SAR delivery (Duet, 16 Dec 2026). https://www.noon.com/saudi-en/vibrantglamour-retinol-anti-aging-face-cream-30g-hydrating-firming-moisturizer-for-wrinkle-reduction-and-skin-rejuvenation/Z04EA5801DA4BF507DF3CZ/p/?o=e9ad6c07276110fb');
select public.brain_retire_listing('sa', array['743df2f5-569c-41ca-9793-63a8630fc69f'::uuid], 'dearer than market: Noon 111.84 SAR for the same item; our lowest allowed door total is more than 15% above it plus 28 SAR delivery (Duet, 16 Dec 2026). https://www.noon.com/saudi-en/denx-dx2911-original-steam-cleaner-1200w-high-pressure-handheld-steamer-with-350ml-tank-kitchen-bathroom-glass-and-fabric-surfaces-deep-steam-cleaning-up-to-120-c/Z27B7E54D9CC1C67B8E2EZ/p/?o=z27b7e54d9cc1c67b8e2ez-1');
select public.brain_retire_listing('sa', array['4ccd9fed-19ea-420a-ad11-9bdafbe93d33'::uuid], 'dearer than market: Noon 210.00 SAR for the same item; our lowest allowed door total is more than 15% above it plus 28 SAR delivery (Duet, 16 Dec 2026). https://www.noon.com/saudi-en/cordless-electric-floor-mop-with-water-spray-and-led-headlights/Z48DD712708337B622383Z/p/?o=b595a087fe3a494e');
select public.brain_retire_listing('sa', array['397dc442-6cfe-4921-9872-bcdd1d2b8b9a'::uuid], 'dearer than market: Noon 23.05 SAR for the same item; our lowest allowed door total is more than 15% above it plus 28 SAR delivery (Duet, 16 Dec 2026). https://www.noon.com/saudi-en/10-piece-rim-block-blue-24x1x17centimeter/N36607664A/p/?o=b836ba69156c91fc');
select public.brain_retire_listing('sa', array['7a33c810-6d87-41cb-b487-1888616fb5d1'::uuid], 'dearer than market: Noon 60.89 SAR for the same item; our lowest allowed door total is more than 15% above it plus 28 SAR delivery (Duet, 16 Dec 2026). https://www.noon.com/saudi-en/hyaltoin-flooding-serum-30ml-deep-hydrating-soothing-face-serum-intense-moisture-boost-skin-barrier-care-plump-glow/ZA8F685313DA981E2B96EZ/p/?o=a5d8c2d7911f80ba');
select public.brain_retire_listing('sa', array['e18453e3-fa36-4026-a6e3-90d2f1a7c49f'::uuid], 'dearer than market: Noon 59.00 SAR for the same item; our lowest allowed door total is more than 15% above it plus 28 SAR delivery (Duet, 16 Dec 2026). https://www.noon.com/saudi-en/bakuchiol-plumping-serum-30ml-plant-based-retinol-alternative-face-serum-anti-aging-firming-hydrating-for-all-skin-types/Z448AA78DE103351DD154Z/p/?o=eb3ee01f63e77d5d');
select public.brain_retire_listing('sa', array['48e7f028-fd6b-4c8f-b7d7-e76295b39612'::uuid], 'never sold: brand look-alike (our own name calls it a JOY look-alike); it would also fail on price (Duet, 16 Dec 2026)');
select public.brain_retire_listing('sa', array['c2d31df3-ba51-4986-b86f-836691d68b50'::uuid], 'dearer than market: Noon 87.40 SAR for the same item; our lowest allowed door total is more than 15% above it plus 28 SAR delivery (Duet, 16 Dec 2026). https://www.noon.com/saudi-en/4-in-1-cordless-vacuum-cleaner-5800pa-handheld-vac-blower-21v-6000mah-10-cell-battery-15-30min-runtime-850g-for-car-home/Z4D82C48D2E006BABA443Z/p/?o=d0554f26a0c6606b');
select public.brain_retire_listing('sa', array['3899b178-d891-425d-a9c3-9b0b83141146'::uuid], 'never sold: medicine claims (bundle includes a selenium anti-dandruff shampoo, as 19344, 18609 and 18625 were dropped on 15 Dec) (Duet, 16 Dec 2026)');
select public.brain_retire_listing('sa', array['2e5f097a-9d92-4bf6-b5a4-f18dc01dab66'::uuid], 'dearer than market: Noon 85.00 SAR for the same item; our lowest allowed door total is more than 15% above it plus 28 SAR delivery (Duet, 16 Dec 2026). https://www.noon.com/saudi-en/portable-electric-bidet-shattaf-rechargeable-bidet-sprayer-with-2300ml-water-tank-120cm-hose-two-water-pressure-modes-for-personal-hygiene-home-travel-camping-baby-care/Z17DAFF3424D32357ACA8Z/p/?o=z17daff3424d32357aca8z-1');
select public.brain_retire_listing('sa', array['388be3e4-e891-443c-a76c-eb2101880f5c'::uuid], 'dearer than market: Noon 51.70 SAR for the same item; our lowest allowed door total is more than 15% above it plus 28 SAR delivery (Duet, 16 Dec 2026). https://www.noon.com/saudi-en/quilted-reversible-sofa-cover-brown-1-5x1-8meter/N38795174A/p/?o=d9dce5c34512f34a');
select public.brain_retire_listing('sa', array['5dff34ad-75f4-4cc9-a9cf-12a673bc4c89'::uuid], 'dearer than market: Noon 13.95 SAR for the same item; our lowest allowed door total is more than 15% above it plus 28 SAR delivery (Duet, 16 Dec 2026). https://www.noon.com/saudi-en/waterproof-silicone-socks-soft-moisturizing-socks-spa-pedicure-socks-for-repairing-dry-feet-cracked-heels-and-softening-rough-skin-foot-skin-care-tools/Z429A59F0EB05370A908EZ/p/?o=z429a59f0eb05370a908ez-1');
select public.brain_retire_listing('sa', array['ef73b9a0-3043-41fd-9fc5-4f54a358487d'::uuid], 'dearer than market: Noon 24.90 SAR for the same item; our lowest allowed door total is more than 15% above it plus 28 SAR delivery (Duet, 16 Dec 2026). https://www.noon.com/saudi-en/cuticle-oil-pusher-pen-2ml-professional-nail-cuticle-oil-care-stick-with-soft-brush-tip-hydrating-moisturizing-nail-treatment-for-dry-cuticles-purple-manicure-pen-for-salon-home-nail-art/Z4F2DE62C97860D89B6F5Z/p/?o=c2450ef85a27444b');
select public.brain_retire_listing('sa', array['17952eb0-b4ac-4c59-ac73-bfa7b2083f18'::uuid], 'dearer than market: Noon 64.80 SAR for the same item; our lowest allowed door total is more than 15% above it plus 28 SAR delivery (Duet, 16 Dec 2026). https://www.noon.com/saudi-en/automatic-soap-dispenser-380-ml-wall-mounting-non-contact-electric-soap-dispenser-with-sensor-usb-rechargeable-foam-soap-dispenser-for-bathroom-kitchen-office-black/ZE3B396FF9370F5B35F82Z/p/?o=e84a41898d8846fb');
select public.brain_retire_listing('sa', array['38b71a39-c23c-49f7-9dfa-bd92b612c3f8'::uuid], 'dearer than market: Noon 64.45 SAR for the same item; our lowest allowed door total is more than 15% above it plus 28 SAR delivery (Duet, 16 Dec 2026). https://www.noon.com/saudi-en/dirham-eau-de-parfum-100ml/Z39425A46B900F8AB4376Z/p/?o=f5bcffbf3596fa5c');
select public.brain_retire_listing('sa', array['34fb8479-dbda-4733-aacf-ff412493854b'::uuid], 'never sold here: a 110 V appliance; Gulf mains are 220-240 V (owner, 16 Dec 2026)');
select public.brain_daily_rerun('sa');
