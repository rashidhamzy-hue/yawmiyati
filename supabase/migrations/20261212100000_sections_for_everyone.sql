-- 10 Dec 2026, owner decisions: Yawmiyati is for everyone (men, women, families) and sells no fashion.
-- The store's sections become: kids, home, kitchen, beauty, wellness, organize (as before) and five new ones:
--   cleaning (cleaning and laundry), appliances (home appliances), grooming (men's grooming), tools (household hand
--   tools), car (small car accessories). "fashion" is gone: no product can be published into it again.
-- The same list lives in selection.ts (STORE_CATEGORIES) and public-catalog.ts (PUBLIC_CATEGORY_SLUGS).
-- Quantity deals by our own rule (no Taager tier): beauty, home, organize, and now cleaning and grooming too.
-- Run AFTER 20261212090000 (no row is left in "fashion").
update public.brain_listings set category = null where category = 'fashion';
alter table public.brain_listings drop constraint if exists brain_listings_category_check;
alter table public.brain_listings add constraint brain_listings_category_check
  check (category = any (array['kids', 'home', 'kitchen', 'beauty', 'wellness', 'organize', 'cleaning', 'appliances', 'grooming', 'tools', 'car']));

-- Every function that names the sections is patched in place (its other lines are left exactly as they are).
do $$
declare
  f record; def text; changed int := 0;
  old_all  constant text := $q$'kids','home','kitchen','beauty','fashion','wellness','organize'$q$;
  new_all  constant text := $q$'kids','home','kitchen','beauty','wellness','organize','cleaning','appliances','grooming','tools','car'$q$;
  old_qty  constant text := $q$('beauty', 'fashion', 'home', 'organize')$q$;
  new_qty  constant text := $q$('beauty', 'home', 'organize', 'cleaning', 'grooming')$q$;
begin
  for f in select p.oid, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.prokind = 'f' and pg_get_functiondef(p.oid) like '%fashion%' loop
    def := pg_get_functiondef(f.oid);
    def := replace(replace(def, old_all, new_all), old_qty, new_qty);
    if def like '%fashion%' then raise exception 'function % still names fashion in a form this migration does not know', f.proname; end if;
    execute def;
    changed := changed + 1;
    raise notice 'sections updated in %', f.proname;
  end loop;
  raise notice '% functions updated', changed;
end $$;
