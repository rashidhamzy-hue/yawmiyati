-- Session 9, part 2 (7 Dec 2026): the pages the brain took off the store after two rewrites could not satisfy the
-- shopper review (the owner's "fix" pages: they were hidden, so the first count missed them). No AI.
--  * Where the reviewer's finding is a missing safety line or one wrong value, the page is corrected by hand and
--    goes back through the publish rules.
--  * Where the photos and the supplier's data disagree about what arrives (pieces, sizes, a different device), the
--    page cannot be made honest from the data we have: retired.
-- Left hidden for the first AI review after the owner recharges: OM030303GHAS99 (folding washer; minor wording),
-- and the two Egyptian products hidden for Taager's own figures (EG040107GSTA99, EG050502CHBC99).
do $$
declare
  retire text[][] := array[
    ['ae', 'UA030404XF0099', 'Session 9: the page promises a 600 ml grinder the photos and data do not confirm (two rewrites failed the review).'],
    ['ae', 'UA040104OF0099', 'Session 9: the photos show a multi-attachment styler; the supplier''s data does not say which pieces arrive.'],
    ['ae', 'UA030501PMAS99', 'Session 9: a fan sold with a computer desk; the desk''s sizes on the page contradict its own data and no photo shows the set.'],
    ['ae', 'UA040109TEET99', 'Session 9: cosmetic teeth with no fitting or safety instructions in the supplier''s data; the page cannot say how they are used.'],
    ['ae', 'UA030101HBCL99', 'Session 9: the supplier lists two sizes without saying which is sent; the page cannot say what arrives.'],
    ['ae', 'UA050502HX0000', 'Session 9: a baby bath support whose base and suction-cup claims the supplier''s data does not confirm.'],
    ['eg', 'EG030403ORGN99', 'Session 9: sold as a rack with 6 jars; no photo shows the jars.'],
    ['eg', 'EG050101RGBB99', 'Session 9: the photos show accessories (stand, clip, lanyard) the supplier''s data does not confirm.'],
    ['iq', 'IQ050201PALIS99', 'Session 9: every usable photo is an advertising banner; none shows the board, remote and bands she would receive.'],
    ['iq', 'IQ030501BANM99', 'Session 9: a robot vacuum sold with a fan; the box contents and charging accessories are not confirmed.'],
    ['iq', 'IQ040501TANH99', 'Session 9: a heating cream sold with a shaper; the usage and ingredient claims go beyond the supplier''s data.'],
    ['om', 'OM030401TAKS99', 'Session 9: sold as an electric peeler; the photos show a different device (a chopper).'],
    ['om', 'OM03040S1J0099', 'Session 9: the title, the photos and the piece count of this coffee set disagree about what is included.']
  ];
  i int; l uuid; p record; c jsonb; kw jsonb; n int;
begin
  for i in 1 .. array_length(retire, 1) loop
    select listing_id into l from public.brain_listings where store_code = retire[i][1] and sku = retire[i][2] and coalesce(paused->>'kind', '') <> 'retired';
    if l is not null then perform public.brain_retire_listing(retire[i][1], array[l], retire[i][3]); raise notice 's9: retired % %', retire[i][1], retire[i][2]; end if;
  end loop;

  for p in
    select bl.store_code, bl.listing_id, bl.sku, a.content
      from public.brain_listings bl
      join public.brain_product_analysis a
        on (a.run_id, a.store_code, a.product_id, a.variation_id) = (bl.run_id, bl.store_code, bl.taager_product_id, bl.taager_variant_id)
     where coalesce(bl.paused->>'kind', '') = 'page' and a.owner_decision = 'approved' and jsonb_typeof(a.content) = 'object'
       and (bl.store_code, bl.sku) in (('om', 'OM050202SPRO99'), ('iq', 'IQ040501MASQA99'), ('iq', 'IQ030107SPHJ99'), ('eg', 'EG050502CHBS99'))
  loop
    c := p.content; kw := c #> '{seo,keywords}';
    if jsonb_typeof(c->'how_to_use') <> 'array' then c := jsonb_set(c, '{how_to_use}', '[]'::jsonb); end if;
    n := jsonb_array_length(c->'how_to_use');
    if p.sku = 'OM050202SPRO99' then
      -- The reviewer's one finding: the last step needs the stop-and-ask line.
      c := jsonb_set(c, '{how_to_use}', (c->'how_to_use') || to_jsonb('توقفي فورًا عند الشعور بألم أو دوار، واستشيري طبيبكِ عند الحاجة.'::text));
    elsif p.sku = 'IQ040501MASQA99' then
      -- The safety line the rewrite had dropped.
      c := jsonb_set(c, '{how_to_use}', (c->'how_to_use') || to_jsonb('لا تستخدمي بساط القدمين أثناء الحمل، أو مع جهاز تنظيم ضربات القلب أو مشكلات القلب، أو عند وجود جلطات في الأوردة.'::text));
    elsif p.sku = 'IQ030107SPHJ99' then
      c := jsonb_set(c, '{how_to_use}', (c->'how_to_use') || to_jsonb('احفظيه بعيدًا عن الأطفال وعن العينين، وجرّبيه أولًا على جزء غير ظاهر من القماش.'::text));
      c := regexp_replace(c::text, 'سبراي(?![ء-ي])', 'بخاخ', 'g')::jsonb;
    elsif p.sku = 'EG050502CHBS99' then
      -- The colour on the page did not match the photo (dark grey).
      c := jsonb_set(c, '{specs}', coalesce((select jsonb_agg(case when x->>'label' = 'اللون' then jsonb_set(x, '{value}', to_jsonb('رمادي داكن'::text)) else x end)
                                             from jsonb_array_elements(case when jsonb_typeof(c->'specs') = 'array' then c->'specs' else '[]'::jsonb end) x), '[]'::jsonb));
    end if;
    if kw is not null then c := jsonb_set(c, '{seo,keywords}', kw); end if;
    if c is distinct from p.content then
      begin
        perform public.brain_revise_page_core(p.store_code, p.listing_id, c);
        raise notice 's9 hidden pages: corrected % %', p.store_code, p.sku;
      exception when others then
        raise notice 's9 hidden pages: NOT corrected % % (%)', p.store_code, p.sku, sqlerrm;
      end;
    end if;
  end loop;
end $$;
