-- Rollback-only test for 20261211200000_rules_take_off_broken_offers.sql and 20261211160000_offers_by_rules.sql.
-- Safe standing offers are approved by the rules (on by default); one with a problem waits; with the switch off nothing
-- is approved; only a member flips the switch; our sets can be taken off by the loop; live sets list their pieces' titles.
begin;
-- Pretend data only (29 Dec 2026): the invented products count as having an approved first picture, as every real product on sale has.
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; res jsonb; l uuid; l2 uuid; good uuid; thin uuid; s uuid; ok boolean;
  fin jsonb := '{"price":100,"originalPrice":77,"profit":23,"tieredPricing":[{"quantity":2,"price":195,"profit":45},{"quantity":3,"price":290,"profit":65}]}';
  img text := 'https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg';
begin
 select user_id into u from public.dashboard_members where store_code = 'ae' limit 1;
 if u is null then raise exception 'No staging owner'; end if;
 insert into public.brain_runs(store_code, stage, status) values ('ae', 'review', 'awaiting_review') returning id into r;
 insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials) values
  ('ae', 'OBR1', 900000801, 0, 'product', 'a', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img))), fin),
  ('ae', 'OBR2', 900000802, 0, 'product', 'b', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array(img),'financials',jsonb_build_object('discounts',jsonb_build_array(jsonb_build_object('type','second_placement','price',95,'profit',25))))), fin);
 insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
  (r, 'ae', 900000801, 0, 'a', 'single', 'selected', 8, '{"state":"priced","price_minor":14900}',
   '{"title":"جهاز تدليك القدم","description":"وصف.","image_alt":["صورة"],"category":"home","seo":{"slug":"obr-foot"},"issues":[]}'::jsonb, 'approved'),
  (r, 'ae', 900000802, 0, 'b', 'single', 'selected', 7, '{"state":"priced","price_minor":14900}',
   '{"title":"ساعة حائط رقمية بإضاءة ليلية","description":"وصف.","image_alt":["صورة"],"category":"home","seo":{"slug":"obr-clock"},"issues":[]}'::jsonb, 'approved');
 perform set_config('request.jwt.claim.sub', u::text, true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
 res := public.brain_publish_approved('ae', r);
 if (res->>'published')::int <> 2 then raise exception 'publish %', res; end if;
 perform public.brain_set_release('ae', true);
 select listing_id into l from public.brain_listings where store_code = 'ae' and sku = 'OBR1';
 select listing_id into l2 from public.brain_listings where store_code = 'ae' and sku = 'OBR2';
 if not public.brain_offers_by_rules('ae') then raise exception 'offers by the rules should be on by default'; end if;

 res := public.brain_offers_save_core('ae', jsonb_build_array(
   jsonb_build_object('kind', 'quantity', 'listing_id', l, 'quantity', 2, 'price_minor', 25900),
   jsonb_build_object('kind', 'quantity', 'listing_id', l, 'quantity', 3, 'price_minor', 44000),
   jsonb_build_object('kind', 'bundle', 'slug', 'pair-relax-2', 'title', 'وقت الاسترخاء', 'price_minor', 26900, 'meta', jsonb_build_object('theme', 'pair'),
     'items', jsonb_build_array(jsonb_build_object('listing_id', l, 'quantity', 1), jsonb_build_object('listing_id', l2, 'quantity', 1)))));
 select id into good from public.store_offers where store_code = 'ae' and listing_id = l and quantity = 2;
 select id into thin from public.store_offers where store_code = 'ae' and listing_id = l and quantity = 3;
 select id into s from public.store_offers where store_code = 'ae' and slug = 'pair-relax-2';

 -- The loop's view of our sets: piece titles as published.
 if not (public.brain_live_sets('ae') @> jsonb_build_array(jsonb_build_object('id', s, 'theme', 'pair', 'pieces', jsonb_build_array('جهاز تدليك القدم', 'ساعة حائط رقمية بإضاءة ليلية')))) then
   raise exception 'live sets: %', public.brain_live_sets('ae'); end if;
 -- The loop takes the set off (its clock does not belong with a massager); only sets can be taken off this way.
 if public.brain_offers_retire('ae', array[s, good], 'a piece does not belong to the set''s theme') <> 1 then raise exception 'retire should touch the set only'; end if;
 if (select status from public.store_offers where id = s) <> 'rejected' or (select decided_via from public.store_offers where id = s) <> 'rules' then raise exception 'set not taken off'; end if;

 -- Off: nothing is approved.
 perform public.brain_set_offers_by_rules('ae', false);
 update public.brain_settings set autopilot_enabled = false where store_code = 'ae';
 if (public.brain_offers_apply_rules('ae')->>'enabled')::boolean then raise exception 'acted while off'; end if;
 if (select status from public.store_offers where id = good) <> 'proposed' then raise exception 'approved while off'; end if;

 -- On: the safe deal goes live by the rules; the 3-piece deal saving under 5% is refused by them (20261211170000):
 -- nothing waits for the owner because of its own numbers.
 perform public.brain_set_offers_by_rules('ae', true);
 res := public.brain_offers_apply_rules('ae');
 if res->>'via' <> 'rules' or (res->>'approved')::int <> 1 or (res->>'refused')::int <> 1 then raise exception 'by rules %', res; end if;
 if (select status from public.store_offers where id = good) <> 'approved' or (select decided_via from public.store_offers where id = good) <> 'rules' then raise exception 'safe deal not approved'; end if;
 if (select status from public.store_offers where id = thin) <> 'rejected' then raise exception 'unsafe deal not refused'; end if;
 -- A proposal waiting on the product's state (here: the product taken off the store) is left as it is.
 update public.store_offers set status = 'proposed', decided_via = null where id = thin;
 update public.country_listings set status = 'draft' where id = l;
 res := public.brain_offers_apply_rules('ae');
 if (select status from public.store_offers where id = thin) <> 'proposed' then raise exception 'waiting-on-product proposal touched: %', res; end if;
 update public.country_listings set status = 'published' where id = l;

 -- A live offer whose own numbers broke is taken off by the rules (20261211200000): here a step of 3
 -- that costs more than three singles. A live deal that only waits for its product stays live.
 update public.store_offers set price_minor = 99900, status = 'approved', decided_at = now() where id = thin; s := thin;
 res := public.brain_offers_apply_rules('ae');
 if (res->>'taken_off')::int <> 1 or (select status from public.store_offers where id = s) <> 'rejected' or (select decided_via from public.store_offers where id = s) <> 'rules' then
   raise exception 'broken live offer not taken off: % %', res, (select problem from public.store_offer_state('ae') where id = s); end if;
 if not exists (select 1 from public.brain_autopilot_log where store_code = 'ae' and ref = s::text and detail->>'what' = 'offer_taken_off_by_rules') then raise exception 'not logged'; end if;
 update public.country_listings set status = 'draft' where id = l;
 res := public.brain_offers_apply_rules('ae');
 if (res->>'taken_off')::int <> 0 or (select status from public.store_offers where id = good) <> 'approved' then raise exception 'waiting live deal taken off: %', res; end if;
 update public.country_listings set status = 'published' where id = l;

 -- Only a member flips the switch; the loop's functions are service-role only.
 perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000999', true);
 perform set_config('request.jwt.claims', jsonb_build_object('sub', '00000000-0000-4000-8000-000000000999', 'role', 'authenticated')::text, true);
 begin perform public.brain_set_offers_by_rules('ae', false); ok := false; exception when others then ok := true; end;
 if not ok then raise exception 'non-member flipped the switch'; end if;
 if has_function_privilege('authenticated', 'public.brain_offers_apply_rules(text)', 'execute')
    or has_function_privilege('authenticated', 'public.brain_offers_retire(text, uuid[], text)', 'execute')
    or has_function_privilege('anon', 'public.brain_live_sets(text)', 'execute') then raise exception 'privileges'; end if;
end $$;
rollback;
