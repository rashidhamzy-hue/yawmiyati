-- Session 18 (21 Dec 2026): the Saudi rerun's integrity step counted 8 pages with a figure Taager's data does not give
-- and 1 with a feminine verb. Each such figure leaves the wording (or its spec row / FAQ entry goes); the verb takes the
-- general form. Pages change only through brain_revise_page_core.
do $$
declare
  l uuid; r record; p jsonb; n int;
  ids uuid[] := array['ad8d5831-1441-4b83-87ac-7c5f0b707749', '01261f6e-3aed-4166-b11e-4423745934ef',
    '35f29844-52f2-41ee-b01b-312aa16f2a0b', 'c088af1a-9a5a-4928-a5aa-09d08a82500b', '326cf241-182d-4d54-b937-b76cdd3bf3cb',
    'cd1c515f-3ee1-42ee-8ac8-45d05bdeb183', '7bebeb48-992a-4f4c-b6b8-48a4b7eb2198', '69f503ba-33a3-4f4f-832f-19c5e573bc1c',
    '7185f7d1-a23f-4289-8c77-f410f3c586df']::uuid[];
begin
  create temp table s18_fix(listing uuid, old text, new text) on commit drop;
  insert into s18_fix values
    ('ad8d5831-1441-4b83-87ac-7c5f0b707749', '3 طرق تشغيل: حساس حركة وجهاز تحكم وتشغيل تلقائي', 'يعمل بحساس حركة وجهاز تحكم وتشغيل تلقائي'),
    ('01261f6e-3aed-4166-b11e-4423745934ef', 'عجلات دوارة لاصقة بزاوية 360 درجة', 'عجلات دوارة لاصقة'),
    ('01261f6e-3aed-4166-b11e-4423745934ef', 'تدور بزاوية 360 درجة', 'تدور في كل اتجاه'),
    ('35f29844-52f2-41ee-b01b-312aa16f2a0b', 'موزع مياه بتدفق شلال 360 درجة', 'موزع مياه دوّار بتدفق شلال'),
    ('c088af1a-9a5a-4928-a5aa-09d08a82500b', 'بخزان ماء كبير يعمل حتى 8 ساعات قبل إعادة التعبئة', 'بخزان ماء كبير يطيل التشغيل قبل إعادة التعبئة'),
    ('c088af1a-9a5a-4928-a5aa-09d08a82500b', 'خزان ماء سعته 20 لترًا يعمل حتى 8 ساعات قبل إعادة التعبئة', 'خزان ماء سعته 20 لترًا'),
    ('c088af1a-9a5a-4928-a5aa-09d08a82500b', 'بخزان سعته 20 لترًا يعمل حتى 8 ساعات.', 'بخزان سعته 20 لترًا.'),
    ('326cf241-182d-4d54-b937-b76cdd3bf3cb', 'يُطوى حتى يصبح بحجم 22 × 14 سم تقريبًا، فلا', 'يُطوى فيصغر حجمه، فلا'),
    ('326cf241-182d-4d54-b937-b76cdd3bf3cb', 'يُطوى حتى 22 × 14 سم تقريبًا ووزنه نحو 1600 غرام', 'يُطوى فيصغر حجمه'),
    ('cd1c515f-3ee1-42ee-8ac8-45d05bdeb183', 'وعاء طهي كهربائي 2 في 1 من دينكس', 'وعاء طهي كهربائي من دينكس'),
    ('7bebeb48-992a-4f4c-b6b8-48a4b7eb2198', 'لُفّي القلم', 'لُفّ القلم'),
    ('69f503ba-33a3-4f4f-832f-19c5e573bc1c', 'تتسع من 3 إلى 6 أشخاص', 'تُفتح تلقائيًا وتناسب العائلة في الرحلات'),
    ('7185f7d1-a23f-4289-8c77-f410f3c586df', 'مع مستشعر حركة و3 أوضاع', 'مع مستشعر حركة'),
    ('7185f7d1-a23f-4289-8c77-f410f3c586df', '3 أوضاع للإضاءة', 'عدة أوضاع للإضاءة');
  foreach l in array ids loop
    select page into p from public.brain_listings where store_code = 'sa' and listing_id = l;
    -- A database without the live Saudi pages (CI) has nothing to fix.
    if p is null then raise notice 's18 figures: listing % not here, skipped', l; continue; end if;
    for r in select * from s18_fix where listing = l loop
      if position(r.old in p::text) = 0 then raise exception 's18 figures: "%" not on %', r.old, l; end if;
      p := replace(p::text, r.old, r.new)::jsonb;
    end loop;
    -- Spec rows and an FAQ entry that only state a figure Taager's data does not give.
    p := jsonb_set(p, '{specs}', (select coalesce(jsonb_agg(e order by o), '[]'::jsonb) from jsonb_array_elements(coalesce(p->'specs', '[]')) with ordinality s(e, o)
          where not ((l = '01261f6e-3aed-4166-b11e-4423745934ef' and e->>'label' = 'زاوية الدوران')
                  or (l = '326cf241-182d-4d54-b937-b76cdd3bf3cb' and e->>'label' in ('الوزن', 'الحجم عند الطي', 'الحجم عند الفرد'))
                  or (l = '69f503ba-33a3-4f4f-832f-19c5e573bc1c' and e->>'label' = 'السعة')
                  or (l = '7185f7d1-a23f-4289-8c77-f410f3c586df' and e->>'label' = 'أوضاع الإضاءة'))));
    if l in ('c088af1a-9a5a-4928-a5aa-09d08a82500b', '326cf241-182d-4d54-b937-b76cdd3bf3cb') then
      p := jsonb_set(p, '{faq}', (select coalesce(jsonb_agg(e order by o), '[]'::jsonb) from jsonb_array_elements(p->'faq') with ordinality s(e, o)
            where e->>'q' not in ('كم ساعة يعمل بعد تعبئة الخزان؟', 'كم تقريبًا يستغرق التجفيف؟')));
    end if;
    n := coalesce((public.brain_revise_page_core('sa', l, p)->>'updated')::int, 0);
    if n <> 1 then raise exception 's18 figures: % not revised', l; end if;
  end loop;
end $$;
