-- The owner's switches for measuring, and what an order keeps about where it came from (docs/handoff/TRACKING.md).
-- Everything is off as installed. A switch that is missing or cannot be read counts as off.
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql set check_function_bodies = off as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin
  if n <> 1 then raise exception '%: % matches for %', p_fn, n, left(p_old, 90); end if;
  execute replace(v, p_old, p_new);
end $$;

create table public.tracking_switches (
  key text primary key check (key in ('tiktok', 'ga4', 'feed_snapchat', 'feed_tiktok', 'feed_google', 'order_source', 'reconcile', 'source_report')),
  on_now boolean not null default false,
  changed_at timestamptz not null default now()
);
insert into public.tracking_switches(key) values ('tiktok'), ('ga4'), ('feed_snapchat'), ('feed_tiktok'), ('feed_google'), ('order_source'), ('reconcile'), ('source_report');
alter table public.tracking_switches enable row level security;
revoke all on public.tracking_switches from public, anon, authenticated, service_role;

create function public.tracking_on(p_key text) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select s.on_now from public.tracking_switches s where s.key = p_key), false) $$;

/* What the storefront's own server asks: five yes or no answers, nothing else. */
create function public.public_tracking_settings() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_object_agg(k, public.tracking_on(k)) from unnest(array['tiktok', 'ga4', 'feed_snapchat', 'feed_tiktok', 'feed_google']) k $$;

create function public.owner_tracking_settings() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  return (select jsonb_object_agg(s.key, s.on_now) from public.tracking_switches s);
end $$;
create function public.owner_tracking_set(p_key text, p_on boolean) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not public.owner_alert_owner() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.tracking_switches set on_now = p_on, changed_at = case when on_now is distinct from p_on then now() else changed_at end where key = p_key;
  if not found then raise exception 'unknown' using errcode = '22023'; end if;
  return p_on;
end $$;

/* What an order keeps in store_orders.source. Personal fields never enter it. While the switch "order_source" is off it is
   what it was before: the last source, medium, campaign and content, the first source, and the NAME of the platform clicked.
   On: also the first medium, campaign and content, the click ids themselves and the visitor's answer to the consent prompt. */
create function public.order_source_keep(p_source jsonb) returns jsonb language sql stable security definer set search_path = '' as $$
  with s as (select coalesce(p_source, '{}'::jsonb) - 'name' - 'phone' - 'address' - 'email' as v),
  ids as (select jsonb_object_agg(e.key, e.value) as v from s, lateral jsonb_each_text(case when jsonb_typeof(s.v->'click_ids') = 'object' then s.v->'click_ids' else '{}'::jsonb end) e
           where e.key in ('fbclid', 'gclid', 'gbraid', 'wbraid', 'ttclid', 'sccid') and length(e.value) between 8 and 500 and e.value ~ '^[A-Za-z0-9_.-]+$')
  select case when public.tracking_on('order_source')
    then (s.v - 'click_ids' - 'consent') || case when ids.v is null or s.v->>'consent' = 'denied' then '{}'::jsonb else jsonb_build_object('click_ids', ids.v) end
      || case when s.v->>'consent' in ('granted', 'denied', 'unknown') then jsonb_build_object('consent', s.v->>'consent') else '{}'::jsonb end
    else s.v - 'click_ids' - 'consent' - 'first_medium' - 'first_campaign' - 'first_content' end
  from s, ids $$;
select pg_temp.swap('public.order_begin(text,uuid,text,text,text,text,jsonb,jsonb,jsonb)',
  $q$coalesce(p_source, '{}'::jsonb) - 'name' - 'phone' - 'address' - 'email'$q$, 'public.order_source_keep(p_source)');

do $$ declare f text; begin
  foreach f in array array['tracking_on(text)', 'public_tracking_settings()', 'owner_tracking_settings()', 'owner_tracking_set(text, boolean)', 'order_source_keep(jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated, service_role', f);
  end loop;
end $$;
grant execute on function public.public_tracking_settings() to anon, authenticated, service_role;
grant execute on function public.owner_tracking_settings(), public.owner_tracking_set(text, boolean) to authenticated;
