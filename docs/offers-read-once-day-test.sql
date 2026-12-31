-- 20270128090000_offers_read_once.sql, second part: the figures for the daily offers and the look-alikes of every store, before and after, row by
-- row and in the same order. "Before" is the old text of both, with the kept parts switched off. Rollback only.
begin;
create temp table answers (age text, what text, store text, at bigint, line text);
create function pg_temp.ask(p_age text) returns void language plpgsql as $$
declare s text; j jsonb; k text;
begin
  for s in select code from public.stores order by code loop
    j := public.brain_daily_offer_inputs_day(s, public.store_day(s) + 1);
    for k in select jsonb_object_keys(j) loop
      if jsonb_typeof(j->k) = 'array' then insert into answers select p_age, 'daily figures', s || '.' || k, x.at, x.v::text from jsonb_array_elements(j->k) with ordinality x(v, at);
      else insert into answers values (p_age, 'daily figures', s || '.' || k, 1, (j->k)::text); end if;
    end loop;
    insert into answers select p_age, 'look-alikes', s, x.ordinality, to_jsonb(x)::text from public.store_twin_candidates(s) with ordinality x;
  end loop;
end $$;
create function pg_temp.same(p_what text) returns void language plpgsql as $$
declare r record; n integer;
begin
  -- Row by row, each at its own place in the list: a missing, a different and a moved row all count.
  select a.store, a.at, a.line as before, b.line as after into r from (select * from answers where what = p_what and age = 'old') a full join (select * from answers where what = p_what and age = 'new') b on b.store = a.store and b.at = a.at
   where a.line is distinct from b.line order by 1, 2 limit 1;
  if found then raise exception 'NOT THE SAME: %, store %, row %', p_what, r.store, r.at; end if;
  select count(*) into n from answers where what = p_what and age = 'old'; raise notice 'SAME: % rows of %', n, p_what;
end $$;
select pg_temp.ask('new');
-- As it was: nothing is kept between two questions.
create or replace function public.store_parts_open(p_store text, p_offers boolean default false) returns boolean language plpgsql stable security definer set search_path = '' as $f$ begin return false; end $f$;
create function pg_temp.swap(p_function regprocedure, p_pieces text[]) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_function); w text[]; n integer;
begin
  foreach w slice 1 in array p_pieces loop
    n := (length(d) - length(replace(d, w[1], ''))) / length(w[1]);
    if n <> w[2]::integer then raise exception '%: "%" found % times, not %', p_function, left(w[1], 60), n, w[2]; end if;
    d := replace(d, w[1], w[3]);
  end loop;
  execute d;
end $$;
select pg_temp.swap('public.brain_daily_offer_inputs_day_compute(text, date)', array[
  [$a$  sets as materialized (select row_number() over () as n, s.price_minor, s.separate_minor, s.items from st s where s.kind = 'bundle'),
  in_set as materialized (
    select w.piece, jsonb_agg(jsonb_build_object('price_minor', w.price_minor, 'separate_minor', w.separate_minor, 'quantity', w.quantity) order by w.n) as sets
      from (select distinct on (s.n, i.value->>'listing_id') s.n, s.price_minor, s.separate_minor, (i.value->>'listing_id')::uuid as piece, greatest((i.value->>'quantity')::integer, 1) as quantity
              from sets s, jsonb_array_elements(s.items) with ordinality i(value, at) order by s.n, i.value->>'listing_id', i.at) w
     group by w.piece),
  v as (select * from public.taager_stock_velocity(p_store))
$a$, '1', $a$  v as (select * from public.taager_stock_velocity(p_store))
$a$],
  [$a$'in_sets', coalesce(si.sets, '[]'::jsonb)$a$, '1', $a$'in_sets', coalesce((select jsonb_agg(jsonb_build_object('price_minor', s.price_minor, 'separate_minor', s.separate_minor,
                                'quantity', (select greatest((i.value->>'quantity')::integer, 1) from jsonb_array_elements(s.items) i where (i.value->>'listing_id')::uuid = c.listing_id limit 1)))
                               from st s where s.kind = 'bundle' and exists (select 1 from jsonb_array_elements(s.items) i where (i.value->>'listing_id')::uuid = c.listing_id)), '[]'::jsonb)$a$],
  [$a$left join v on v.sku = c.sku left join in_set si on si.piece = c.listing_id where$a$, '1', $a$left join v on v.sku = c.sku where$a$]]);
select pg_temp.swap('public.store_twin_candidates(text)', array[
  [$a$on x.listing_id < y.listing_id and x.head <> y.head and (x.pic = y.pic or x.category = y.category)
$a$, '1', $a$on x.listing_id < y.listing_id and x.head <> y.head
$a$]]);
select pg_temp.ask('old');
select pg_temp.same('daily figures'), pg_temp.same('look-alikes');
rollback;
