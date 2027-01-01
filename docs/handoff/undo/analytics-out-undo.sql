-- Google Analytics' switch and its place in the daily comparison, back (off). Undoes supabase/migrations/20270203140000_analytics_out_pieces.sql. The newest undo file first (README.md).
-- The pictures of the sets' pieces stay as corrected: the older ones were wrong.
alter table public.tracking_switches drop constraint tracking_switches_key_check, add constraint tracking_switches_key_check check (key in ('tiktok', 'ga4', 'feed_snapchat', 'feed_tiktok', 'feed_google', 'order_source', 'reconcile', 'source_report'));
alter table public.tracking_reconcile drop constraint tracking_reconcile_platform_check, add constraint tracking_reconcile_platform_check check (platform in ('snapchat', 'meta', 'tiktok', 'ga4'));
insert into public.tracking_switches(key) values ('ga4') on conflict do nothing;
CREATE OR REPLACE FUNCTION public.tracking_reconcile_days(p_now timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case when not public.tracking_on('reconcile') or not public.tracking_on('order_source') then '[]'::jsonb else coalesce((
    select jsonb_agg(jsonb_build_object('platform', p.platform, 'day', d.day, 'from', d.day::timestamp at time zone 'Asia/Riyadh', 'to', (d.day + 1)::timestamp at time zone 'Asia/Riyadh',
             'orders', o.orders, 'expected', o.expected, 'numbers', to_jsonb(o.numbers)) order by d.day, p.platform)
      from (values ('snapchat', null, 1), ('meta', null, 1), ('tiktok', 'tiktok', 1), ('ga4', 'ga4', 2)) p(platform, switch, wait)
      cross join lateral (select public.ads_day(p_now) - n as day from generate_series(p.wait, p.wait + 2) n) d
      cross join lateral public.tracking_orders(d.day) o
     where (p.switch is null or public.tracking_on(p.switch))
       and d.day > (select max(public.ads_day(s.changed_at)) from public.tracking_switches s where s.key in ('reconcile', 'order_source') or s.key = p.switch)), '[]'::jsonb) end $function$;
CREATE OR REPLACE FUNCTION public.tracking_reconcile_tell(p_platform text, p_day date, p_now timestamp with time zone)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.tracking_reconcile;
begin
  select * into r from public.tracking_reconcile t where t.platform = p_platform and t.day = p_day for update;
  if r.told_at is not null or not public.tracking_gap(r.expected, r.received) then return false; end if;
  -- Without a linked Telegram there is nobody to tell; it is told once there is, while the day is still compared.
  if not coalesce((select o.tg_user is not null from public.owner_channel o), false) then return false; end if;
  -- One line, once for a platform and day.
  perform public.ads_note(p_now, null, 'reconcile:' || p_platform || ':' || p_day,
    format('%s counted %s purchases on %s, we sent it %s', case p_platform when 'ga4' then 'Google Analytics' when 'meta' then 'Meta' when 'tiktok' then 'TikTok' else 'Snapchat' end, r.received, to_char(p_day, 'FMDD FMMonth'), r.expected), '{}'::text[], false);
  update public.tracking_reconcile t set told_at = p_now where t.platform = p_platform and t.day = p_day;
  return true;
end $function$;
CREATE OR REPLACE FUNCTION public.public_tracking_settings()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_object_agg(k, public.tracking_on(k)) || jsonb_build_object('iqd_per_usd', public.reporting_per_usd('iq')) from unnest(array['tiktok', 'ga4', 'feed_snapchat', 'feed_tiktok', 'feed_google']) k $function$;
