-- Session 19 (22 Dec 2026), Saudi: five products came back after "add all". Their pairs were looked at side by side:
-- the camping set (cloth table with cup holes) is none of the slatted-table sets, chairs or house tables, and the
-- Denx cooler DX2539 is neither the Denx DX2538 nor the STOOF cooler. The rail's picture shows the rail with all 4 sockets.
insert into public.store_duplicate_reviews (store_code, listing_a, listing_b, verdict, reason, reviewed_at)
select 'sa', least(a.listing_id, b.listing_id), greatest(a.listing_id, b.listing_id), 'different',
       'Looked at side by side on 22 Dec 2026 (session 19): different products', now()
  from (values ('SA030103JLD299','SA0301010RW099'), ('SA030103JLD299','SA030103KUE599'), ('SA030103JLD299','SA030101ZX0099'),
               ('SA030103JLD299','SA0302022TABLE09'), ('SA030103JLD299','SA030103KEY499'),
               ('SA030302OG0002','SA030302NXB399'), ('SA030302OG0002','SA030302GW0002')) as p(x, y)
  join public.brain_listings a on a.store_code = 'sa' and a.sku = p.x
  join public.brain_listings b on b.store_code = 'sa' and b.sku = p.y
on conflict do nothing;
update public.brain_listings set extras = extras || jsonb_build_object('bundle_picture_ok', media->0->>'id')
 where store_code = 'sa' and sku = 'SA010MAGRA0099B' and media->0->>'id' = '17f8332a-a51c-43f0-85af-cb78a9ca09e2.jpg';
do $$ begin
  if exists (select 1 from public.store_twin_candidates('sa')) then raise exception 'pairs left'; end if;
end $$;
