-- Makes a practice database behave like the real one, so a rollback-only test that passes in CI does not fail in its first lines
-- on Staging SQL (29 Dec 2026: seven tests did). Practice copy only. Every value is made up.
--   psql -h 127.0.0.1 -p 54329 -U postgres -c "create database like_live template yawmiyati"
--   psql -h 127.0.0.1 -p 54329 -U postgres -d like_live -f scripts/local-db/like-live.sql
--   PGOPTIONS="-c session_preload_libraries=safeupdate" psql -h 127.0.0.1 -p 54329 -U postgres -d like_live -v ON_ERROR_STOP=1 -f docs/<name>-test.sql
-- Stores shown, ordering off; Telegram linked and the customer form on; robot check on; Taager's offers in use and unconfirmed; one full sync done.
do $$ begin if (select count(*) from public.brain_listings) > 200 then raise exception 'practice copy only'; end if; end $$;
update public.stores set checkout_enabled=false, catalog_release_enabled=true where true;
update public.owner_channel set tg_user=99, tg_chat=99, tg_name='x', bot_name='YawmiyatiBot', last_update=1, form_enabled=true, linked_at=now(), checks_at=now(), cleaned_at=now(), linked_by=(select user_id from public.dashboard_members limit 1) where true;
update public.order_safety set robot_site_key='0x4AAAAAAApractice', robot_orders=true, robot_messages=true, decide_unanswered=true where true;
create or replace function public.taager_offer_types_used(p_store text) returns table(offer_type text) language sql stable security definer set search_path = '' as $$ select unnest(array['bundle','quantity','sale','second_product']) $$;
insert into public.taager_sync_batches(market,country,source,is_full,started_at,completed_at,imported_at,handled_at,reported_at) select m, c, 'practice', true, now()-interval '9 hours', now()-interval '8 hours', now()-interval '8 hours', now(), now() from (values ('sa','SAU'),('ae','ARE'),('om','OMN'),('eg','EGY'),('iq','IRQ')) v(m,c);
