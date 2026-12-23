-- Session 20 (23 Dec 2026), owner's order for the products left out over their quantity prices: sold as single pieces only, with
-- no quantity offer on their pages. The builder drops the offers where Taager charges more per piece for several; for some of these
-- products Taager's quantity prices have changed since, so the order itself is kept here and every offer step obeys it.
create table if not exists public.store_singles_only (
  store_code text not null references public.stores(code),
  taager_product_id bigint not null,
  reason text not null,
  created_at timestamptz not null default now(),
  primary key (store_code, taager_product_id)
);
alter table public.store_singles_only enable row level security;
revoke all on public.store_singles_only from public, anon, authenticated;
comment on table public.store_singles_only is 'Products the owner sells as single pieces only: no quantity offer of any kind is saved for them.';

create or replace function public.store_singles_only_listing(p_store text, p_listing uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.brain_listings b join public.store_singles_only s
                    on (s.store_code, s.taager_product_id) = (b.store_code, b.taager_product_id)
                  where (b.store_code, b.listing_id) = (p_store, p_listing))
$$;
revoke all on function public.store_singles_only_listing(text, uuid) from public, anon, authenticated;

-- The page itself carries no quantity offer.
create or replace function public.brain_listings_singles_only() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if jsonb_array_length(case when jsonb_typeof(new.extras->'quantity_offers') = 'array' then new.extras->'quantity_offers' else '[]'::jsonb end) > 0
     and exists (select 1 from public.store_singles_only s where (s.store_code, s.taager_product_id) = (new.store_code, new.taager_product_id)) then
    new.extras := jsonb_set(new.extras, '{quantity_offers}', '[]'::jsonb);
  end if;
  return new;
end $$;
revoke all on function public.brain_listings_singles_only() from public, anon, authenticated;
drop trigger if exists brain_listings_singles_only on public.brain_listings;
create trigger brain_listings_singles_only before insert or update of extras on public.brain_listings
  for each row execute function public.brain_listings_singles_only();

-- No standing and no daily deal for several pieces: the row is not saved.
create or replace function public.store_offers_singles_only() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.listing_id is not null and coalesce(new.quantity, 1) > 1 and new.status in ('proposed', 'approved')
     and public.store_singles_only_listing(new.store_code, new.listing_id) then
    return null;
  end if;
  return new;
end $$;
revoke all on function public.store_offers_singles_only() from public, anon, authenticated;
drop trigger if exists store_offers_singles_only on public.store_offers;
create trigger store_offers_singles_only before insert or update on public.store_offers
  for each row execute function public.store_offers_singles_only();
drop trigger if exists store_daily_offers_singles_only on public.store_daily_offers;
create trigger store_daily_offers_singles_only before insert or update on public.store_daily_offers
  for each row execute function public.store_offers_singles_only();

insert into public.store_singles_only(store_code, taager_product_id, reason)
select x.s, i, 'owner, 23 Dec 2026: single pieces only'
  from (values
    ('eg', array[1346,1429,9748,9934,9941,10756,10793,11055,11221,11385,12093,12438,12606,13438,14006,14962,15540,18541,18748,18792,18898,19488,19692,20159,21121]::bigint[]),
    ('sa', array[12877,14114,14203,15275,15919,17839,19611,19810,21933,21982]::bigint[]),
    ('om', array[16728,20922,21460,21481,22231]::bigint[]),
    ('ae', array[22337]::bigint[])) x(s, ids), unnest(x.ids) i
on conflict do nothing;
