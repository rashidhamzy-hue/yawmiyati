-- Owner: the Taager product ids of everything listed on the store, for the "Taager add" bookmarklet's pick list.
-- The connector WooCommerce site must hold these products (by Taager's own import) before orders can go through.
create or replace function public.owner_store_taager_ids(p_store text) returns bigint[]
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select array_agg(distinct b.taager_product_id order by b.taager_product_id)
                     from public.brain_listings b join public.country_listings l on (l.store_code, l.id) = (b.store_code, b.listing_id)
                    where b.store_code = p_store and l.status = 'published' and b.taager_product_id is not null), '{}');
end $$;
revoke all on function public.owner_store_taager_ids(text) from public, anon;
grant execute on function public.owner_store_taager_ids(text) to authenticated;
