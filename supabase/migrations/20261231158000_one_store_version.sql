-- One version per store (owner, 28 Dec 2026: "no place may keep the old value"; docs/handoff/ADS-SOCIAL-2026-12-28.md, section 12).
--   The Worker kept its copies of the catalogue, a product page, the offers and the daily offers each for itself, up to 30 minutes: after a sync the section
--   could show the new price and the product page the old one. The prepared copy now carries a version, the same only while nothing a shopper reads has
--   changed. The Worker asks for it once a minute (a few bytes) and lets every copy of an older version go at the same moment.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql set check_function_bodies = off as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin
  if n <> 1 then raise exception '%: % matches for %', p_fn, n, left(p_old, 90); end if;
  execute replace(v, p_old, p_new);
end $$;

alter table public.public_snapshot add column version text;
comment on column public.public_snapshot.version is 'Changes when, and only when, something a shopper reads from this copy changed.';
select pg_temp.swap('public.public_snapshot_refresh(text)', $o$  update public.public_snapshot set build_ms = v_ms where store_code = p_store;$o$, $n$  update public.public_snapshot s set build_ms = v_ms, version = md5(concat_ws('|', s.catalog::text, s.store_offers::text, s.daily_offers::text,
      (select string_agg(md5(concat_ws('|', p.slug, p.price_minor, p.title, p.description, p.page::text)), '' order by p.slug) from public.public_snapshot_pages p where p.store_code = p_store),
      (select string_agg(m.slug || '>' || m.to_slug, ',' order by m.slug) from public.public_snapshot_moves m where m.store_code = p_store)))
   where s.store_code = p_store;$n$);

/* While a change of ours waits for the next rebuild, the answers are cut down to what still holds (public_snapshot_overlay): that is a version of its own. Null = no version known. */
create function public.public_store_version(p_store text) returns text language sql stable security definer set search_path = '' as $$
  select case when not st.catalog_release_enabled then 'off'
              when public.public_snapshot_ok(p_store) then s.version
              when public.public_snapshot_held(p_store) then s.version || '~' || coalesce((select max(c.id) from public.public_snapshot_changes c where not c.soft and (c.store_code is null or c.store_code = p_store)), 0) end
    from public.stores st left join public.public_snapshot s on s.store_code = st.code where st.code = p_store
$$;
revoke all on function public.public_store_version(text) from public, anon, authenticated, service_role;
grant execute on function public.public_store_version(text) to anon, authenticated, service_role;
