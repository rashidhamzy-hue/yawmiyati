-- Takes 20270113100000_watch.sql and 20270113101000_watch_on.sql back. The functions that call it (yawmiyati-watch, error_note) then answer an error that nobody waits for.
do $$ begin perform cron.unschedule('yawmiyati-watch'); exception when others then null; end $$;
create function pg_temp.swap(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare v text := pg_get_functiondef(p_fn::regprocedure); n integer := (length(v) - length(replace(v, p_old, ''))) / length(p_old);
begin if n <> 1 then raise exception '% holds the text % times', p_fn, n; end if; execute replace(v, p_old, p_new); end $$;
select pg_temp.swap('public.order_begin(text, uuid, text, text, text, text, jsonb, jsonb, jsonb)',
  $n$where s.code = p_store and s.catalog_release_enabled and (s.checkout_enabled or current_setting('yawmiyati.dry_order', true) = 'on'))$n$, $o$where s.code = p_store and s.checkout_enabled and s.catalog_release_enabled)$o$);
select pg_temp.swap('public.owner_channel_problem(timestamptz, text, text, text, boolean, jsonb, integer)',
  $n$v.closed_at < p_now - case when p_kind in ('dry_order', 'order_site', 'function_errors') then interval '2 hours' else interval '12 hours' end$n$, $o$v.closed_at < p_now - interval '12 hours'$o$);
drop function public.owner_problems(); drop function public.watch_tick(timestamptz); drop function public.watch_usage_own(timestamptz); drop function public.watch_usage_put(jsonb, timestamptz);
drop function public.watch_errors(timestamptz); drop function public.public_error_note(text); drop function public.error_note(text, text); drop function public.watch_put(jsonb, timestamptz);
drop function public.watch_tell(timestamptz, text, jsonb, boolean); drop function public.watch_take(timestamptz); drop function public.watch_due(timestamptz);
drop function public.order_dry(text, text, uuid, text, text, text, text, jsonb, jsonb, jsonb);
delete from public.owner_channel_outbox where kind = 'problem' and sent_at is null;
delete from public.owner_channel_problems where kind in ('dry_order', 'order_site', 'site_updates', 'site_certificate', 'store_errors', 'function_errors', 'orders_unsent', 'messages_stuck', 'limit');
drop table if exists public.watch_usage_days; drop table public.watch_usage; drop table public.error_counts; drop table public.watch_state; drop table public.watch_rules;
