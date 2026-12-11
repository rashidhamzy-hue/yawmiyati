-- Session 13 (11 Dec 2026): duplicates must be caught by the system, not by the owner.
--   title_words(text)            the words of a title, reduced so «فطور» meets «إفطار» and «قلاية» meets «مقلاة».
--   store_duplicate_reviews      pairs a session looked at side by side and judged to be different products.
--   store_twin_candidates(store) every pair of shown products that looks like one product and has no such verdict.
--                                The nightly run reports them (learn/daily.ts, step "duplicates").
--   brain_run_twin_hold(store, run)  before a publish, holds a pick whose page looks like a live product or like
--                                another pick of the same build (needs_owner_review, possible_duplicate_of).
-- A pair "looks like one product" when the two share their first picture, or sit in one section and share at least
-- three title words that are half of the shorter title, with Taager minimums within 15% (or 70% of the words).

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
  ) q where length(w) >= 2;
$$;

create table if not exists public.store_duplicate_reviews (
  store_code text not null references public.stores(code),
  listing_a uuid not null,
  listing_b uuid not null,
  verdict text not null default 'different' check (verdict = 'different'),
  reason text not null check (btrim(reason) <> ''),
  reviewed_at timestamptz not null default now(),
  primary key (store_code, listing_a, listing_b),
  check (listing_a < listing_b)
);
alter table public.store_duplicate_reviews enable row level security;
revoke all on public.store_duplicate_reviews from public, anon, authenticated;
grant select, insert, update, delete on public.store_duplicate_reviews to service_role;

create or replace function public.store_twin_candidates(p_store text)
returns table (listing_a uuid, listing_b uuid, shared integer, overlap numeric, same_picture boolean, title_a text, title_b text)
language sql stable security definer set search_path = '' as $$
  with l as materialized (
    select b.listing_id, b.category, b.page->>'title' as title, public.title_words(b.page->>'title') as w,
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
                   or s.n::numeric / greatest(1, least(cardinality(x.w), cardinality(y.w))) >= 0.7)))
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
           a.content->'pictures'->'order'->>0 as pic, (t.financials->>'price')::numeric as mn
      from public.brain_product_analysis a
      left join public.taager_catalog t on (t.market, t.product_id, t.variant_id) = (p_store, a.product_id, a.variation_id)
     where a.run_id = p_run and a.store_code = p_store and a.stage = 'selected' and a.owner_decision is null
       and jsonb_typeof(a.content) = 'object' and a.decision->>'not_a_duplicate' is null),
  other as materialized (
    select b.listing_id::text as ref, b.category, public.title_words(b.page->>'title') as w, b.media->0->>'id' as pic,
           (t.financials->>'price')::numeric as mn, null::bigint as product_id, null::numeric as score
      from public.brain_listings b left join public.taager_catalog t on (t.market, t.sku) = (b.store_code, b.sku)
     where b.store_code = p_store and coalesce(b.paused->>'kind', '') <> 'retired'
    union all
    select 'pick:' || product_id, category, w, pic, mn, product_id, score from pick),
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

-- Publishing a session build runs the hold first. A session that looked at a held pick beside the product it
-- resembles and found them different sends "not_duplicates": [product ids] with the publish.
do $patch$
declare d text; n text;
begin
  d := pg_get_functiondef('public.brain_session_control(jsonb)'::regprocedure);
  n := replace(d, $a$    r := public.brain_claude_publish(v_store, v_run, v_ids);
    return r || jsonb_build_object('price_checked', v_cleared);$a$,
    $a$    if jsonb_typeof(p->'not_duplicates') = 'array' then
      update public.brain_product_analysis a
         set decision = (a.decision - 'possible_duplicate_of') || jsonb_build_object('not_a_duplicate', 'Looked at side by side by a Claude session.')
                        || case when a.decision ? 'possible_duplicate_of' then jsonb_build_object('needs_owner_review', false) else '{}'::jsonb end,
             updated_at = now()
       where a.run_id = v_run and a.store_code = v_store and a.stage = 'selected' and a.owner_decision is null
         and a.product_id::text in (select x from jsonb_array_elements_text(p->'not_duplicates') x);
    end if;
    v_n := public.brain_run_twin_hold(v_store, v_run);
    r := public.brain_claude_publish(v_store, v_run, v_ids);
    return r || jsonb_build_object('price_checked', v_cleared, 'held_as_possible_duplicates', v_n);$a$);
  if n = d or position('brain_run_twin_hold' in n) = 0 then raise exception 'brain_session_control patch did not apply'; end if;
  execute n;
end $patch$;
