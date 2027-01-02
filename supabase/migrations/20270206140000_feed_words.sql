-- What the product lists of the ad platforms say of a product (2 January 2027, session M11): its page's own short text, up to four approved pictures,
-- and a better approved picture where the first one is under 500 px on a side (Google refuses those from 31 January 2027). The feeds stay off.
-- Undo: docs/handoff/undo/feed-words-undo.sql. Test: docs/feed-words-test.sql.
-- `main` is the picture that was measured; once the product has another first picture the row says nothing any more. `instead` empty: no better approved one yet.
create table public.feed_pictures (store_code text not null, listing_id uuid not null, main text not null, width integer not null, height integer not null, instead text check (instead <> main), looked_on date not null default current_date,
  primary key (store_code, listing_id), foreign key (store_code, listing_id) references public.country_listings(store_code, id) on delete cascade);
alter table public.feed_pictures enable row level security; revoke all on public.feed_pictures from public, anon, authenticated; grant select, insert, update, delete on public.feed_pictures to service_role;

create function public.public_feed_words(p_store text) returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_object_agg(l.slug, jsonb_build_object('t', left(btrim(regexp_replace(concat_ws('. ', rtrim(nullif(btrim(b.page->>'subtitle'), ''), '.'), nullif(btrim(b.page->>'description'), '')), '\s+', ' ', 'g')), 700),
      'p', (select jsonb_agg(z.id order by z.n) from (select y.id, y.n from (select m.e->>'id' as id, case when m.e->>'id' = f.instead then 0 else m.o end as n from jsonb_array_elements(b.media) with ordinality m(e, o)) y where y.id is not null and not (f.instead is not null and y.id = f.main) order by y.n limit 4) z))), '{}')
    from public.brain_listings b join public.country_listings l on (l.store_code, l.id) = (b.store_code, b.listing_id) and l.status = 'published' join public.stores s on s.code = b.store_code and s.catalog_release_enabled
    left join public.feed_pictures f on (f.store_code, f.listing_id) = (b.store_code, b.listing_id) and f.main = b.media->0->>'id' and f.instead is not null and b.media @> jsonb_build_array(jsonb_build_object('id', f.instead))
   where b.store_code = p_store and b.paused is null and jsonb_array_length(coalesce(b.media, '[]')) > 0 $$;
revoke all on function public.public_feed_words(text) from public; grant execute on function public.public_feed_words(text) to anon, authenticated, service_role;
