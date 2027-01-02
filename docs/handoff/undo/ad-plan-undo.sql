-- The coupon sentence, its plan, the stops after a fixed sum and the four campaign cards are gone. Undoes supabase/migrations/20270206110000_ad_plan.sql
-- Ads must be off. Plans, practice results and the owner's steps of a plan are lost; credits and limits already written stay as they are.
do $$ begin if (select s.live from public.ads_settings s) then raise exception 'switch the ads off first'; end if; end $$;
create function pg_temp.swap(p_fn regprocedure, p_old text, p_new text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn); begin if position(p_old in d) = 0 then raise exception '% has no: %', p_fn, left(p_old, 80); end if; execute replace(d, p_old, p_new); end $$;


drop function public.owner_campaign(text, jsonb);
select pg_temp.swap('public.season_fit(text, text, date)', '(مبرد هواء|وساده تهويه|', '(مبرد هواء|');
do $$ declare f record; begin for f in select p.oid, pg_get_functiondef(p.oid) as d from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'master_learn' loop execute replace(f.d, 'did not answer Taager''''s call', 'never answered the call'); end loop; end $$;
update public.master_knowledge k set says = replace(k.says, 'did not answer Taager''s call', 'never answered the call') where k.says like '%did not answer Taager''s call%';
do $$ declare f text; p text[]; d text; r text[][] := array[['/admin → Home → End the pause', '/admin → Today → End the pause'], ['/admin → Settings → Stores and ordering → Open a test window', '/admin → Orders → Opening a store → Open a test window'], ['/admin → Settings → Stores and ordering → Check now', '/admin → Orders → Opening a store → Check now'], ['/admin → Settings → Stores and ordering → the store', '/admin → Orders → Opening a store → the store'],
    ['/admin → Settings → Calendar', '/admin → Settings → Dates'], ['/admin → Ads', '/admin → Marketing → Ads'], ['Open /admin, Home: it', 'Open /admin, Today: it']]; i integer;
begin
  for i in 1..array_length(r, 1) loop
    update public.master_timetable t set clicks = (select array_agg(replace(x, r[i][2], r[i][1]) order by o) from unnest(t.clicks) with ordinality u(x, o)) where array_to_string(t.clicks, '|') like '%' || r[i][2] || '%';
    update public.master_actions a set undo = replace(a.undo, r[i][2], r[i][1]) where a.undo like '%' || r[i][2] || '%';
  end loop;
  foreach f in array array['public.master_task_list(timestamptz)', 'public.master_decision_list(timestamptz, timestamptz, text)'] loop
    if to_regprocedure(f) is null then raise exception 'no %', f; end if; d := pg_get_functiondef(f::regprocedure);
    for i in 1..array_length(r, 1) loop d := replace(d, r[i][2], r[i][1]); end loop; execute d; end loop;
end $$;


select pg_temp.swap('public.ads_video_save(jsonb)', 'offer = excluded.offer, pieces = excluded.pieces, caption', 'offer = excluded.offer, caption');
select pg_temp.swap('public.ads_video_save(jsonb)', $n$coalesce(p->>'offer', 'none'), (p->>'pieces')::integer, p->>'caption'$n$, $o$coalesce(p->>'offer', 'none'), p->>'caption'$o$);
select pg_temp.swap('public.ads_video_save(jsonb)', 'price_at_door, offer, pieces, caption, file_url, state)', 'price_at_door, offer, caption, file_url, state)');
select pg_temp.swap('public.ads_video_fault(ad_videos)', $n$  if v.offer = 'quantity' then
    v_price := (select min(o.price_minor) from public.store_offers o where o.store_code = v.store_code and o.listing_id = v.listing_id and o.kind = 'quantity' and o.quantity = v.pieces and o.status = 'approved' and (o.starts_at is null or o.starts_at <= now()) and (o.ends_at is null or o.ends_at > now())); if v_price is null then return 'offer_ended'; end if;
  else v_price := public.ads_price_now(v.store_code, v.listing_id); end if;$n$, $o$  v_price := public.ads_price_now(v.store_code, v.listing_id);$o$);
select pg_temp.swap('public.ads_facts(timestamptz)', $n$'sums', (select coalesce(jsonb_object_agg(r.store_code, jsonb_build_object('form', r.no_form_stop_usd, 'order', r.no_order_stop_usd)), '{}') from public.ad_rules r), 'at_once', (select coalesce(jsonb_object_agg(x.channel, x.n), '{}') from (select distinct on (k.channel) k.channel, (k.plan->>'at_once')::integer as n from public.ad_coupons k where k.state = 'accepted' order by k.channel, k.answered_at desc) x), 'targets', (select$n$, $o$'targets', (select$o$);
select pg_temp.swap('public.ads_stops(timestamptz, boolean)', $n$v := coalesce(public.ads_blocker_settings(c, p_now), public.ads_overspent(c, p_now), public.ads_sum_fault(c, p_now));$n$, $o$v := public.ads_blocker_settings(c, p_now);$o$);
revoke execute on function public.ads_stops(timestamptz, boolean) from service_role;
select pg_temp.swap('public.ads_blocker_settings(ad_campaigns, timestamptz)', $n$then return 'credit_ended'; end if;
  if c.money = 'credit' and p.credit_from > public.ads_day(p_now) then return 'credit_not_yet'; end if;$n$, $o$then return 'credit_ended'; end if;$o$);
select pg_temp.swap('public.ads_answer(text, jsonb, text, timestamptz)', $n$  if p_type = 'ad_plan' then return public.ad_plan_answer((p_payload->>'coupon')::uuid, p_choice, p_now); end if;
  if p_type = 'order_check' then$n$, $o$  if p_type = 'order_check' then$o$);
alter table public.ad_videos drop constraint ad_videos_offer_check;
update public.ad_videos v set offer = 'none', state = 'draft' where v.offer = 'quantity';
alter table public.ad_videos add constraint ad_videos_offer_check check (offer in ('none', 'daily', 'free_delivery'));
alter table public.ad_videos drop column pieces;
drop function public.ads_sum_fault(public.ad_campaigns, timestamptz);
drop function public.ads_overspent(public.ad_campaigns, timestamptz);
drop function public.ads_forms_save(jsonb, timestamptz);
delete from public.owner_channel_outbox o where o.action_id in (select a.id from public.owner_actions a where a.type = 'ad_plan');
delete from public.owner_actions a where a.type = 'ad_plan';
delete from public.owner_action_types t where t.type = 'ad_plan';
delete from public.master_tasks t where t.ref like 'coupon:%';
drop function public.ad_coupon_said(jsonb, timestamptz);
drop function public.ad_plan_answer(uuid, text, timestamptz);
drop function public.ad_plan_make(text, numeric, date, date, timestamptz);
drop function public.ad_plan_lines(jsonb);
drop table public.ad_steps, public.ad_practice, public.ad_forms, public.ad_coupons, public.ad_plan_rules;
