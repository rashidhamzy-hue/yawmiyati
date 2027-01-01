-- The right products first (owner, 1 Jan 2027, session M5; docs/handoff/PRODUCT-ORDER.md): one rank per store, a score for every main picture,
-- and a mark for the products good enough to greet a visitor.
--   picture_scores         one row per picture (its id is its fingerprint: another picture has another id and waits to be scored). The owner's own score wins.
--   rank_rules             how much each part counts. The figures are the owner's and stand only in the database; empty = the parts count alike.
--   product_rank           the parts (0 to 1), the points, the place, and whether the product may stand on a first screen.
--   product_place_choices  the owner's "show first" and "never first".
--   store_rank_rebuild     every night after the prices: reads the parts, then `store_rank_place` works the places out (that step alone after a press in /admin).
-- The public row gets one new fact, `lead`: "white" or "scene" (the picture's ground) for a product of the first-screen grade, "first" for the owner's
-- own choice, empty for every other. Why, and every figure behind it, never leaves the database.
-- Taken back by docs/handoff/undo/right-products-first-undo.sql.
create function pg_temp.swap(p_fn text, p_old text, p_new text, p_times integer default 1) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> p_times then raise exception '% holds the text % times: %', p_fn, n, left(p_old, 60); end if; execute replace(v, p_old, p_new); end $$;

create table public.picture_scores (
  picture text primary key check (length(picture) between 1 and 200),
  score smallint not null check (score between 1 and 5),
  reason text not null default '' check (length(reason) <= 200),
  ground text not null default 'white' check (ground in ('white', 'scene')),
  scored_at timestamptz not null default now(),
  owner_score smallint check (owner_score between 1 and 5),
  owner_at timestamptz
);
create table public.rank_rules (
  one boolean primary key default true check (one),
  picture numeric check (picture >= 0), supplier numeric check (supplier >= 0), earning numeric check (earning >= 0), season numeric check (season >= 0), fresh numeric check (fresh >= 0),
  -- Our own results: from how many delivered orders of the store, up to which share, and after how many views a product's own figures count half of it.
  own_from integer not null default 30 check (own_from > 0), own_most numeric not null default 0.45 check (own_most between 0 and 1), own_views integer not null default 300 check (own_views > 0), own_days integer not null default 90 check (own_days > 0),
  -- The first-screen grade: a picture of at least this score, stock for this many days of the supplier's own movement, and never fewer pieces than this.
  first_picture smallint not null default 4 check (first_picture between 1 and 5), first_stock_days integer not null default 14 check (first_stock_days > 0), first_pieces integer not null default 5 check (first_pieces > 0)
);
insert into public.rank_rules default values;
create table public.product_place_choices (
  store_code text not null references public.stores(code), listing_id uuid not null, choice text not null check (choice in ('first', 'never')),
  set_by uuid, set_at timestamptz not null default now(), primary key (store_code, listing_id)
);
create table public.product_rank (
  store_code text not null references public.stores(code), listing_id uuid not null,
  supplier numeric not null, earning numeric not null, season numeric not null, fresh numeric not null, own numeric, own_weight numeric not null default 0,
  stock_ok boolean not null, price_ok boolean not null,
  picture text, points numeric not null default 0, place integer, first_screen boolean not null default false, lead text check (lead in ('white', 'scene', 'first')),
  rebuilt_at timestamptz not null default now(), primary key (store_code, listing_id)
);
comment on column public.product_rank.own is 'Our own results, 0 to 1. Empty: too early (too few delivered orders in the store).';
alter table public.picture_scores enable row level security;
alter table public.rank_rules enable row level security;
alter table public.product_place_choices enable row level security;
alter table public.product_rank enable row level security;
revoke all on public.picture_scores, public.rank_rules, public.product_place_choices, public.product_rank from public, anon, authenticated;
grant select, insert, update, delete on public.picture_scores, public.rank_rules, public.product_place_choices, public.product_rank to service_role;
create trigger product_rank_snapshot_ins after insert on public.product_rank referencing new table as new_rows for each statement execute function public.public_snapshot_mark('store_code');
create trigger product_rank_snapshot_upd after update on public.product_rank referencing old table as old_rows new table as new_rows for each statement execute function public.public_snapshot_mark('store_code');

-- 1 = made for these weeks, 0.5 = good all year, 0 = another season. The words are those of src/lib/store/season.ts (season-words.test.ts compares them).
create function public.season_fit(p_store text, p_title text, p_day date) returns numeric language sql stable security definer set search_path = '' as $$
  with t as (select btrim(regexp_replace(translate(regexp_replace(lower(normalize(coalesce(p_title, ''), NFKC)), '[\u064b-\u065f\u0670\u0640]', '', 'g'), 'أإآٱىةؤئ', 'اااايهوي'), '[^[:alnum:]]+', ' ', 'g')) as title, extract(month from p_day)::integer as m),
  k(kind, words) as (values
    ('summer', $w$^مروحه |^مكيف |^(ماكينه|صانعه|اله|جهاز) (صنع |تحضير )?(سلاش|ايس ?كريم|مثلجات|ثلج|مكعبات الثلج)( |$)|(^| )(مبرد هواء|مكيف (هواء|صحراوي|تبخيري|متنقل|محمول)|مظله تبريد|(رذاذ|نظام رذاذ) لتبريد|(ال|لل)?(مسبح|عوامه|عوامات)|(ال|لل)?شاطي|صيفي|صيفيه|(ال|لل)?صيف)( |$)$w$),
    ('winter', $w$^(دفايه|مدفاه|جهاز تدفيه) |(^| )(ودفايه|شتوي|شتويه|(ال|لل)?شتاء|بطانيه (تدفيه|حراريه))( |$)$w$),
    ('trips', $w$(^| )(و?(ال|لل)?)(رحلات|تخييم)( |$)$w$),
    ('ramadan', $w$(^| )(رمضان|رمضاني|رمضانيه)( |$)$w$)),
  f as (select case k.kind when 'summer' then case when t.m in (11, 12, 1, 2, 3) then 0 else 1 end
                           when 'winter' then case when t.m in (4, 5, 6, 7, 8, 9, 10) then 0 else 1 end
                           when 'trips' then case when p_store = 'eg' then 0.5 when t.m = any (case when p_store = 'iq' then array[12, 1, 2] else array[6, 7, 8] end) then 0 else 1 end
                           else case when exists (select 1 from public.calendar_dates d where d.key = 'ramadan' and p_day between d.starts - 21 and d.ends) then 1 else 0 end end as fit
          from t join k on t.title ~ k.words where t.title !~ '(^| )(ال|لل)?تسوق( |$)')
  select coalesce(min(f.fit), 0.5)::numeric from f
$$;

-- The places, from the parts as they stand: cheap, so a press of the owner is answered at once.
create function public.store_rank_place(p_store text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  with w as (select coalesce(r.picture, 1) as picture, coalesce(r.supplier, 1) as supplier, coalesce(r.earning, 1) as earning, coalesce(r.season, 1) as season, coalesce(r.fresh, 1) as fresh, r.first_picture from public.rank_rules r),
  x as (
    select p.listing_id, b.media->0->>'id' as picture, s.picture is not null as scored, coalesce(s.owner_score, s.score, 3) as score, coalesce(s.ground, 'white') as ground, c.choice, c.set_at,
           coalesce(b.not_featured, false) or coalesce(d.last, false) as held, p.stock_ok, p.price_ok, b.sku,
           (w.picture * (coalesce(s.owner_score, s.score, 3) - 1) / 4.0 + w.supplier * p.supplier + w.earning * p.earning + w.season * p.season + w.fresh * p.fresh)
             / nullif(w.picture + w.supplier + w.earning + w.season + w.fresh, 0) * (1 - p.own_weight) + coalesce(p.own, 0) * p.own_weight as points, w.first_picture
      from public.product_rank p cross join w
      join public.brain_listings b on (b.store_code, b.listing_id) = (p.store_code, p.listing_id)
      left join public.picture_scores s on s.picture = b.media->0->>'id'
      left join public.product_place_choices c on (c.store_code, c.listing_id) = (p.store_code, p.listing_id)
      left join public.product_standing d on (d.store_code, d.listing_id) = (p.store_code, p.listing_id)
     where p.store_code = p_store
  ), y as (
    select x.*, round(coalesce(x.points, 0), 5) as pts, x.choice = 'first' and not x.held as pinned,
           x.scored and x.score >= x.first_picture and x.stock_ok and x.price_ok and not x.held and x.choice is distinct from 'never' as good from x
  ), z as (
    -- The owner's first, then what may be promoted, then her "never first", then what is sold but never promoted.
    select y.*, row_number() over (order by y.pinned is not true, case when y.pinned then y.set_at end, y.held, coalesce(y.choice = 'never', false), y.pts desc, y.sku)::integer as place,
           case when y.pinned then 'first' when y.good then y.ground end as lead from y
  ), u as (
    update public.product_rank p set picture = z.picture, points = z.pts, place = z.place, first_screen = z.lead is not null, lead = z.lead
      from z where (p.store_code, p.listing_id) = (p_store, z.listing_id) and (p.picture, p.points, p.place, p.lead) is distinct from (z.picture, z.pts, z.place, z.lead) returning 1)
  select jsonb_build_object('products', count(*), 'first_screen', count(*) filter (where z.lead is not null), 'not_scored', count(*) filter (where not z.scored), 'moved', (select count(*) from u)) into v from z;
  return v;
end $$;

create function public.store_rank_rebuild(p_store text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.rank_rules; v_free bigint; v_fee bigint; v_first date; v_day date := public.store_day(p_store); v_done integer; v_rate numeric; v_share numeric; v jsonb;
begin
  if not exists (select 1 from public.stores s where s.code = p_store) then raise exception 'unknown store' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('store_rank:' || p_store, 0));
  select * into r from public.rank_rules;
  select o.price_minor into v_free from public.store_offers o where o.store_code = p_store and o.kind = 'free_delivery' and o.status = 'approved' order by o.price_minor limit 1;
  select f.delivery_fee_minor into v_fee from public.store_commerce_facts f where f.store_code = p_store;
  select min(t.first_seen_at)::date into v_first from public.taager_catalog t where t.market = p_store;
  -- Our own results count only from so many delivered orders of the whole store.
  select coalesce(sum(d.delivered), 0) into v_done from public.product_scorecard_daily d where d.store_code = p_store;
  select (sum(d.orders) + 1.0) / (sum(d.views) + 100.0), (sum(d.delivered) + 1.0) / (sum(d.delivered + d.refused + d.returned) + 2.0) into v_rate, v_share
    from public.product_scorecard_daily d where d.store_code = p_store and d.day > current_date - r.own_days;
  with c as materialized (select * from public.store_listing_costs(p_store)),
  k as materialized (select * from public.store_listing_perks(p_store)),
  q as materialized (select distinct o.listing_id from public.store_quantity_offers(p_store) o),
  lists as materialized (select s.sku, bool_or(s.section = 'best_seller') as best from public.taager_sections s where s.market = p_store and s.section in ('best_seller', 'featured') group by s.sku),
  vel as materialized (select * from public.taager_stock_velocity(p_store)),
  ours as materialized (select d.listing_id, sum(d.views) as views, sum(d.orders) as orders, sum(d.delivered) as delivered, sum(d.delivered + d.refused + d.returned) as ended
                          from public.product_scorecard_daily d where d.store_code = p_store and d.day > current_date - r.own_days group by d.listing_id),
  a as materialized (
    select c.listing_id, c.price_minor, c.cost_minor, c.floor_minor, c.title, c.sku, t.first_seen_at, t.orderable, vel.per_day,
           coalesce(t.stock_pieces, case when t.item_type is distinct from 'bundle' then public.taager_stock_low(t.listing->'stockAvailability'->>'stockBucket') end) as pieces,
           case when jsonb_typeof(t.detail->'variant'->'analytics'->'deliveryRate') = 'number' then nullif((t.detail->'variant'->'analytics'->>'deliveryRate')::numeric, 0) end as rate,
           c.price_minor - c.cost_minor - case when c.price_minor >= v_free then coalesce(v_fee, 0) else 0 end as earns
      from c left join public.taager_catalog t on (t.market, t.sku) = (p_store, c.sku) left join vel on vel.sku = c.sku
  ), e as (select a.listing_id, percent_rank() over (order by a.earns) as pr from a where a.cost_minor is not null),
  g as (select a.listing_id, case when count(*) over () > 1 then percent_rank() over (order by a.rate) else 0.5 end as pr from a where a.rate is not null),
  p as (
    select a.listing_id,
           -- Half the supplier's lists, half how many of its orders arrive; nothing known counts as the middle.
           (case when l.best then 1 when l.sku is not null then 0.8 when k.trending then 0.5 else 0 end + coalesce(g.pr, 0.5)) / 2 as supplier,
           0.6 * coalesce(e.pr, 0) + 0.4 * case when v_free > 0 then greatest(0, 1 - abs(a.price_minor - v_free)::numeric / v_free) else 0.5 end as earning,
           public.season_fit(p_store, a.title, v_day) as season,
           case when q.listing_id is not null or k.sale_price_minor is not null then 1 when a.first_seen_at::date > v_first and a.first_seen_at > now() - interval '30 days' then 1 when k.is_new then 0.5 else 0 end as fresh,
           case when v_done >= r.own_from then 0.5 * least(1, ((coalesce(o.orders, 0) + v_rate * 100) / (coalesce(o.views, 0) + 100)) / (2 * v_rate)) + 0.5 * (coalesce(o.delivered, 0) + 3 * v_share) / (coalesce(o.ended, 0) + 3) end as own,
           case when v_done >= r.own_from then r.own_most * coalesce(o.views, 0) / (coalesce(o.views, 0) + r.own_views) else 0 end as own_weight,
           -- The supplier gives no number in Iraq: orderable is all that can be known there.
           coalesce(a.orderable, false) and (a.pieces is null or a.pieces >= greatest(r.first_pieces, ceil(coalesce(a.per_day, 0) * r.first_stock_days))) as stock_ok,
           a.cost_minor is not null and a.price_minor >= coalesce(a.floor_minor, 0) and coalesce(d.real_shop, '') <> 'fail' and coalesce(d.similar_store, '') <> 'above' as price_ok
      from a left join e on e.listing_id = a.listing_id left join g on g.listing_id = a.listing_id left join k on k.listing_id = a.listing_id left join q on q.listing_id = a.listing_id
      left join lists l on l.sku = a.sku left join ours o on o.listing_id = a.listing_id left join public.product_standing d on (d.store_code, d.listing_id) = (p_store, a.listing_id)
  ), gone as (delete from public.product_rank h where h.store_code = p_store and not exists (select 1 from a where a.listing_id = h.listing_id))
  insert into public.product_rank as h (store_code, listing_id, supplier, earning, season, fresh, own, own_weight, stock_ok, price_ok)
  select p_store, p.listing_id, round(p.supplier::numeric, 4), round(p.earning::numeric, 4), p.season, p.fresh, round(p.own, 4), round(p.own_weight, 4), p.stock_ok, p.price_ok from p
  on conflict (store_code, listing_id) do update set supplier = excluded.supplier, earning = excluded.earning, season = excluded.season, fresh = excluded.fresh, own = excluded.own, own_weight = excluded.own_weight,
    stock_ok = excluded.stock_ok, price_ok = excluded.price_ok, rebuilt_at = now();
  v := public.store_rank_place(p_store);
  return v || jsonb_build_object('store', p_store, 'own_results', case when v_done >= r.own_from then 'counted' else 'too early' end, 'delivered', v_done);
end $$;

-- The pictures nobody has scored yet, for the next session: until then such a product counts as a 3 and never greets a visitor.
create function public.pictures_to_score(p_store text) returns table(listing_id uuid, sku text, title text, picture text) language sql stable security definer set search_path = '' as $$
  select s.listing_id, s.sku, s.title, b.media->0->>'id' from public.brain_listing_state(p_store) s join public.brain_listings b on (b.store_code, b.listing_id) = (p_store, s.listing_id)
   where s.hidden_reason is null and b.media->0->>'id' is not null and not exists (select 1 from public.picture_scores p where p.picture = b.media->0->>'id') order by s.sku
$$;

-- ---- /admin, Products: the owner's buttons
create function public.owner_product_place(p_store text, p_listing uuid, p_choice text) returns text language plpgsql security definer set search_path = '' as $$
declare v_title text; v_held boolean;
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_choice is not null and p_choice not in ('first', 'never') then raise exception 'unknown choice' using errcode = '22023'; end if;
  select l.title, coalesce(b.not_featured, false) or exists (select 1 from public.product_standing d where (d.store_code, d.listing_id) = (p_store, p_listing) and d.last)
    into v_title, v_held from public.brain_listings b join public.country_listings l on (l.store_code, l.id) = (b.store_code, b.listing_id) where (b.store_code, b.listing_id) = (p_store, p_listing);
  if v_title is null then raise exception 'unknown product' using errcode = '22023'; end if;
  -- A product marked "never promoted" has a reason (dearer than the shops, a weak picture): that reason goes first.
  if p_choice = 'first' and v_held then return 'never_promoted'; end if;
  if p_choice = 'first' and (select count(*) from public.product_place_choices c where c.store_code = p_store and c.choice = 'first' and c.listing_id <> p_listing) >= 12 then return 'too_many'; end if;
  if p_choice is null then delete from public.product_place_choices c where (c.store_code, c.listing_id) = (p_store, p_listing);
  else insert into public.product_place_choices(store_code, listing_id, choice, set_by) values (p_store, p_listing, p_choice, auth.uid())
    on conflict (store_code, listing_id) do update set choice = excluded.choice, set_by = excluded.set_by, set_at = now(); end if;
  insert into public.owner_channel_log(who, via, what, subject) values (auth.uid(), 'admin', case p_choice when 'first' then 'Show first' when 'never' then 'Never first' else 'Place given back to the rank' end, left(v_title, 120));
  perform public.store_rank_place(p_store);
  return 'done';
end $$;
create function public.owner_picture_score(p_picture text, p_score integer) returns text language plpgsql security definer set search_path = '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_score is not null and p_score not between 1 and 5 then raise exception 'a score is 1 to 5' using errcode = '22023'; end if;
  if not exists (select 1 from public.brain_listings b where b.media->0->>'id' = p_picture) then raise exception 'unknown picture' using errcode = '22023'; end if;
  insert into public.picture_scores as s (picture, score, reason, owner_score, owner_at) select p_picture, p_score, 'Scored by you.', p_score, now() where p_score is not null
  on conflict (picture) do update set owner_score = excluded.owner_score, owner_at = excluded.owner_at;
  if p_score is null then update public.picture_scores set owner_score = null, owner_at = null where picture = p_picture; end if;
  insert into public.owner_channel_log(who, via, what, subject) values (auth.uid(), 'admin', 'Picture score', coalesce(p_score::text, 'back to the first score'));
  perform public.store_rank_place(x.store_code) from (select distinct b.store_code from public.brain_listings b where b.media->0->>'id' = p_picture) x;
  return 'done';
end $$;
select pg_temp.swap('public.product_facts(text)', $o$'views', seen.views, 'added', seen.added, 'orders', sold.orders)$o$, $n$'views', seen.views, 'added', seen.added, 'orders', sold.orders,
      'rank', case when rk.listing_id is not null then jsonb_strip_nulls(jsonb_build_object('place', rk.place, 'lead', rk.lead, 'supplier', rk.supplier, 'earning', rk.earning, 'season', rk.season, 'fresh', rk.fresh, 'own', rk.own, 'own_weight', rk.own_weight,
        'stock_ok', rk.stock_ok, 'price_ok', rk.price_ok)) end, 'choice', ch.choice, 'picture_score', coalesce(ps.owner_score, ps.score), 'picture_why', nullif(ps.reason, ''), 'picture_by_owner', case when ps.owner_score is not null then true end)$n$);
select pg_temp.swap('public.product_facts(text)', $o$    left join public.taager_stock_velocity(p_store) vel$o$, $n$    left join public.product_rank rk on (rk.store_code, rk.listing_id) = (p_store, st.listing_id)
    left join public.product_place_choices ch on (ch.store_code, ch.listing_id) = (p_store, st.listing_id) left join public.picture_scores ps on ps.picture = st.image
    left join public.taager_stock_velocity(p_store) vel$n$);

-- ---- today's offers stand in the same order: good enough to greet a visitor first, then by place
select pg_temp.swap('public.public_daily_offers_live(text)', $o$order by l.position, l.slug) from live l))$o$, $n$order by coalesce((select not rk.first_screen from public.product_rank rk where (rk.store_code, rk.listing_id) = (p_store, l.listing_id)), true), (select rk.place from public.product_rank rk where (rk.store_code, rk.listing_id) = (p_store, l.listing_id)) nulls last, l.position, l.slug) from live l))$n$);

-- ---- the public row
do $do$
declare v_live text := pg_get_functiondef('public.public_catalog_live(text)'::regprocedure); v_list text := pg_get_functiondef('public.public_catalog(text,integer,integer)'::regprocedure); v_old text;
begin
  v_old := 'row_number() over (order by exists(select 1 from public.product_standing d where d.store_code=p_store and d.listing_id=b.listing_id and d.last),';
  if strpos(v_live, v_old) = 0 or strpos(v_live, 'coalesce(b.not_featured,false) as not_featured') = 0 or strpos(v_live, 'vel v on v.sku=b.sku') = 0 or strpos(v_live, 's.not_featured,' || chr(10) || '  f.quantity') = 0 then raise exception 'public_catalog_live is not the expected one'; end if;
  v_live := replace(v_live, 'pieces integer, first_seen date)', 'pieces integer, first_seen date, lead text)');
  v_live := replace(v_live, v_old, v_old || 'coalesce(b.not_featured,false),rk.place nulls last,');
  v_live := replace(v_live, '   -- The brain''s order: its score, lifted by stock movement at the supplier (pieces a day, capped).', '   -- The store''s rank (product_rank); a product newer than its last rebuild follows, by the brain''s score and the stock movement at the supplier.');
  v_live := replace(v_live, 'coalesce(b.not_featured,false) as not_featured', 'coalesce(b.not_featured,false) as not_featured,' || chr(10) || '   case when rk.picture=b.media->0->>''id'' and not coalesce(b.not_featured,false) then rk.lead end as lead');
  v_live := replace(v_live, 'vel v on v.sku=b.sku', 'vel v on v.sku=b.sku' || chr(10) || '  left join public.product_rank rk on (rk.store_code,rk.listing_id)=(p_store,c.listing_id)');
  v_live := replace(v_live, 'then t.first_seen_at::date end' || chr(10) || ' from shown s', 'then t.first_seen_at::date end,s.lead' || chr(10) || ' from shown s');
  if (length(v_live) - length(replace(v_live, 's.lead', ''))) / 6 <> 1 then raise exception 'public_catalog_live: the last line was not found'; end if;
  v_list := replace(v_list, 'pieces integer, first_seen date)', 'pieces integer, first_seen date, lead text)');
  v_list := replace(v_list, 'x.pieces, x.first_seen', 'x.pieces, x.first_seen, x.lead');
  if (length(v_list) - length(replace(v_list, 'first_seen date, lead text)', ''))) / 27 <> 3 or (length(v_list) - length(replace(v_list, 'x.lead', ''))) / 6 <> 2 then raise exception 'public_catalog is not the expected one'; end if;
  drop function public.public_catalog(text, integer, integer);
  drop function public.public_catalog_live(text);
  execute v_live; execute v_list;
end $do$;
revoke all on function public.public_catalog_live(text), public.public_catalog(text, integer, integer) from public, anon, authenticated;
grant execute on function public.public_catalog_live(text) to service_role;
grant execute on function public.public_catalog(text, integer, integer) to anon, authenticated, service_role;

revoke all on function public.season_fit(text, text, date), public.store_rank_place(text), public.store_rank_rebuild(text), public.pictures_to_score(text), public.owner_product_place(text, uuid, text), public.owner_picture_score(text, integer) from public, anon, authenticated;
grant execute on function public.season_fit(text, text, date), public.store_rank_place(text), public.store_rank_rebuild(text), public.pictures_to_score(text) to service_role;
grant execute on function public.owner_product_place(text, uuid, text), public.owner_picture_score(text, integer) to authenticated;
drop function pg_temp.swap(text, text, text, integer);
