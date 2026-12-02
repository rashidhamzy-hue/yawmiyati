-- 2 Dec 2026: the shopper's review of every live product page (page-review.ts). One row per review; the store check
-- names a product whose latest review (made after its last change) found a problem ("shopper_review"). Server only.
create table if not exists public.listing_reviews (
  id uuid primary key default gen_random_uuid(),
  store_code text not null,
  listing_id uuid not null,
  reviewed_at timestamptz not null default now(),
  verdict text not null check (verdict in ('ok', 'fix', 'hide')),
  problems jsonb not null default '[]'::jsonb check (jsonb_typeof(problems) = 'array'),
  model text,
  cost_microusd bigint not null default 0
);
create index if not exists listing_reviews_latest on public.listing_reviews (store_code, listing_id, reviewed_at desc);
alter table public.listing_reviews enable row level security;
revoke all on public.listing_reviews from anon, authenticated;
grant select, insert on public.listing_reviews to service_role;

-- Latest review per product, for the owner page (members) and the store check.
create or replace function public.listing_review_latest_core(p_store text)
returns table (listing_id uuid, reviewed_at timestamptz, verdict text, problems jsonb)
language sql stable security definer set search_path = '' as $$
  select distinct on (r.listing_id) r.listing_id, r.reviewed_at, r.verdict, r.problems
    from public.listing_reviews r where r.store_code = p_store
   order by r.listing_id, r.reviewed_at desc
$$;
revoke all on function public.listing_review_latest_core(text) from public, anon, authenticated;
grant execute on function public.listing_review_latest_core(text) to service_role;

do $$
declare
  s text := pg_get_functiondef('public.store_check_core(text)'::regprocedure);
  a constant text := $a$      case when p.category is null then 'no_category' end,$a$;
  b constant text := $b$      case when p.category is null then 'no_category' end,
      case when exists (select 1 from public.listing_review_latest_core(p_store) rv join public.brain_listings bl on bl.store_code = p_store and bl.listing_id = rv.listing_id
                         where rv.listing_id = p.listing_id and rv.verdict in ('fix', 'hide') and rv.reviewed_at >= bl.updated_at) then 'shopper_review' end,$b$;
begin
  if position('shopper_review' in s) > 0 then return; end if;
  if (length(s) - length(replace(s, a, ''))) / length(a) <> 1 then raise exception 'store_check_anchor'; end if;
  execute replace(s, a, b);
end $$;
