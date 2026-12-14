-- Session 16 (14 Dec 2026): colour twins. On 13 Dec the duplicate check missed a white mini robot vacuum (UAE, Taager
-- 9582, SKU UA030107HP0099) that is the same SWEEPIN robot as a black one already shown (13957, UA030107HPNW99): the
-- titles named different uses, the Taager minimums were 25% apart and the main pictures were different files, so
-- neither rule of store_twin_candidates met them. Owner: make the detector catch products that differ only by colour,
-- by picture and by title without the colour word.
--
--   1. Titles without the colour word: title_words() drops colour words (Arabic and English), so «… أبيض» and «… أسود»
--      reduce to the same words and meet by the existing title rule; the colour no longer dilutes the overlap.
--   2. Same supplier line: Taager SKUs carry the market, the six-digit category and the supplier code in their first ten
--      characters (UA 030107 HP…). Two products in one section from the same supplier and category whose titles share
--      two of their first three words (colours left out) are candidates whatever their prices: that is how a supplier
--      lists one item again in another colour or moulding. Measured on 14 Dec over the five stores: 8 such pairs.
--   3. By picture: scripts/colour-twins.py compares the products' silhouettes and colour-blind edge structure in their
--      pictures (the studio's local cut-out); a session runs it after every wave and in the daily task's duplicate check.
-- Candidates are looked at, as before: retire one (brain_retire_listing) or record "different" in store_duplicate_reviews.

create or replace function public.is_colour_word(x text) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  -- the word as written, or without a leading «ال/بال/وال/لل/ب/و/ل» («بيضاء» starts with ب and is a colour as it is)
  select exists (select 1 from (select lower(translate(coalesce(x, ''), 'أإآ', 'ااا')) as raw) r,
                       unnest(array[r.raw, regexp_replace(r.raw, '^(وال|بال|لل|ال|[بول])(?=.{3})', '')]) c
                  where c ~ '^(ابيض|بيضاء|بيضا|اسود|سوداء|سودا|احمر|حمراء|ازرق|زرقاء|اخضر|خضراء|اصفر|صفراء|وردي|ورديه|وردية|زهري|زهريه|زهرية|رمادي|رماديه|رمادية|بني|بنيه|بنية|بيج|ذهبي|ذهبيه|ذهبية|فضي|فضيه|فضية|بنفسجي|بنفسجيه|بنفسجية|برتقالي|برتقاليه|برتقالية|كحلي|كحليه|كحلية|فاتح|غامق|white|black|red|blue|green|pink|grey|gray|gold|golden|silver|beige|brown|purple|orange|navy|light|dark)$');
$$;

create or replace function public.title_words(t text) returns text[]
language sql immutable parallel safe set search_path = '' as $$
  select coalesce(array_agg(distinct w), '{}'::text[]) from (
    select case when x ~ '[ء-ي]' then
             case when length(regexp_replace(s.stem, '[اويهىةؤئ]', '', 'g')) >= 2 then regexp_replace(s.stem, '[اويهىةؤئ]', '', 'g') else s.stem end
           else x end as w
      from regexp_split_to_table(
             lower(translate(regexp_replace(coalesce(t, ''), '[ً-ْـ]', '', 'g'), 'أإآ', 'ااا')),
             '[^a-z0-9ء-ي]+') x
      cross join lateral (select regexp_replace(x, '^(وال|بال|لل|ال|[بول])(?=.{3})', '') as stem) s
     where length(x) >= 2
       and x <> all (array['من','في','على','مع','او','الى','عن','هذا','هذه','ذات','بدون','قطعة','قطع','حجم','لون','متعدد','متعددة',
                           'the','of','for','with','and','in','to','pcs','set','new'])
       and not public.is_colour_word(x)
  ) q where length(w) >= 2;
$$;

-- The first three words of a title, reduced like title_words and in their order, colours left out: what the product is.
create or replace function public.title_head(t text) returns text[]
language sql immutable parallel safe set search_path = '' as $$
  select coalesce((array_agg(w order by o))[1:3], '{}'::text[])
    from regexp_split_to_table(lower(translate(regexp_replace(coalesce(t, ''), '[ً-ْـ]', '', 'g'), 'أإآ', 'ااا')), '[^a-z0-9ء-ي]+')
         with ordinality q(x, o)
    cross join lateral unnest(public.title_words(x)) w;
$$;

-- Same supplier line: the first ten characters of two Taager SKUs (market, category, supplier) are equal.
create or replace function public.same_supplier_line(a text, b text) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  select length(coalesce(a, '')) >= 12 and length(coalesce(b, '')) >= 12 and left(a, 10) = left(b, 10);
$$;

create or replace function public.store_twin_candidates(p_store text)
returns table (listing_a uuid, listing_b uuid, shared integer, overlap numeric, same_picture boolean, title_a text, title_b text)
language sql stable security definer set search_path = '' as $$
  with l as materialized (
    select b.listing_id, b.category, b.sku, b.page->>'title' as title, public.title_words(b.page->>'title') as w,
           public.title_head(b.page->>'title') as h,
           b.media->0->>'id' as pic, (t.financials->>'price')::numeric as mn,
           coalesce(c.head_listing_id, b.listing_id) as head
      from public.brain_listings b
      join public.public_snapshot_pages p on (p.store_code, p.listing_id) = (b.store_code, b.listing_id)
      left join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku)
      left join public.public_snapshot_colours c on (c.store_code, c.listing_id) = (b.store_code, b.listing_id)
     where b.store_code = p_store and b.paused is null)
  select x.listing_id, y.listing_id, s.n, round(s.n::numeric / greatest(1, least(cardinality(x.w), cardinality(y.w))), 2),
         x.pic is not null and x.pic = y.pic, x.title, y.title
    from l x join l y on x.listing_id < y.listing_id and x.head <> y.head
    cross join lateral (select count(*)::integer as n from unnest(x.w) u where u = any (y.w)) s
   where ((x.pic is not null and x.pic = y.pic)
          or (x.category = y.category and s.n >= 3
              and s.n::numeric / greatest(1, least(cardinality(x.w), cardinality(y.w))) >= 0.5
              and ((x.mn is not null and y.mn is not null and abs(x.mn - y.mn) <= 0.15 * greatest(x.mn, y.mn))
                   or s.n::numeric / greatest(1, least(cardinality(x.w), cardinality(y.w))) >= 0.7))
          or (x.category = y.category and public.same_supplier_line(x.sku, y.sku)
              and (select count(*) from unnest(x.h) u where u = any (y.h)) >= 2))
     and not exists (select 1 from public.store_duplicate_reviews r
                      where (r.store_code, r.listing_a, r.listing_b) = (p_store, x.listing_id, y.listing_id));
$$;
revoke all on function public.store_twin_candidates(text) from public, anon, authenticated;
grant execute on function public.store_twin_candidates(text) to service_role;

create or replace function public.brain_run_twin_hold(p_store text, p_run uuid) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare n integer;
begin
  with pick as materialized (
    select a.product_id, a.variation_id, a.category, a.score, public.title_words(a.content->>'title') as w,
           public.title_head(a.content->>'title') as h, t.sku,
           a.content->'pictures'->'order'->>0 as pic, (t.financials->>'price')::numeric as mn
      from public.brain_product_analysis a
      left join public.taager_catalog t on (t.market, t.product_id, t.variant_id) = (p_store, a.product_id, a.variation_id)
     where a.run_id = p_run and a.store_code = p_store and a.stage = 'selected' and a.owner_decision is null
       and jsonb_typeof(a.content) = 'object' and a.decision->>'not_a_duplicate' is null),
  other as materialized (
    select b.listing_id::text as ref, b.category, public.title_words(b.page->>'title') as w,
           public.title_head(b.page->>'title') as h, b.sku, b.media->0->>'id' as pic,
           (t.financials->>'price')::numeric as mn, null::bigint as product_id, null::numeric as score
      from public.brain_listings b left join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku)
     where b.store_code = p_store and coalesce(b.paused->>'kind', '') <> 'retired'
    union all
    select 'pick:' || product_id, category, w, h, sku, pic, mn, product_id, score from pick),
  hit as (
    select distinct on (x.product_id, x.variation_id) x.product_id, x.variation_id, y.ref
      from pick x join other y on (y.product_id is null or y.product_id <> x.product_id)
       -- of two picks that look alike, the better-ranked one goes on
       and (y.product_id is null or y.score > x.score or (y.score = x.score and y.product_id < x.product_id))
      cross join lateral (select count(*)::integer as n from unnest(x.w) u where u = any (y.w)) s
     where (x.pic is not null and x.pic = y.pic)
        or (x.category = y.category and s.n >= 3
            and s.n::numeric / greatest(1, least(cardinality(x.w), cardinality(y.w))) >= 0.5
            and ((x.mn is not null and y.mn is not null and abs(x.mn - y.mn) <= 0.15 * greatest(x.mn, y.mn))
                 or s.n::numeric / greatest(1, least(cardinality(x.w), cardinality(y.w))) >= 0.7))
        or (x.category = y.category and public.same_supplier_line(x.sku, y.sku)
            and (select count(*) from unnest(x.h) u where u = any (y.h)) >= 2)
     order by x.product_id, x.variation_id, y.ref)
  update public.brain_product_analysis a
     set decision = a.decision || jsonb_build_object('needs_owner_review', true, 'possible_duplicate_of', h.ref), updated_at = now()
    from hit h
   where a.run_id = p_run and a.store_code = p_store and (a.product_id, a.variation_id) = (h.product_id, h.variation_id);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.brain_run_twin_hold(text, uuid) from public, anon, authenticated;
grant execute on function public.brain_run_twin_hold(text, uuid) to service_role;
