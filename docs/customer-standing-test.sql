-- Rollback-only test of supabase/migrations/20270203090000_customer_standing.sql (owner, 1 Jan 2027): normal, watch, blocked, and how each one ends.
begin;
create temp table seen(n serial, what text, got text, want text);
create function pg_temp.hist(h text, st text, days integer) returns void language sql as $$
  -- "Returned" counts only after a delivery: the status rule turns one without it into "refused".
  insert into public.order_tracking(store_code, woo_order_id, order_number, status, raw_status, placed_at, modified_at, closed_at, phone_hash, total_minor)
  values ('sa', 980000 + (select count(*) from public.order_tracking), 'x', case st when 'returned' then 'delivered' else st end, 'x', now() - make_interval(days => days + 3), now() - make_interval(days => days), now() - make_interval(days => days), h, 100);
  update public.order_tracking set status = 'returned' where phone_hash = h and st = 'returned' $$;
do $$
declare h text; i integer := 0; r record; s jsonb; u uuid := (select user_id from public.dashboard_members where store_code = 'sa' limit 1);
begin
  for r in select * from (values
    ('nothing known', '{}'::text[], '{}'::integer[], 'normal', null),
    ('one missed call', '{unreachable}', '{5}', 'normal', null),
    ('two missed calls in a row', '{unreachable,unreachable}', '{9,5}', 'watch', 'no_answer_before'),
    ('two missed calls, one delivered between', '{unreachable,delivered,unreachable}', '{9,7,5}', 'normal', null),
    ('two missed calls, one delivered since', '{unreachable,unreachable,delivered}', '{9,7,5}', 'normal', null),
    ('one refused', '{refused}', '{5}', 'watch', 'refused_before'),
    ('one refused, delivered before it', '{delivered,refused}', '{9,5}', 'watch', 'refused_before'),
    ('one refused, delivered since', '{refused,delivered}', '{9,5}', 'normal', null),
    ('one refused 181 days ago', '{refused}', '{181}', 'normal', null),
    ('two returns', '{returned,returned}', '{9,5}', 'normal', null),
    ('two refused within 90 days', '{refused,refused}', '{80,5}', 'blocked', 'refused_twice'),
    ('two refused, delivered between', '{refused,delivered,refused}', '{80,40,5}', 'blocked', 'refused_twice'),
    ('two refused, the second 179 days ago', '{refused,refused}', '{230,179}', 'blocked', 'refused_twice'),
    ('two refused, the second 181 days ago', '{refused,refused}', '{230,181}', 'normal', null),
    ('two refused more than 90 days apart', '{refused,refused}', '{120,5}', 'watch', 'refused_before')
  ) v(what, st, d, want, why) loop
    i := i + 1; h := lpad(to_hex(i), 64, 'f'); for k in 1..cardinality(r.st) loop perform pg_temp.hist(h, r.st[k], r.d[k]); end loop;
    s := public.customer_standing(h); insert into seen(what, got, want) values (r.what, concat_ws(' ', s->>'standing', s->>'reason'), concat_ws(' ', r.want, r.why));
  end loop;
  -- A false order the owner cancelled, and a refused parcel: blocked. A cancelled order that only waited for the quiet opening is no false order.
  h := repeat('ab', 32); perform pg_temp.hist(h, 'refused', 9); perform pg_temp.hist(h, 'delivered', 5);
  insert into public.order_quality_queue(store_code, order_ref, phone_hash, reasons, status, decided_by, decided_at) values ('sa', 'SA-9900001', h, '{first_order}', 'cancelled', u, now() - interval '3 days');
  insert into seen(what, got, want) values ('cancelled in a quiet opening', public.customer_standing(h)->>'standing', 'normal');
  insert into public.order_quality_queue(store_code, order_ref, phone_hash, reasons, status, decided_by, decided_at) values ('sa', 'SA-9900002', h, '{unreal_name}', 'cancelled', u, now() - interval '3 days');
  insert into seen(what, got, want) values ('a false order and a refused parcel', public.customer_standing(h)->>'reason', 'false_and_refused'),
    ('the form refuses her', public.order_risk('sa', h, null, 'b', '{"total_minor": 5000, "pieces": 1}')->>'action', 'refuse');
  insert into public.customer_risk(phone_hash, unblocked_at) values (h, now());
  insert into seen(what, got, want) values ('the owner lets her order again', public.customer_standing(h)->>'standing', 'normal'), ('and the form takes it', public.order_risk('sa', h, null, 'b', '{"total_minor": 5000, "pieces": 1}')->>'action', 'allow');
  insert into seen(what, got, want) values ('on watch: the next order waits', public.order_risk('sa', lpad(to_hex(6), 64, 'f'), null, 'b', '{"total_minor": 5000, "pieces": 1}')->>'action', 'hold'),
    ('only her own orders are read', (select count(*)::text from regexp_matches(pg_get_functiondef('public.customer_standing(text,timestamptz)'::regprocedure), 'connection|browser|region|gender|city', 'g')), '0'),
    ('closed to visitors', (has_function_privilege('anon', 'public.customer_standing(text,timestamptz)', 'execute') or has_function_privilege('authenticated', 'public.customer_standing(text,timestamptz)', 'execute'))::text, 'false');
  select string_agg(x.what || ': ' || coalesce(x.got, 'nothing') || ', not ' || x.want, '; ') into h from seen x where x.got is distinct from x.want;
  if h is not null then raise exception '%', h; end if;
end $$;
rollback;
