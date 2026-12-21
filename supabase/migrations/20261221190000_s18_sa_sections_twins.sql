-- Session 18 (21 Dec 2026), Saudi: two follow-ups to step 2.
--   1. The page-figures fix of this morning (20261221170000) republished 9 pages from their shown text, which has no
--      "category"; the publish step reads the section from the page's own content, so the 9 lost their section.
--      Put back the section each one had (recorded as extras.section_ok when its picture was approved) and republish.
--   2. Step 2 showed 146 products again; store_twin_candidates('sa') then listed 28 pairs, each with one of them.
--      Looked at side by side: all are different products (design, size, power or contents). 22925 is the double
--      camping stove sold with a folding table, pictured with both; 21501 is the stove sold with a carry bag.
do $$
declare r record; n integer;
begin
  for r in select b.listing_id, b.extras->>'section_ok' as sec
             from public.brain_listings b
            where b.store_code = 'sa' and b.category is null and b.paused is null
              and b.listing_id in ('01261f6e-3aed-4166-b11e-4423745934ef', '326cf241-182d-4d54-b937-b76cdd3bf3cb',
                                   '35f29844-52f2-41ee-b01b-312aa16f2a0b', '69f503ba-33a3-4f4f-832f-19c5e573bc1c',
                                   '7185f7d1-a23f-4289-8c77-f410f3c586df', 'ad8d5831-1441-4b83-87ac-7c5f0b707749',
                                   'c088af1a-9a5a-4928-a5aa-09d08a82500b', 'cd1c515f-3ee1-42ee-8ac8-45d05bdeb183',
                                   '7bebeb48-992a-4f4c-b6b8-48a4b7eb2198')
              and b.extras->>'section_ok' in ('kids','home','kitchen','beauty','wellness','organize','cleaning','appliances','grooming','tools','car')
  loop
    n := coalesce((public.brain_revise_page_core('sa', r.listing_id,
           (select a.content || jsonb_build_object('category', r.sec)
              from public.brain_listings b
              join public.brain_product_analysis a on (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, b.store_code, b.taager_product_id, b.taager_variant_id)
                    and a.owner_decision = 'approved'
             where b.store_code = 'sa' and b.listing_id = r.listing_id))->>'updated')::int, 0);
    if n <> 1 then raise exception 's18 sections: % not revised', r.listing_id; end if;
    if (select category from public.brain_listings where store_code = 'sa' and listing_id = r.listing_id) is distinct from r.sec then
      raise exception 's18 sections: % still without its section', r.listing_id;
    end if;
  end loop;
end $$;

insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select 'sa', least(a.listing_id, b.listing_id), greatest(a.listing_id, b.listing_id), 'different',
       'Looked at side by side on 21 Dec 2026 (session 18, step 2): different products (design, size, power or contents).', now()
  from (values (22865,20779),(22925,21501),(16222,21778),(23059,15214),(9499,12707),(21778,19933),(22759,17996),(18604,18605),(16364,21778),(14621,23003),(15214,19842),(15214,18763),(22246,23003),(16110,12879),(21654,21712),(15008,11041),(10980,15954),(20892,18582),(21287,22865),(22009,13290),(15866,20892),(15661,9499),(13013,18862),(15622,18582),(18582,20235),(18884,18582),(18582,20234),(18582,20233)) as p(pa, pb)
  join public.brain_listings a on a.store_code = 'sa' and a.taager_product_id = p.pa
  join public.brain_listings b on b.store_code = 'sa' and b.taager_product_id = p.pb
on conflict do nothing;

-- 3. Step 2 showed pages that no check had read while they were hidden; the page check then found 10 with a figure
--    Taager's data does not give. Read on Taager's own photos: 21879 shows its 3 attachments and 21586 its 4 bottles
--    (recorded in figures_ok); 21586's photo gives 500 g a bottle, not 500 ml. The rest are taken off the page:
--    "2 in 1" (23044, 14113, 18559, 20116), SUS 304 (21508), "3 ways" (5591), 5 litres (18862), 134 cm and 360° (12476).
--    Each page is edited from its own approved content, so its section and pictures stay as they are.
do $$
declare r record; c jsonb; n integer; lid uuid; v_pid integer;
begin
  create temp table s18_fx(pid integer, old text, new text) on commit drop;
  insert into s18_fx values
    (21508, 'ستانلس ستيل SUS 304', 'ستانلس ستيل'),
    (23044, 'مكنسة روبوت 2 في 1 تكنس', 'مكنسة روبوت تكنس'),
    (14113, 'مكنسة كهربائية سلكية 2 في 1 بقوة', 'مكنسة كهربائية سلكية بقوة'),
    (5591, '3 طرق لفتح الغطاء', 'أكثر من طريقة لفتح الغطاء'),
    (18862, 'سعته 5 لترات، وفيه وعاء', 'فيه وعاء'),
    (18862, 'لغسلها وتجفيفها بسعة 5 لترات', 'لغسلها وتجفيفها'),
    (18862, 'وعاء بسعة 5 لترات للغسل', 'وعاء للغسل'),
    (18862, 'في وعاء واحد بسعة 5 لترات.', 'في وعاء واحد.'),
    (18559, 'بمبخرة مدمجة 2 في 1 بارتفاع', 'بمبخرة مدمجة بارتفاع'),
    (21586, 'سعة كل منها 500 مل', 'في كل منها 500 غرام'),
    (21586, 'سعة كل عبوة 500 مل', 'في كل عبوة 500 غرام'),
    (21586, '"500 مل"', '"500 غرام"'),
    (12476, 'ماصة وطول 134 سم', 'ماصة'),
    (12476, 'برأس يدور 360 درجة', 'برأس مرن يصل إلى الزوايا'),
    (12476, 'رأس يدور 360 درجة ليصل', 'رأس مرن يصل'),
    (12476, 'ذاتية العصر بطول 134 سم، تنظّف', 'ذاتية العصر، تنظّف'),
    (12476, 'يدور الرأس 360 درجة ليصل إلى الزوايا', 'الرأس مرن يصل إلى الزوايا'),
    (20116, 'تتحول إلى سلم منزلي، 2 في 1', 'تتحول إلى سلم منزلي');
  foreach v_pid in array array[5591, 12476, 14113, 18559, 18862, 20116, 21508, 21586, 21879, 23044] loop
    select b.listing_id, a.content || jsonb_build_object('category', coalesce(a.content->>'category', b.category)) into lid, c
      from public.brain_listings b
      join public.brain_product_analysis a on (a.run_id, a.store_code, a.product_id, a.variation_id) = (b.run_id, b.store_code, b.taager_product_id, b.taager_variant_id)
            and a.owner_decision = 'approved'
     where b.store_code = 'sa' and b.taager_product_id = v_pid and b.paused is null;
    if lid is null then raise notice 's18 sa figures 2: product % not here, skipped', v_pid; continue; end if;
    for r in select * from s18_fx where s18_fx.pid = v_pid loop
      if position(r.old in c::text) = 0 then raise exception 's18 sa figures 2: "%" not on %', r.old, v_pid; end if;
      c := replace(c::text, r.old, r.new)::jsonb;
    end loop;
    c := jsonb_set(c, '{specs}', (select coalesce(jsonb_agg(e order by o), '[]'::jsonb) from jsonb_array_elements(coalesce(c->'specs', '[]')) with ordinality s(e, o)
          where not ((v_pid = 18862 and e->>'value' = '5 لترات') or (v_pid = 12476 and e->>'value' = '134 سم'))));
    c := jsonb_set(c, '{faq}', (select coalesce(jsonb_agg(e order by o), '[]'::jsonb) from jsonb_array_elements(coalesce(c->'faq', '[]')) with ordinality s(e, o)
          where not ((v_pid = 14113 and e->>'q' = 'ما معنى 2 في 1 في هذه المكنسة؟') or (v_pid = 12476 and e->>'a' like '%134%'))));
    if v_pid not in (21879) then
      n := coalesce((public.brain_revise_page_core('sa', lid, c)->>'updated')::int, 0);
      if n <> 1 then raise exception 's18 sa figures 2: % not revised', v_pid; end if;
    end if;
    update public.brain_listings b
       set extras = b.extras || jsonb_build_object('figures_ok',
             (select to_jsonb(array(select distinct x from unnest(array(select jsonb_array_elements_text(coalesce(b.extras->'figures_ok', '[]'::jsonb))::numeric)
                                                                   || case v_pid when 21879 then array[3]::numeric[] when 21586 then array[4]::numeric[] else array[]::numeric[] end) x order by x))))
     where b.store_code = 'sa' and b.listing_id = lid and v_pid in (21879, 21586);
    if (select category from public.brain_listings where store_code = 'sa' and listing_id = lid) is null then
      raise exception 's18 sa figures 2: % lost its section', v_pid;
    end if;
  end loop;
end $$;
