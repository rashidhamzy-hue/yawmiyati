-- Session 16 (15 Dec 2026): the leg massager set (Saudi, product 18976) lost extras.bundle_picture_ok when its page
-- was revised in 20261218119100 (the revision rewrote the set's pieces). Its main picture was looked at full size
-- again: the studio picture shows both pieces (the grey leg massager and the green neck-and-shoulder massager) on white.
update public.brain_listings b
   set extras = coalesce(b.extras, '{}'::jsonb) || jsonb_build_object('bundle_picture_ok', b.media->0->>'id'), updated_at = now()
 where b.store_code = 'sa' and b.listing_id = '18847bb8-b21f-4873-a3ec-e371f0a4e75b'
   and b.media->0->>'id' = 'studio-ab972ffa-89b2-455b-a3ec-92f0a66ebe15.jpg';
do $$ begin
  if (public.store_picture_check('sa')->>'unapproved')::int <> 0 then raise exception 'sa still has unapproved pictures'; end if;
end $$;
