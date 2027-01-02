-- Undo of 20270206130000_social_week.sql. Deploy yawmiyati-ads from a state before it first: it asks for social_draft and social_material.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql set check_function_bodies = off as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '%: % matches for %', p_fn, n, left(p_old, 90); end if; execute replace(v, p_old, p_new); end $$;
select pg_temp.swap('public.social_watch(timestamptz, text, boolean)', $a$where not (g.network = 'facebook' and coalesce(g.ref, '') <> '' and (select$a$,
  $b$where not (g.network = 'facebook' and (select$b$);
select pg_temp.swap('public.social_watch(timestamptz, text, boolean)', $a$returning z.id, z.network, z.at, z.ref, x.listing_id$a$,
  $b$returning z.id, z.network, z.at, x.listing_id$b$);
select pg_temp.swap('public.social_take(timestamptz)', $a$(y.state = 'remove' and y.network = 'facebook' and w.mode = 'api' and coalesce(y.ref, '') <> '')$a$,
  $b$(y.state = 'remove' and y.network = 'facebook' and w.mode = 'api')$b$);
select pg_temp.swap('public.owner_campaign(text, jsonb)', $a$return public.social_calendar(now());$a$,
  $b$return (select case when count(*) = 0 then '{}'::jsonb else jsonb_build_object('rows', jsonb_agg(jsonb_build_object('title', to_char(x.day, 'Dy FMDD FMMon') || ': ' || x.kind || ', ' || public.sync_store_name(s.code), 'says', left(split_part(x.text, E'\n', 1), 160), 'state', case x.state when 'asked' then 'waits for your tap' else x.state end) order by x.day, x.kind)) end
      from (select * from public.social_posts y where y.day between public.ads_day(now()) and public.ads_day(now()) + 6 and y.state in ('planned', 'asked', 'approved') order by y.day limit 30) x join public.stores s on s.code = x.store_code);$b$);
select pg_temp.swap('public.ads_answer(text, jsonb, text, timestamptz)', $a$(x.kind <> 'story' or w.network <> 'tiktok')$a$,
  $b$(x.kind = 'reel' or w.network <> 'tiktok')$b$);
select pg_temp.swap('public.ads_answer(text, jsonb, text, timestamptz)', $a$select x.id, w.network, greatest(p_now, coalesce(x.goes_at, p_now)) from public.social_posts x$a$,
  $b$select x.id, w.network, p_now from public.social_posts x$b$);
select pg_temp.swap('public.social_facts(timestamptz)', $a$'networks', (select jsonb_object_agg(w.network, w.mode) from public.social_networks w), 'week', (select jsonb_agg(to_jsonb(w) order by w.day, w.kind) from public.social_week(p_now) w),
    'drafts', (select coalesce(jsonb_agg(jsonb_build_object('store', x.store_code, 'kind', x.kind, 'topic', x.topic, 'source', x.source, 'dedupe', x.dedupe, 'video', null, 'listing', x.listing_id, 'price', null, 'was', null, 'file', x.file_url, 'text', x.text, 'path', x.path, 'day', x.day) order by x.day, x.kind), '[]') from public.social_posts x where x.state = 'planned' and x.day >= public.ads_day(p_now) and public.social_fault(x, p_now) is null),$a$,
  $b$'networks', (select jsonb_object_agg(w.network, w.mode) from public.social_networks w),$b$);
select pg_temp.swap('public.social_fault(public.social_posts, timestamptz)', $a$when p.listing_id is not null and p.video_id is null and p.file_url is not null and not exists (select 1 from public.brain_listings b where (b.store_code, b.listing_id) = (p.store_code, p.listing_id) and p.file_url ~ ('/' || replace(b.media->0->>'id', '.', '\.') || '(\.jpg)?$')) then 'picture_changed'
              when p.source in ('guide', 'product') and public.social_claims(p.store_code, p.listing_id, p.text) is not null then 'not_allowed_to_say'
              when p.source = 'daily_offer' and$a$,
  $b$when p.source = 'daily_offer' and$b$);
select pg_temp.swap('public.social_plan(text, text, text[], jsonb, text, timestamptz)', $a$insert into public.social_posts(day, store_code, kind, topic, source, dedupe, video_id, listing_id, price_minor, was_minor, file_url, text, path, state, created_at, goes_at)
    select public.ads_day(p_now), x.store, x.kind, x.topic, x.source, x.dedupe, x.video, x.listing, x.price, x.was, x.file, x.text, x.path, 'asked', p_now, public.social_goes_at(x.store, public.ads_day(p_now), x.price is not null)$a$,
  $b$insert into public.social_posts(day, store_code, kind, topic, source, dedupe, video_id, listing_id, price_minor, was_minor, file_url, text, path, state, created_at)
    select public.ads_day(p_now), x.store, x.kind, x.topic, x.source, x.dedupe, x.video, x.listing, x.price, x.was, x.file, x.text, x.path, 'asked', p_now$b$);
select pg_temp.swap('public.social_plan(text, text, text[], jsonb, text, timestamptz)', $a$file text, text text, path text) on conflict (dedupe) do update set state = 'asked' where public.social_posts.state = 'planned' returning id)$a$,
  $b$file text, text text, path text) on conflict (dedupe) do nothing returning id)$b$);
drop function pg_temp.swap(text, text, text);
drop function public.social_calendar(timestamptz), public.social_draft(jsonb, timestamptz), public.social_material(text, timestamptz), public.social_claims(text, uuid, text), public.social_week(timestamptz), public.social_goes_at(text, date, boolean);
drop table public.social_hours;
delete from public.social_sends z using public.social_posts x where x.id = z.post_id and (x.kind = 'picture' or x.source in ('guide', 'product'));
delete from public.social_posts x where x.kind = 'picture' or x.source in ('guide', 'product');
alter table public.social_posts drop constraint social_posts_price_in_story, drop constraint social_posts_kind_check, drop constraint social_posts_source_check, drop column goes_at;
alter table public.social_posts add constraint social_posts_kind_check check (kind in ('reel', 'story')), add constraint social_posts_source_check check (source in ('calendar', 'daily_offer', 'deal'));
