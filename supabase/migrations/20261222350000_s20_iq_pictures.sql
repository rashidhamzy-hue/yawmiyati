-- Session 20 (22 Dec 2026), Iraq pass: build 0b715e27 published 10 products. Each keeps only the Taager photos looked at at
-- full size, the approved one first (owner's picture rule of 15 Dec and fill-week rule 2: a clean photo first, else Taager's
-- photo with text that makes no medical, "original", price, discount or warranty claim).
do $$
declare r record; n integer; done integer := 0;
begin
  for r in select * from (values
    (9177,  'overlay', array['03ea597a-c52e-4a22-9e27-390f1980f526.jpg']),
    (14728, 'clean',   array['dd5b56da-0478-4cf8-af3f-35082867fad9.jpeg','8b22c160-13fa-4bc0-83a7-df69e505ca72.jpeg']),
    (16026, 'clean',   array['db20d6e5-92cd-4276-85c3-dbba1a11fa63.jpg']),
    (17916, 'overlay', array['6dec2bf4-4c7b-4e73-b879-434153c6112d.jpg','0229824d-1477-4764-9b00-5655ff9b2fe7.jpg']),
    (19425, 'clean',   array['7e437ff3-f9d2-43b0-8575-9ce908432ea2.jpg']),
    (19478, 'clean',   array['44fe9f67-aa9c-4d8c-8b12-4401d5f00a80.jpg','c1d3323f-8425-414d-9a81-d826a9f9dc94.jpg']),
    (19599, 'clean',   array['d421e839-6f4b-4316-a7f3-37d634976eba.jpg']),
    (19859, 'clean',   array['cd2f714c-bef5-4e72-ab2a-eb97302935c1.webp']),
    (20654, 'clean',   array['29971db1-b734-4058-86eb-95002b063376.jpg','028a8f72-201d-4096-a446-998dac72b9c2.png']),
    (20664, 'overlay', array['aaef8895-9e3f-4d3b-9c3c-fb936b90aea5.webp','4ecf0f40-2f6c-4bcc-b3aa-3b4f7a921ceb.webp','01c55d69-3311-45db-953c-6617e47dd9bf.webp'])
  ) as t(pid, kind, pics) loop
    update public.brain_listings b
       set media = (select jsonb_agg(m order by array_position(r.pics, m->>'id'))
                      from jsonb_array_elements(b.media) m where m->>'id' = any(r.pics)),
           extras = coalesce(b.extras, '{}'::jsonb)
                    || jsonb_build_object('pictures_pinned', true, 'main_picture_ok', r.pics[1],
                         'gallery_ok', to_jsonb(r.pics), 'section_ok', b.category,
                         'main_picture_s20', jsonb_build_object('kind', r.kind, 'was_hidden', b.paused, 'at', now())),
           paused = case when b.paused->>'kind' = 'main_picture' then null else b.paused end, updated_at = now()
     where b.store_code = 'iq' and b.taager_product_id = r.pid
       and (select count(*) from jsonb_array_elements(b.media) m where m->>'id' = any(r.pics)) = cardinality(r.pics);
    get diagnostics n = row_count;
    if n = 0 then raise notice 's20 iq: product % not updated', r.pid; end if;
    done := done + n;
  end loop;
  raise notice 's20 iq: % listings', done;
end $$;

select public.brain_daily_rerun('iq');
