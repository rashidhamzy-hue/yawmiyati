-- One product, one card (20261211090000_product_families.sql) hid a Taager pack as its own product. Its old link
-- (shared, indexed, in an ad) then showed "not found". The detail read now answers that link with its card, and the
-- storefront moves the page there with a 301.

create table if not exists public.public_snapshot_moves(
  store_code text not null references public.stores(code) on delete cascade,
  slug text not null,
  to_slug text not null,
  primary key (store_code, slug)
);
alter table public.public_snapshot_moves enable row level security;
revoke all on public.public_snapshot_moves from public, anon, authenticated;

-- The old link of each folded pack, and the link of the card it folds into (a card that is on the store).
create or replace function public.public_listing_moves_live(p_store text)
returns table(slug text, to_slug text)
language sql stable security definer set search_path to '' as $$
  with st as materialized (select * from public.brain_listing_state(p_store))
  select distinct on (m.slug) m.slug, h.slug
  from st m
  join public.store_listing_families(p_store) f on f.listing_id = m.listing_id and f.head_listing_id <> m.listing_id
  join st h on h.listing_id = f.head_listing_id and h.hidden_reason is null
  where m.hidden_reason = 'in_family' and m.slug is not null and h.slug is not null and m.slug <> h.slug
  order by m.slug, h.slug
$$;
revoke all on function public.public_listing_moves_live(text) from public, anon, authenticated;

create or replace function public.public_catalog_detail(p_store text, p_slug text)
returns table(listing_id uuid, slug text, title text, description text, price_minor text, currency text)
language plpgsql stable security definer set search_path to '' as $function$
begin
  if not exists (select 1 from public.stores st where st.code = p_store and st.catalog_release_enabled) then return; end if;
  if public.public_snapshot_ok(p_store) then
    return query select p.listing_id, p.slug, p.title, p.description, p.price_minor, p.currency from public.public_snapshot_pages p where p.store_code = p_store and p.slug = p_slug;
    if not found then
      -- A folded pack's old link answers with its card (the storefront moves the page there).
      return query select p.listing_id, p.slug, p.title, p.description, p.price_minor, p.currency
        from public.public_snapshot_moves m join public.public_snapshot_pages p on (p.store_code, p.slug) = (m.store_code, m.to_slug)
       where m.store_code = p_store and m.slug = p_slug limit 1;
    end if;
  else
    return query select * from public.current_catalog_release(p_store) c where c.slug = p_slug limit 1;
    if not found then
      return query select c.* from public.public_listing_moves_live(p_store) m join public.current_catalog_release(p_store) c on c.slug = m.to_slug
       where m.slug = p_slug limit 1;
    end if;
  end if;
end $function$;

-- The snapshot keeps the moved links beside the pages.
do $patch$
declare d text; n text;
begin
  d := pg_get_functiondef('public.public_snapshot_refresh(text)'::regprocedure);
  n := replace(d,
    $a$    delete from public.public_snapshot_pages where store_code = p_store;
    update public.public_snapshot set built_at = now()$a$,
    $a$    delete from public.public_snapshot_pages where store_code = p_store;
    delete from public.public_snapshot_moves where store_code = p_store;
    update public.public_snapshot set built_at = now()$a$);
  n := replace(n,
    $a$  get diagnostics v_n = row_count;
$a$,
    $a$  get diagnostics v_n = row_count;
  delete from public.public_snapshot_moves where store_code = p_store;
  insert into public.public_snapshot_moves(store_code, slug, to_slug)
  select p_store, m.slug, m.to_slug from public.public_listing_moves_live(p_store) m
   where exists (select 1 from public.public_snapshot_pages p where p.store_code = p_store and p.slug = m.to_slug)
     and not exists (select 1 from public.public_snapshot_pages p where p.store_code = p_store and p.slug = m.slug);
$a$);
  if n = d or position('public_snapshot_moves where store_code = p_store;
    update' in n) = 0 or position('insert into public.public_snapshot_moves' in n) = 0 then
    raise exception 'public_snapshot_refresh patch did not apply';
  end if;
  execute n;
end $patch$;
