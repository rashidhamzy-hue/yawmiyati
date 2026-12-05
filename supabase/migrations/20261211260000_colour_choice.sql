-- 5 Dec 2026: one product, one card, for colours too. Taager sells some products as one SKU per colour (the Umrah hooded
-- abaya: SA0201R20099BLACK and ...WHITE), and the store showed a card for each. A colour group is the shown products whose
-- SKUs are the same stem followed by a colour word. Lists and search show one card per group (the cheapest colour, then
-- by slug); every colour keeps its own page, and each page lists the group's colours so she can switch.

create or replace function public.store_colour_rows(p_store text)
returns table(head_listing_id uuid, listing_id uuid, slug text, colour text, price_minor bigint)
language sql stable security definer set search_path to '' as $$
  with s as materialized (
    select st.listing_id, st.slug, st.price_minor, m[1] as stem, case lower(m[2]) when 'gray' then 'grey' else lower(m[2]) end as colour
      from public.brain_listing_state(p_store) st
      cross join lateral regexp_match(st.sku, '^(.+?)(WHITE|BLACK|RED|BLUE|PINK|GREY|GRAY|BEIGE|BROWN|GREEN|GOLD|SILVER|PURPLE|NAVY)$') m
     where st.hidden_reason is null and m is not null),
  g as (select s.stem from s group by s.stem having count(*) >= 2 and count(distinct s.colour) = count(*))
  select first_value(s.listing_id) over (partition by s.stem order by s.price_minor, s.slug), s.listing_id, s.slug, s.colour, s.price_minor
    from s join g on g.stem = s.stem
$$;
revoke all on function public.store_colour_rows(text) from public, anon, authenticated;

-- Kept beside the snapshot, so visitors' searches never compute it.
create table if not exists public.public_snapshot_colours(
  store_code text not null references public.stores(code) on delete cascade,
  listing_id uuid not null,
  head_listing_id uuid not null,
  primary key (store_code, listing_id)
);
alter table public.public_snapshot_colours enable row level security;
revoke all on public.public_snapshot_colours from public, anon, authenticated;

do $patch$
declare d text; n text;
begin
  -- Lists: one card per colour group.
  d := pg_get_functiondef('public.public_catalog_live(text)'::regprocedure);
  n := replace(d, $a$ ), k as materialized (select * from public.store_listing_perks(p_store))$a$,
                  $a$ ), k as materialized (select * from public.store_listing_perks(p_store)),
 col as materialized (select r.listing_id from public.store_colour_rows(p_store) r where r.head_listing_id <> r.listing_id)$a$);
  n := replace(n, $a$ from shown s left join k on k.listing_id=s.listing_id$a$,
                  $a$ from shown s left join k on k.listing_id=s.listing_id
 where s.listing_id not in (select col.listing_id from col)$a$);
  if n = d or position('col as materialized' in n) = 0 or position('not in (select col.listing_id from col)' in n) = 0 then raise exception 'public_catalog_live patch did not apply'; end if;
  execute n;

  -- Pages: every colour of the group, this one marked.
  foreach d in array array[pg_get_functiondef('public.public_product_pages_live(text)'::regprocedure)] loop
    n := replace(d, $a$ d as materialized (select * from public.store_daily_live(p_store))$a$,
                    $a$ d as materialized (select * from public.store_daily_live(p_store)),
 col as materialized (select * from public.store_colour_rows(p_store))$a$);
    n := replace(n, $a$'stock_signal',case when t.detail->'variant'->>'availability'='available_with_low_qty' then 'low' end,$a$,
                    $a$'stock_signal',case when t.detail->'variant'->>'availability'='available_with_low_qty' then 'low' end,
   'colours',(select jsonb_agg(jsonb_build_object('slug',x.slug,'colour',x.colour,'current',x.listing_id=c.listing_id) order by x.price_minor,x.slug)
                from col x join col y on y.head_listing_id=x.head_listing_id where y.listing_id=c.listing_id),$a$);
    if n = d or position($a$'colours'$a$ in n) = 0 or position('col as materialized' in n) = 0 then raise exception 'public_product_pages_live patch did not apply'; end if;
    execute n;
  end loop;
  d := pg_get_functiondef('public.public_product_page_live_one(text,text)'::regprocedure);
  n := replace(d, $a$'stock_signal',case when t.detail->'variant'->>'availability'='available_with_low_qty' then 'low' end,$a$,
                  $a$'stock_signal',case when t.detail->'variant'->>'availability'='available_with_low_qty' then 'low' end,
   'colours',(select jsonb_agg(jsonb_build_object('slug',x.slug,'colour',x.colour,'current',x.listing_id=c.listing_id) order by x.price_minor,x.slug)
                from public.store_colour_rows(p_store) x where x.head_listing_id=(select y.head_listing_id from public.store_colour_rows(p_store) y where y.listing_id=c.listing_id)),$a$);
  if n = d then raise exception 'public_product_page_live_one patch did not apply'; end if;
  execute n;

  -- Search: one result per colour group, from the snapshot (or computed once when the snapshot stands aside).
  d := pg_get_functiondef('public.public_catalog_search(text,text,integer)'::regprocedure);
  n := replace(d, $a$ ), candidates as ($a$,
                  $a$ ), other_colour as materialized (
  select sc.listing_id from public.public_snapshot_colours sc where v_snap and sc.store_code = p_store and sc.head_listing_id <> sc.listing_id
  union all
  select r.listing_id from public.store_colour_rows(p_store) r where not v_snap and r.head_listing_id <> r.listing_id
 ), candidates as ($a$);
  n := replace(n, $a$  from rel c
 )$a$, $a$  from rel c where c.listing_id not in (select o.listing_id from other_colour o)
 )$a$);
  if n = d or position('other_colour' in n) = 0 or position('not in (select o.listing_id from other_colour o)' in n) = 0 then raise exception 'public_catalog_search patch did not apply'; end if;
  execute n;

  -- The snapshot keeps the colour groups.
  d := pg_get_functiondef('public.public_snapshot_refresh(text)'::regprocedure);
  n := replace(d, $a$    delete from public.public_snapshot_moves where store_code = p_store;
    update$a$, $a$    delete from public.public_snapshot_moves where store_code = p_store;
    delete from public.public_snapshot_colours where store_code = p_store;
    update$a$);
  n := replace(n, $a$  delete from public.public_snapshot_moves where store_code = p_store;
  insert into public.public_snapshot_moves$a$, $a$  delete from public.public_snapshot_colours where store_code = p_store;
  insert into public.public_snapshot_colours(store_code, listing_id, head_listing_id)
  select p_store, r.listing_id, r.head_listing_id from public.store_colour_rows(p_store) r;
  delete from public.public_snapshot_moves where store_code = p_store;
  insert into public.public_snapshot_moves$a$);
  if n = d or position('insert into public.public_snapshot_colours' in n) = 0 or position('delete from public.public_snapshot_colours where store_code = p_store;
    update' in n) = 0 then raise exception 'public_snapshot_refresh patch did not apply'; end if;
  execute n;
end $patch$;
