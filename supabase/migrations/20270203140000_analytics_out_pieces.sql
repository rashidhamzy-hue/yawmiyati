-- Google Analytics leaves the database, and the pictures of pieces in a set (session M7, 1 Jan 2027; docs/handoff/SESSION-M9.md and SESSION-M10.md).
-- 1. Google Analytics: nothing feeds it since 1 January 2027. Its switch, its place in the daily comparison and the two answers nobody reads go.
delete from public.tracking_reconcile where platform = 'ga4';
delete from public.tracking_switches where key = 'ga4';
alter table public.tracking_switches drop constraint tracking_switches_key_check, add constraint tracking_switches_key_check check (key in ('tiktok', 'feed_snapchat', 'feed_tiktok', 'feed_google', 'order_source', 'reconcile', 'source_report'));
alter table public.tracking_reconcile drop constraint tracking_reconcile_platform_check, add constraint tracking_reconcile_platform_check check (platform in ('snapchat', 'meta', 'tiktok'));
CREATE OR REPLACE FUNCTION public.tracking_reconcile_days(p_now timestamp with time zone DEFAULT now())
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case when not public.tracking_on('reconcile') or not public.tracking_on('order_source') then '[]'::jsonb else coalesce((
    select jsonb_agg(jsonb_build_object('platform', p.platform, 'day', d.day, 'from', d.day::timestamp at time zone 'Asia/Riyadh', 'to', (d.day + 1)::timestamp at time zone 'Asia/Riyadh',
             'orders', o.orders, 'expected', o.expected, 'numbers', to_jsonb(o.numbers)) order by d.day, p.platform)
      from (values ('snapchat', null, 1), ('meta', null, 1), ('tiktok', 'tiktok', 1)) p(platform, switch, wait)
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
    format('%s counted %s purchases on %s, we sent it %s', case p_platform when 'meta' then 'Meta' when 'tiktok' then 'TikTok' else 'Snapchat' end, r.received, to_char(p_day, 'FMDD FMMonth'), r.expected), '{}'::text[], false);
  update public.tracking_reconcile t set told_at = p_now where t.platform = p_platform and t.day = p_day;
  return true;
end $function$;
CREATE OR REPLACE FUNCTION public.public_tracking_settings()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_object_agg(k, public.tracking_on(k)) from unnest(array['tiktok', 'feed_snapchat', 'feed_tiktok', 'feed_google']) k $function$;

-- 2. Iraq, the rack over the sink with the foam cleaner: its two pieces carried each other's picture. Looked at all 91 sets with pieces of their own picture: the only one crossed.
update public.brain_listings b set updated_at = now(), extras = jsonb_set(b.extras, '{bundle}', (select jsonb_agg(case i->>'image'
    when '522de940-ca75-4d36-9f07-e8f969c30926.png' then i || '{"image": "0f7caf1d-40ef-439d-ad5a-a957170d37c5.png"}'
    when '0f7caf1d-40ef-439d-ad5a-a957170d37c5.png' then i || '{"image": "522de940-ca75-4d36-9f07-e8f969c30926.png"}' else i end order by o) from jsonb_array_elements(b.extras->'bundle') with ordinality y(i, o)))
 where b.store_code = 'iq' and b.listing_id = 'd07eaed9-eea2-4319-9e44-433350ba9635' and b.extras #>> '{bundle,0,image}' = '522de940-ca75-4d36-9f07-e8f969c30926.png';

-- 3. Pieces whose picture is a poster of Taager's with a discount or money back on it («خصم 40%», «كاش باك»): a promise this store does not make. The piece keeps its name and its text and
--    shows no picture; the set's own approved pictures stay as they are.
update public.brain_listings b set updated_at = now(), extras = jsonb_set(b.extras, '{bundle}', (select jsonb_agg(case when i->>'image' = any (p.posters) and coalesce(i->>'name', '') <> '' then i || '{"image": null}' else i end order by o)
    from jsonb_array_elements(b.extras->'bundle') with ordinality y(i, o)))
  from (select array['02879677-5dfb-4ae2-b846-445b094912ba.png', '12be961c-ac39-4c62-9529-c507b15183ad.png', '6693d844-f39f-4c11-8a5e-3c1ccce83bec.png', '6bfead07-38f4-4e0a-9dfc-8a431dcafeef.png', '6cd28571-3fff-4e6e-bf0f-779f4ed485cf.png', 'b5c6f3ab-d3ab-43ab-a207-bf464c34bd93.png', 'b99434b6-8412-4510-8959-623d5813cbdf.png', 'baba723d-e5df-4caf-bc12-7703c4ee006e.png', 'c3eb2eca-32bc-4284-bb3c-487777e7d70b.png', 'e3ea0562-abbf-4ec2-ab29-f4e1dca0361b.png'] as posters) p
 where jsonb_typeof(b.extras->'bundle') = 'array' and exists (select 1 from jsonb_array_elements(b.extras->'bundle') i where i->>'image' = any (p.posters) and coalesce(i->>'name', '') <> '');
