-- 5 Dec 2026: Taager's own best-seller and featured lists, as a demand signal for choosing products.
-- Owner: "there are sections like منتجات مميزة, الخصم على الكميات, سعر خاص عند الشراء مع منتج آخر, عروض لفترة محدودة,
-- المنتجات الأكثر مبيعاً — if useful, use them". Three of the five are already in every product's own data (quantity tiers,
-- second_placement, sale). The other two are not: Taager's best-seller ranking and its featured picks. The owner-run sync
-- (tools/taager/sync.js v6) reads them per country; they are stored here privately and only rank products when the brain
-- chooses what to build. They are Taager-wide (all merchants), so they are never shown to shoppers as "best seller".
create table public.taager_sections (
  market text not null check (market in ('sa','ae','om','eg','iq')),
  section text not null check (section in ('best_seller','featured')),
  sku text not null check (sku ~ '^[A-Za-z0-9_-]{1,80}$'),
  rank integer not null check (rank between 1 and 1000),
  read_at timestamptz,
  imported_at timestamptz not null default now(),
  primary key (market, section, sku)
);
alter table public.taager_sections enable row level security;
revoke all on public.taager_sections from public, anon, authenticated;

-- Owner import: each section given replaces that market's stored list (a section missing from the file is kept).
create function public.taager_sections_import(p_store text, p_sections jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s text; v jsonb; n integer; v_out jsonb := '{}'::jsonb;
begin
  if not public.brain_is_member(p_store) then raise exception 'forbidden' using errcode = '42501'; end if;
  if jsonb_typeof(p_sections) is distinct from 'object' then raise exception 'invalid_payload' using errcode = '22023'; end if;
  for s, v in select * from jsonb_each(p_sections) loop
    if s not in ('best_seller', 'featured') then continue; end if;
    if jsonb_typeof(v->'skus') is distinct from 'array' or jsonb_array_length(v->'skus') > 1000 then raise exception 'invalid_payload' using errcode = '22023'; end if;
    -- A list that came back empty (the page did not load) never erases the stored one.
    if jsonb_array_length(v->'skus') = 0 then v_out := v_out || jsonb_build_object(s, 'kept'); continue; end if;
    delete from public.taager_sections where market = p_store and section = s;
    insert into public.taager_sections(market, section, sku, rank, read_at)
    select p_store, s, x.sku, min(x.n)::integer, nullif(v->>'read_at', '')::timestamptz
      from jsonb_array_elements_text(v->'skus') with ordinality as x(sku, n)
     where x.sku ~ '^[A-Za-z0-9_-]{1,80}$'
     group by x.sku;
    get diagnostics n = row_count;
    v_out := v_out || jsonb_build_object(s, n);
  end loop;
  return v_out;
end $$;
revoke all on function public.taager_sections_import(text, jsonb) from public, anon;
grant execute on function public.taager_sections_import(text, jsonb) to authenticated;
