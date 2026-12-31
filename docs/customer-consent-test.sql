-- The consent boxes (20270119100000): two empty boxes store nothing of the marketing layer; a tick is one dated row with its exact sentence; a marketing
-- box never stands without a tick. Invented people. Rolled back.
begin;
insert into public.store_orders(store_code, order_number, event_id, status, gate_action, subtotal_minor, delivery_minor, total_minor, items, phone_hash, basket_hash, region)
values ('sa', 'SA-9200001', gen_random_uuid(), 'received', 'allow', 9000, 1000, 10000, '[]', repeat('a', 64), repeat('1', 64), 'Riyadh'),
       ('sa', 'SA-9200002', gen_random_uuid(), 'received', 'allow', 9000, 1000, 10000, '[]', repeat('a', 64), repeat('2', 64), 'Riyadh'),
       ('sa', 'SA-9200003', gen_random_uuid(), 'received', 'allow', 9000, 1000, 10000, '[]', repeat('b', 64), repeat('3', 64), 'Riyadh');
do $$
declare box text := 'v1.0a1b2c3d.' || repeat('A', 16) || '.' || repeat('b', 60); mbox text := 'v1.0a1b2c3d.' || repeat('M', 16) || '.' || repeat('m', 40); a text := repeat('a', 64); b text := repeat('b', 64);
  w1 text := 'I agree to receive offers by message, version one.'; w2 text := 'I agree to receive offers by message, version two.'; wa text := 'I agree to a hashed list for ads, version one.';
  t0 timestamptz := now() - interval '10 days'; r record; v jsonb;
begin
  -- Both boxes empty: no row, no marketing box, even when a caller sends a box without a tick.
  v := public.customer_record_keep('sa', b, 'SA-9200003', box, mbox, '[]');
  if v->>'kept' <> 'true' or (v->>'ticks')::integer <> 0 then raise exception 'empty boxes: %', v; end if;
  if exists (select 1 from public.customer_consents k where k.phone_hash = b) or (select c.marketing_box from public.customer_records c where c.phone_hash = b) is not null then raise exception 'two empty boxes stored something of the marketing layer'; end if;
  perform public.customer_record_keep('sa', b, 'SA-9200003', box);
  if (select c.marketing_box from public.customer_records c where c.phone_hash = b) is not null or exists (select 1 from public.customer_consents k where k.phone_hash = b) then raise exception 'defaults stored something'; end if;

  -- One tick: one row with the date, the sentence, the version, the store and the order; the other box stays empty.
  perform public.customer_record_keep('sa', a, 'SA-9200001', box, mbox, jsonb_build_array(jsonb_build_object('kind', 'offers', 'version', 1, 'wording', w1)), t0);
  select * into r from public.customer_consents k where k.phone_hash = a;
  if (select count(*) from public.customer_consents k where k.phone_hash = a) <> 1 or r.kind <> 'offers' or r.version <> 1 or r.wording <> w1 or r.given_at <> t0 or r.store_code <> 'sa' or r.order_number <> 'SA-9200001' or r.ended_at is not null then raise exception 'one tick: %', r; end if;
  if (select c.marketing_box from public.customer_records c where c.phone_hash = a) <> mbox then raise exception 'the marketing box of a tick'; end if;
  -- A later order with empty boxes takes nothing back and adds nothing; the first date stays.
  perform public.customer_record_keep('sa', a, 'SA-9200002', box, null, '[]');
  if (select count(*) from public.customer_consents k where k.phone_hash = a and k.ended_at is null and k.given_at = t0) <> 1 or (select c.marketing_box from public.customer_records c where c.phone_hash = a) <> mbox then raise exception 'an empty box is not a withdrawal'; end if;
  -- The same tick again: still one row. The second box: a second row.
  perform public.customer_record_keep('sa', a, 'SA-9200002', box, mbox, jsonb_build_array(jsonb_build_object('kind', 'offers', 'version', 1, 'wording', w1), jsonb_build_object('kind', 'ads', 'version', 1, 'wording', wa)));
  if (select count(*) from public.customer_consents k where k.phone_hash = a) <> 2 or (select k.given_at from public.customer_consents k where k.phone_hash = a and k.kind = 'offers') <> t0 then raise exception 'the same tick twice'; end if;
  -- A new version of the sentence: the old row ends as "renewed", the new one stands.
  perform public.customer_record_keep('sa', a, 'SA-9200002', box, mbox, jsonb_build_array(jsonb_build_object('kind', 'offers', 'version', 2, 'wording', w2)));
  if (select count(*) from public.customer_consents k where k.phone_hash = a and k.kind = 'offers') <> 2 or not exists (select 1 from public.customer_consents k where k.phone_hash = a and k.version = 1 and k.kind = 'offers' and k.ended_why = 'renewed')
     or not exists (select 1 from public.customer_consents k where k.phone_hash = a and k.version = 2 and k.wording = w2 and k.ended_at is null) then raise exception 'a new version'; end if;
  -- Refused: an unknown kind, a sentence too short to be one, more than two ticks, an order that is not hers.
  begin perform public.customer_record_keep('sa', a, 'SA-9200002', box, mbox, '[{"kind":"profile","version":1,"wording":"something that is long enough to pass"}]'); raise exception 'unknown kind'; exception when check_violation then null; end;
  begin perform public.customer_record_keep('sa', a, 'SA-9200002', box, mbox, '[{"kind":"ads","version":1,"wording":"x"}]'); raise exception 'no sentence'; exception when check_violation then null; end;
  begin perform public.customer_record_keep('sa', a, 'SA-9200002', box, mbox, '[{},{},{}]'); raise exception 'three ticks'; exception when invalid_parameter_value then null; end;
  if public.customer_record_keep('sa', a, 'SA-9200003', box, mbox, jsonb_build_array(jsonb_build_object('kind', 'ads', 'version', 1, 'wording', wa)))->>'why' <> 'no_order' then raise exception 'a tick beside somebody else''s order'; end if;
  -- A marketing box cannot stand without a tick, whoever writes; plain words are refused.
  update public.customer_consents k set ended_at = now(), ended_why = 'withdrawn' where k.phone_hash = a and k.ended_at is null;
  perform public.customer_record_keep('sa', a, 'SA-9200002', box, mbox, '[]');
  if (select c.marketing_box from public.customer_records c where c.phone_hash = a) is not null then raise exception 'a marketing box without a standing tick'; end if;
  begin update public.customer_records set marketing_box = '+966512345678' where phone_hash = a; raise exception 'a plain phone as the marketing box'; exception when check_violation then null; end;
  -- Closed to every visitor.
  if has_table_privilege('anon', 'public.customer_consents', 'select,insert,update,delete') or has_table_privilege('authenticated', 'public.customer_consents', 'select,insert,update,delete')
     or not (select c.relrowsecurity from pg_class c where c.oid = 'public.customer_consents'::regclass) then raise exception 'ticks are open to visitors'; end if;
  -- When the record goes, its ticks go with it.
  delete from public.customer_records c where c.phone_hash = a;
  if exists (select 1 from public.customer_consents k where k.phone_hash = a) then raise exception 'ticks outlived the record'; end if;
end $$;
rollback;
