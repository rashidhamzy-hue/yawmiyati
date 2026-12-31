-- Messages to customers, prepared and off (20270121090000): only with the first tick, at most two in 30 days, never at night in her country,
-- each with a stop. Invented people, moved clocks. Rolled back.
begin;
-- One invented product on sale in the kitchen section (the recall test's way).
create function pg_temp.picture_approved() returns trigger language plpgsql as $$ begin new.extras := coalesce(new.extras, '{}'::jsonb) || jsonb_build_object('main_picture_ok', new.media->0->>'id'); return new; end $$;
create trigger a_test_picture_approved before insert or update of media on public.brain_listings for each row execute function pg_temp.picture_approved();
do $$
declare u uuid; r uuid; fin jsonb := '{"price":140,"originalPrice":77,"profit":63}';
begin
  select user_id into u from public.dashboard_members group by user_id having count(*) = 5 limit 1;
  perform set_config('request.jwt.claim.sub', u::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
  insert into public.brain_runs(store_code, stage, status) values ('sa', 'review', 'awaiting_review') returning id into r;
  insert into public.taager_catalog(market, sku, product_id, variant_id, item_type, name, listing, detail, financials, synced_at) values
    ('sa', 'AREMIND1', 900000911, 0, 'product', 'p1', jsonb_build_object('financials', fin), jsonb_build_object('variant', jsonb_build_object('images', jsonb_build_array('https://media.taager.com/11111111-2222-3333-4444-555555555555.jpg'))), fin, now());
  insert into public.brain_product_analysis(run_id, store_code, product_id, variation_id, title, offer_kind, stage, score, decision, content, owner_decision) values
    (r, 'sa', 900000911, 0, 'p1', 'single', 'selected', 9, '{"state":"priced","price_minor":14900}', '{"title":"صابون سائل لليدين","description":"وصف.","image_alt":["صورة"],"category":"kitchen","seo":{"slug":"aremind-item-1"},"issues":[]}'::jsonb, 'approved');
  perform public.brain_publish_approved('sa', r);
end $$;
do $$
declare box text := 'v1.0a1b2c3d.' || repeat('A', 16) || '.' || repeat('b', 60); mbox text := 'v1.0a1b2c3d.' || repeat('M', 16) || '.' || repeat('m', 40);
  a text := repeat('a', 64); b text := repeat('b', 64); c text := repeat('c', 64); slug text := 'aremind-item-1-900000911'; v jsonb; u uuid; n integer; i integer; tok uuid; ids uuid[];
  offers jsonb := '[{"kind":"offers","version":1,"wording":"I agree to offers by message, version one."}]'; ads jsonb := '[{"kind":"ads","version":1,"wording":"I agree to a hashed list for ads, version one."}]';
  -- Wednesday 6 January 2027. Noon in Riyadh is 09:00 UTC; 23:00 in Riyadh is 20:00 UTC.
  noon timestamptz := '2027-01-06 09:00+00'; night timestamptz := '2027-01-06 20:00+00';
begin
  -- a: first tick, four delivered orders. b: only the second tick. c: no tick. Each delivered 4 days before "noon".
  for i in 1..6 loop
    insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, region, connector_order_id, created_at)
    values ('sa', 'SA-980000' || i, gen_random_uuid(), 'sent', 'allow', 9000, 1000, 10000, jsonb_build_array(jsonb_build_object('sku', 'AREMIND1', 'slug', slug, 'quantity', 1)), case when i <= 4 then a when i = 5 then b else c end, repeat(i::text, 64), 'Riyadh', 980000 + i, noon - interval '8 days');
    insert into public.order_tracking(store_code, woo_order_id, order_number, status, placed_at, modified_at, delivered_at, phone_hash)
    values ('sa', 980000 + i, (980000 + i)::text, 'delivered', noon - interval '8 days', noon - interval '4 days', noon - interval '4 days', case when i <= 4 then a when i = 5 then b else c end);
  end loop;
  perform public.customer_record_keep('sa', a, 'SA-9800001', box, mbox, offers, noon - interval '8 days');
  perform public.customer_record_keep('sa', b, 'SA-9800005', box, mbox, ads, noon - interval '8 days');
  perform public.customer_record_keep('sa', c, 'SA-9800006', box, null, '[]', noon - interval '8 days');
  if (select count(*) from public.customer_consents) <> 2 then raise exception 'the test''s people were not kept'; end if;

  -- Off, as applied: nothing is planned, nothing is handed out, a product that came back makes no message.
  if (select enabled from public.reminder_rule) then raise exception 'messages are on after the migration'; end if;
  if public.customer_reminders_plan('sa', noon) <> '{"state":"off"}' or public.customer_reminder_back('sa', slug, noon) <> 0 or exists (select 1 from public.customer_reminders) or exists (select 1 from public.customer_reminders_due('sa', 50, noon)) then raise exception 'something was planned while off'; end if;
  if has_function_privilege('anon', 'public.customer_reminders_due(text,integer,timestamptz)', 'execute') or has_function_privilege('authenticated', 'public.customer_reminder_claim(uuid,timestamptz)', 'execute')
     or has_function_privilege('anon', 'public.customer_reminder_stop(uuid,timestamptz)', 'execute') or has_table_privilege('authenticated', 'public.customer_reminders', 'select') then raise exception 'open to visitors'; end if;
  begin update public.reminder_rule set per_month = 3 where id; raise exception 'three a month allowed'; exception when check_violation then null; end;

  -- On (only inside this test). Planned: one "after delivery" per delivered order of the customer with the FIRST tick. Nobody else.
  update public.reminder_rule set enabled = true where id;
  v := public.customer_reminders_plan('sa', noon);
  if (v->>'after_delivery')::integer <> 4 or exists (select 1 from public.customer_reminders m where m.phone_hash <> a) then raise exception 'planned: %', v; end if;
  if (public.customer_reminders_plan('sa', noon)->>'after_delivery')::integer <> 0 then raise exception 'the same order planned twice'; end if;
  if public.customer_reminder_back('sa', slug, noon) <> 1 or public.customer_reminder_back('sa', slug, noon) <> 0 or public.customer_reminder_back('sa', 'no-such-product', noon) <> 0 then raise exception 'a product that came back'; end if;

  -- Never at night in her country: at 23:00 in Riyadh nothing is due and nothing can be claimed. At noon all five wait.
  if exists (select 1 from public.customer_reminders_due('sa', 50, night)) then raise exception 'a message at night'; end if;
  select array_agg(d.id order by d.id) into ids from public.customer_reminders_due('sa', 50, noon) d;
  if array_length(ids, 1) <> 5 then raise exception 'due at noon: %', array_length(ids, 1); end if;
  if public.customer_reminder_claim(ids[1], night) then raise exception 'claimed at night'; end if;
  if public.reminder_hour_open('sa', '2027-01-06 05:59+00') or not public.reminder_hour_open('sa', '2027-01-06 06:00+00') or public.reminder_hour_open('sa', '2027-01-06 17:00+00') then raise exception 'Riyadh hours 09:00 to 20:00'; end if;
  -- The UAE: 09:00 to 18:00 (Cabinet Resolution 56 of 2024, article 5). Dubai is UTC+4.
  if public.reminder_hour_open('ae', '2027-01-06 04:59+00') or not public.reminder_hour_open('ae', '2027-01-06 13:59+00') or public.reminder_hour_open('ae', '2027-01-06 14:00+00') then raise exception 'Dubai hours 09:00 to 18:00'; end if;
  -- Egypt: not on Friday or Saturday, whatever the hour. 8 January 2027 is a Friday.
  if public.reminder_hour_open('eg', '2027-01-08 10:00+00') or public.reminder_hour_open('eg', '2027-01-09 10:00+00') or not public.reminder_hour_open('eg', '2027-01-10 10:00+00') then raise exception 'Egypt''s closed days'; end if;

  -- At most two in 30 days: the third claim is refused, and nothing more is due for her.
  if not public.customer_reminder_claim(ids[1], noon) or not public.customer_reminder_claim(ids[2], noon) then raise exception 'the first two'; end if;
  if public.customer_reminder_claim(ids[3], noon) or public.customer_reminder_claim(ids[1], noon) then raise exception 'a third message in the month, or one message twice'; end if;
  if exists (select 1 from public.customer_reminders_due('sa', 50, noon + interval '1 day')) then raise exception 'due after two this month'; end if;
  -- For the refill rule the invented soap gets a small price, as such products have (test only).
  update public.brain_listings l set price_minor = 1900 where l.store_code = 'sa' and l.sku = 'AREMIND1';
  -- 31 days later the month is over, but what waited two weeks is dropped by the plan: no old message arrives late.
  v := public.customer_reminders_plan('sa', noon + interval '31 days');
  if (v->>'dropped')::integer <> 3 or exists (select 1 from public.customer_reminders m where m.state = 'waiting' and m.kind <> 'refill') then raise exception 'late messages: %', v; end if;
  -- The refill reminder: soap is a product people buy again; delivered 35 days ago, so one reminder is planned, once, for the customer with the tick.
  if (v->>'refill')::integer <> 1 or (select count(*) from public.customer_reminders m where m.kind = 'refill' and m.phone_hash = a and m.about = slug) <> 1 or exists (select 1 from public.customer_reminders m where m.kind = 'refill' and m.phone_hash <> a) then raise exception 'the refill reminder: %', v; end if;
  if (public.customer_reminders_plan('sa', noon + interval '31 days')->>'refill')::integer <> 0 then raise exception 'a second refill reminder for the same product'; end if;

  -- The stop link: her tick for messages ends, what waits is dropped, nothing is due; a wrong link does nothing.
  update public.customer_reminders m set state = 'waiting', ended_at = null, dropped_why = null, made_at = noon + interval '31 days' where m.id = ids[3];
  select m.stop_token into tok from public.customer_reminders m where m.id = ids[1];
  if public.customer_reminder_stop(gen_random_uuid(), noon + interval '31 days') then raise exception 'a wrong stop link worked'; end if;
  if not public.customer_reminder_stop(tok, noon + interval '31 days') then raise exception 'the stop link'; end if;
  if (select c.ended_why from public.customer_consents c where c.phone_hash = a and c.kind = 'offers') is distinct from 'stop_link' or (select r.marketing_box from public.customer_records r where r.phone_hash = a) is not null
     or exists (select 1 from public.customer_reminders m where m.phone_hash = a and m.state = 'waiting') or (select m.dropped_why from public.customer_reminders m where m.id = ids[3]) is distinct from 'stopped' then raise exception 'after the stop'; end if;
  if (public.customer_reminders_plan('sa', noon + interval '31 days')->>'after_delivery')::integer <> 0 or public.customer_reminder_back('sa', slug, noon + interval '40 days') <> 0 then raise exception 'planned after the stop'; end if;
  -- The other customer's second tick was not touched by her stop.
  if (select c.ended_at from public.customer_consents c where c.phone_hash = b) is not null then raise exception 'another customer''s tick ended'; end if;

  -- A product from a private section is never named in a message; a product off sale neither.
  update public.brain_listings l set category = 'wellness' where l.store_code = 'sa' and l.sku = 'AREMIND1';
  if public.customer_reminder_product('sa', slug) then raise exception 'a private section in a message'; end if;

  -- The owner sees figures only; a stranger nothing. Nothing here reaches outside the database.
  perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true), set_config('request.jwt.claims', '{"role":"authenticated"}', true);
  begin perform public.owner_customer_reminders(); raise exception 'a stranger read the figures'; exception when insufficient_privilege then null; end;
  select user_id into u from public.dashboard_members group by user_id having count(*) = 5 limit 1;
  perform set_config('request.jwt.claim.sub', u::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
  v := public.owner_customer_reminders();
  if not (v->>'enabled')::boolean or (v->>'per_month')::integer <> 2 or v::text ~ '[0-9a-f]{64}' or not exists (select 1 from jsonb_array_elements(v->'stores') x where x->>'store' = 'sa' and x->>'hours' = '9:00 to 20:00') then raise exception 'the owner''s figures: %', v; end if;
  if exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname ~ '^(customer_reminder|reminder_)' and pg_get_functiondef(p.oid) ~* 'http|pg_net|dblink|cron\.|pg_notify|vault') then raise exception 'a message function reaches outside the database'; end if;
end $$;
rollback;
