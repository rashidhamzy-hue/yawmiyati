-- Owner, 29 Dec 2026. (1) Hemp, hashish, cannabis and CBD are never sold in any store: no build, sync or session can show one.
-- (2) A product whose main picture no session approved is not shown, however it comes back: until now only a product hidden by hand was
-- checked, and UAE 10120 came back by itself with Taager's stock. (3) UAE 10120 off sale for good; seven more of the same kind hidden.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql set check_function_bodies = off as $$
declare v text := pg_get_functiondef(p_fn::regprocedure);
begin
  if (length(v) - length(replace(v, p_old, ''))) / length(p_old) <> 1 then raise exception '% is not what this migration expects', p_fn; end if;
  execute replace(v, p_old, p_new);
end $$;

/* The same rule as neverSoldPlant (selection.ts): change both, and both tests. Lawn grass, angelica, cauliflower and a bomb are not meant. */
create function public.never_sold_plant(p_text text) returns boolean language sql immutable set search_path = '' as $$
  select p_text ~* '(hemp|hash(i|ee)sh|cannab|cbd|thc|mari[jh]uana|قن[ًٌٍَُِّْ]*ب|ح[ًٌٍَُِّْ]*ش[ًٌٍَُِّْ]*ي[ًٌٍَُِّْ]*ش|ك[اَ]*نابي|قنابيد|مار[اي]?[يجهو]*[اَ]?نا)'
    and ' ' || regexp_replace(translate(regexp_replace(regexp_replace(lower(p_text), '\\[nrt]', ' ', 'g'), '[ً-ٟـ]', '', 'g'), 'أإآةى', 'اااهي'),
          '(قص|قطع|جز|تشذيب|تهذيب|جزازه|قصاصه|مقص|ماكينه) +(ال|لل)?حشيش(?![ء-ي])|حشيش +(ال)?(صناعي|اصطناعي|ضار)(?![ء-ي])', ' ', 'g') || ' '
      ~ '[^a-z0-9](hemp[a-z]*|hash(i|ee)sh[a-z]*|cannab[a-z]*|cbd|thc|mari[jh]uana)[^a-z0-9]|[^ء-ي][وفبكل]?(ال|لل)?(قنب(ي|يه)?|حشيش|حشيشه +(ال)?افغاني?ه|كانابيس|كنابيس|قنابيديول|كانابيديول|ماريجوانا|ماريوانا|مارجوانا|ماريهوانا)[^ء-ي]'
$$;
/* Taager's own words for a product: its name, its text and its options, and those of every piece of a set. */
create function public.taager_never_sold(p_market text, p_sku text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.taager_catalog t where t.market = p_market and (t.sku = p_sku or t.sku in (
        select i->>'sku' from public.taager_catalog s, jsonb_array_elements(case when jsonb_typeof(s.detail->'variant'->'bundleItems') = 'array' then s.detail->'variant'->'bundleItems' else '[]'::jsonb end) i
         where s.market = p_market and s.sku = p_sku))
      and public.never_sold_plant(concat_ws(' ', t.name, t.listing::text, t.detail::text)))
$$;
/* Every way a product or its page reaches the store writes brain_listings: here it is taken off for good at once. */
create function public.brain_listings_never_sold() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.paused->>'kind' is distinct from 'retired' and (public.never_sold_plant(concat_ws(' ', new.page::text, new.extras::text)) or public.taager_never_sold(new.store_code, new.sku)) then
    new.paused := jsonb_build_object('by', 'brain', 'kind', 'retired', 'at', now(), 'was', new.paused, 'reason', 'never sold: hemp, hashish, cannabis or CBD (owner, 29 Dec 2026)');
  end if;
  return new;
end $$;
create trigger brain_listings_never_sold before insert or update of page, extras, sku, paused on public.brain_listings for each row execute function public.brain_listings_never_sold();
/* A sync that brings such words into a product we already have, or into a piece of one of our sets. */
create function public.taager_catalog_never_sold() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if public.never_sold_plant(concat_ws(' ', new.name, new.listing::text, new.detail::text)) then
    update public.brain_listings b set paused = b.paused, updated_at = now()
     where b.store_code = new.market and b.paused->>'kind' is distinct from 'retired'
       and (b.sku = new.sku or exists (select 1 from public.taager_catalog s where s.market = new.market and s.sku = b.sku and s.detail->'variant'->'bundleItems' @> jsonb_build_array(jsonb_build_object('sku', new.sku))));
  end if;
  return null;
end $$;
create trigger taager_catalog_never_sold after insert or update of name, listing, detail on public.taager_catalog for each row execute function public.taager_catalog_never_sold();
revoke all on function public.never_sold_plant(text), public.taager_never_sold(text, text), public.brain_listings_never_sold(), public.taager_catalog_never_sold() from public, anon, authenticated;
grant execute on function public.never_sold_plant(text), public.taager_never_sold(text, text) to service_role;

-- UAE 10120 for good (its set holds the oil 6810), and the seven that would come back with Taager's stock, until a session approved a picture.
select public.brain_retire_listing('ae', array(select listing_id from public.brain_listings where store_code = 'ae' and taager_product_id = 10120),
  'never sold: hemp, hashish, cannabis or CBD, and a hair-growth claim (owner, 29 Dec 2026)');
update public.brain_listings b
   set paused = jsonb_build_object('by', 'brain', 'kind', 'main_picture', 'at', now(), 'reason', 'No session approved its first picture (owner, 29 Dec 2026). It comes back once one is approved.',
         'seen', coalesce((select jsonb_agg(regexp_replace(u, '^.*/', '')) from public.taager_catalog t, jsonb_array_elements_text(case when jsonb_typeof(t.detail->'variant'->'images') = 'array' then t.detail->'variant'->'images' else '[]'::jsonb end) u
                            where (t.market, t.sku) = (b.store_code, b.sku)), '[]'::jsonb)), updated_at = now()
 where (b.store_code, b.taager_product_id) in (('ae', 12398), ('ae', 22957), ('om', 21469), ('sa', 15012), ('sa', 18594), ('sa', 22872), ('sa', 23016))
   and b.paused is null and (b.extras->>'main_picture_ok') is distinct from (b.media->0->>'id');

-- The owner's limit: more than 10 products on sale hidden by the picture rule in one store = stop.
do $$ declare r record; begin
  for r in select b.store_code, count(*) as n from public.brain_listings b join public.public_snapshot_pages p on (p.store_code, p.listing_id) = (b.store_code, b.listing_id)
            where b.paused is null and (b.extras->>'main_picture_ok') is distinct from (b.media->0->>'id') group by 1 having count(*) > 10 loop
    raise exception 'the picture rule would hide % products on sale in %', r.n, r.store_code; end loop;
end $$;
select pg_temp.swap('public.brain_listing_state_base(text)', $o$<> coalesce(bp.contents, '[]'::jsonb) then 'bundle_contents_changed'
$o$, $n$<> coalesce(bp.contents, '[]'::jsonb) then 'bundle_contents_changed'
      -- However it comes back (stock, a sync, a new picture): only with a first picture a session approved.
      when (b.extras->>'main_picture_ok') is distinct from (b.media->0->>'id') then 'picture_not_approved'
$n$);
-- An approval given or lost shows or hides the product, so it counts as a real change, not as page text.
select pg_temp.swap('public.public_snapshot_mark_brain_listings()', $o$o.taager_product_id, o.taager_variant_id, o.category, o.not_featured)$o$,
  $n$o.taager_product_id, o.taager_variant_id, o.category, o.not_featured, (o.extras->>'main_picture_ok') is distinct from (o.media->0->>'id'))$n$);
select pg_temp.swap('public.public_snapshot_mark_brain_listings()', $o$n.taager_product_id, n.taager_variant_id, n.category, n.not_featured)$o$,
  $n$n.taager_product_id, n.taager_variant_id, n.category, n.not_featured, (n.extras->>'main_picture_ok') is distinct from (n.media->0->>'id'))$n$);
